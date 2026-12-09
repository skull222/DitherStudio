//! DitherLab High-Performance Rust Dithering Core
//!
//! Provides deterministic dithering algorithms (Floyd–Steinberg, Atkinson, Bayer ordered 2x2/4x4/8x8/16x16,
//! Threshold), multi-level grayscale quantization, fixed palette quantization, luminance modeling (BT.601, BT.709),
//! and rigorous alpha preservation/masking.

pub mod bayer;
pub mod buffer;
pub mod color;
pub mod error;
pub mod error_diffusion;
pub mod halftone;
pub mod high_density;
pub mod golden_tonal;
pub mod quantize;
pub mod tauri_bridge;

pub use bayer::{apply_bayer, BayerConfig, BayerSize};
pub use buffer::ImageBuffer;
pub use color::{Adjustments, AlphaMode, LuminanceModel, Rgb, Rgba};
pub use error::DitherError;
pub use error_diffusion::{apply_error_diffusion, ErrorDiffusionConfig, ErrorDiffusionKind};
pub use golden_tonal::{apply_golden_tonal, GoldenTonalConfig, GoldenTonalMode};
pub use halftone::{apply_clustered_dot_halftone, apply_dot_halftone, apply_line_halftone, HalftoneConfig, HalftoneDotShape, HalftoneType};
pub use high_density::{apply_high_density_mono, HighDensityInk, HighDensityMonoConfig};
pub use quantize::{ColorMode, Palette, QuantizeMode};
pub use tauri_bridge::{process_tauri_dither, TauriAlgorithm, TauriDitherRequest, TauriDitherResponse};

use serde::{Deserialize, Serialize};

/// High-level algorithm selector.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Algorithm {
    FloydSteinberg,
    Atkinson,
    JarvisJudiceNinke,
    Sierra2,
    StevensonArce,
    Bayer2x2,
    Bayer4x4,
    Bayer8x8,
    Bayer16x16,
    Threshold,
    HalftoneDot,
    HalftoneLine,
    HalftoneClustered,
    HighDensityMono,
    GoldenTonal,
}

/// Explicit configuration parameters for DitherLab processing.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DitherParams {
    /// Chosen dithering algorithm.
    pub algorithm: Algorithm,
    /// Number of discrete quantization levels (default: 2, range 2..=256).
    #[serde(default = "default_levels")]
    pub levels: u8,
    /// Optional fixed palette of RGB colors. If set, overrides grayscale quantization.
    #[serde(default)]
    pub palette: Option<Vec<[u8; 3]>>,
    /// Color mode: Mono, Tonal, Indexed, or Rgb. Default: Mono.
    #[serde(default)]
    pub color_mode: ColorMode,
    /// Alpha channel preservation or masking strategy. Default: Preserve.
    #[serde(default)]
    pub alpha_mode: AlphaMode,
    /// Luminance calculation convention. Default: ITU-R BT.601.
    #[serde(default)]
    pub luminance_model: LuminanceModel,
    /// Preprocessing adjustments (brightness, contrast, gamma, invert).
    #[serde(default)]
    pub adjustments: Option<Adjustments>,
    /// Pattern / cell scale factor (1, 2, 3, 4, 6, 8). Default: 1.
    #[serde(default = "default_pattern_scale")]
    pub pattern_scale: u32,
    /// Halftone specific configuration parameters.
    #[serde(default)]
    pub halftone_config: Option<HalftoneConfig>,
    /// High density monochrome configuration parameters.
    #[serde(default)]
    pub hd_mono_config: Option<HighDensityMonoConfig>,
    /// Golden Tonal configuration parameters.
    #[serde(default)]
    pub golden_tonal_config: Option<GoldenTonalConfig>,
    /// Error diffusion strength (0.0 ..= 1.0).
    #[serde(default = "default_dither_strength")]
    pub dither_strength: f32,
    #[serde(default)]
    pub serpentine: bool,
    #[serde(default)]
    pub seed: Option<u64>,
}

fn default_dither_strength() -> f32 {
    1.0
}

fn default_pattern_scale() -> u32 {
    1
}

fn default_levels() -> u8 {
    2
}

impl Default for DitherParams {
    fn default() -> Self {
        Self {
            algorithm: Algorithm::FloydSteinberg,
            levels: 2,
            palette: None,
            color_mode: ColorMode::Mono,
            alpha_mode: AlphaMode::Preserve,
            luminance_model: LuminanceModel::Bt601,
            adjustments: None,
            pattern_scale: 1,
            halftone_config: None,
            hd_mono_config: None,
            golden_tonal_config: None,
            dither_strength: 1.0,
            serpentine: false,
            seed: None,
        }
    }
}

/// Main entry point to apply dithering to an ImageBuffer without mutating the input.
///
/// # Determinism and Safety
/// - The input `ImageBuffer` is borrowed immutably (`&ImageBuffer`).
/// - All operations are mathematically deterministic given identical inputs and parameters.
/// - Validates buffer dimensions and parameter boundaries, returning `Err(DitherError)` on violations.
pub fn dither(input: &ImageBuffer, params: &DitherParams) -> Result<ImageBuffer, DitherError> {
    input.validate()?;

    // Apply adjustments if requested
    let adjusted_buf = if let Some(ref adj) = params.adjustments {
        input.apply_adjustments(adj)?
    } else {
        input.clone()
    };

    let scale = params.pattern_scale.max(1);
    let (input_buf, do_upscale) = if scale > 1 {
        let sub = adjusted_buf.downsample_box(scale)?;
        (sub, true)
    } else {
        (adjusted_buf, false)
    };

    let quantize = if let Some(ref pal) = params.palette {
        if pal.is_empty() {
            return Err(DitherError::EmptyPalette);
        }
        QuantizeMode::Palette {
            colors: pal.clone(),
        }
    } else {
        if params.levels < 2 {
            return Err(DitherError::InvalidLevels {
                levels: params.levels,
            });
        }
        QuantizeMode::Grayscale {
            levels: params.levels,
        }
    };

    let output_buf = match params.algorithm {
        Algorithm::FloydSteinberg => {
            let config = ErrorDiffusionConfig {
                kind: ErrorDiffusionKind::FloydSteinberg,
                quantize,
                color_mode: params.color_mode,
                alpha_mode: params.alpha_mode,
                luminance_model: params.luminance_model,
                dither_strength: params.dither_strength,
                serpentine: params.serpentine,
            };
            apply_error_diffusion(&input_buf, &config)
        }
        Algorithm::Atkinson => {
            let config = ErrorDiffusionConfig {
                kind: ErrorDiffusionKind::Atkinson,
                quantize,
                color_mode: params.color_mode,
                alpha_mode: params.alpha_mode,
                luminance_model: params.luminance_model,
                dither_strength: params.dither_strength,
                serpentine: params.serpentine,
            };
            apply_error_diffusion(&input_buf, &config)
        }
        Algorithm::JarvisJudiceNinke => apply_error_diffusion(&input_buf, &ErrorDiffusionConfig { kind: ErrorDiffusionKind::JarvisJudiceNinke, quantize, color_mode: params.color_mode, alpha_mode: params.alpha_mode, luminance_model: params.luminance_model, dither_strength: params.dither_strength, serpentine: params.serpentine }),
        Algorithm::Sierra2 => apply_error_diffusion(&input_buf, &ErrorDiffusionConfig { kind: ErrorDiffusionKind::Sierra2, quantize, color_mode: params.color_mode, alpha_mode: params.alpha_mode, luminance_model: params.luminance_model, dither_strength: params.dither_strength, serpentine: params.serpentine }),
        Algorithm::StevensonArce => apply_error_diffusion(&input_buf, &ErrorDiffusionConfig { kind: ErrorDiffusionKind::StevensonArce, quantize, color_mode: params.color_mode, alpha_mode: params.alpha_mode, luminance_model: params.luminance_model, dither_strength: params.dither_strength, serpentine: params.serpentine }),
        Algorithm::Bayer2x2 => {
            let config = BayerConfig {
                matrix_size: BayerSize::B2,
                quantize,
                color_mode: params.color_mode,
                alpha_mode: params.alpha_mode,
                luminance_model: params.luminance_model,
            };
            apply_bayer(&input_buf, &config)
        }
        Algorithm::Bayer4x4 => {
            let config = BayerConfig {
                matrix_size: BayerSize::B4,
                quantize,
                color_mode: params.color_mode,
                alpha_mode: params.alpha_mode,
                luminance_model: params.luminance_model,
            };
            apply_bayer(&input_buf, &config)
        }
        Algorithm::Bayer8x8 => {
            let config = BayerConfig {
                matrix_size: BayerSize::B8,
                quantize,
                color_mode: params.color_mode,
                alpha_mode: params.alpha_mode,
                luminance_model: params.luminance_model,
            };
            apply_bayer(&input_buf, &config)
        }
        Algorithm::Bayer16x16 => {
            let config = BayerConfig {
                matrix_size: BayerSize::B16,
                quantize,
                color_mode: params.color_mode,
                alpha_mode: params.alpha_mode,
                luminance_model: params.luminance_model,
            };
            apply_bayer(&input_buf, &config)
        }
        Algorithm::Threshold => {
            let req = TauriDitherRequest {
                width: input_buf.width,
                height: input_buf.height,
                rgba_data: input_buf.data.clone(),
                algorithm: TauriAlgorithm::Threshold,
                levels: params.levels,
                palette: params.palette.clone(),
                color_mode: params.color_mode,
                alpha_mode: params.alpha_mode,
                luminance_model: params.luminance_model,
                adjustments: None,
                pattern_scale: 1,
                halftone_config: None,
                hd_mono_config: None,
                golden_tonal_config: None,
                dither_strength: params.dither_strength,
                serpentine: params.serpentine,
                seed: params.seed,
            };
            let res = process_tauri_dither(req).map_err(|_| DitherError::DimensionOverflow {
                width: input_buf.width,
                height: input_buf.height,
            })?;
            Ok(ImageBuffer {
                width: res.width,
                height: res.height,
                data: res.rgba_data,
            })
        }
        Algorithm::HalftoneDot => {
            let ht_config = params.halftone_config.clone().unwrap_or_default();
            apply_dot_halftone(
                &input_buf,
                &ht_config,
                &quantize,
                params.alpha_mode,
                params.luminance_model,
            )
        }
        Algorithm::HalftoneLine => {
            let ht_config = params.halftone_config.clone().unwrap_or_default();
            apply_line_halftone(
                &input_buf,
                &ht_config,
                &quantize,
                params.alpha_mode,
                params.luminance_model,
            )
        }
        Algorithm::HalftoneClustered => {
            let ht_config = params.halftone_config.clone().unwrap_or_default();
            apply_clustered_dot_halftone(
                &input_buf,
                &ht_config,
                &quantize,
                params.alpha_mode,
                params.luminance_model,
            )
        }
        Algorithm::HighDensityMono => {
            let hd_config = params.hd_mono_config.clone().unwrap_or_default();
            apply_high_density_mono(
                &input_buf,
                &hd_config,
                params.alpha_mode,
                params.luminance_model,
            )
        }
        Algorithm::GoldenTonal => {
            let config = params.golden_tonal_config.clone().unwrap_or_default();
            apply_golden_tonal(&input_buf, &config, params.alpha_mode)
        }
    }?;


    if do_upscale {
        output_buf.upscale_nearest(input.width, input.height, scale)
    } else {
        Ok(output_buf)
    }
}
