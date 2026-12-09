//! Tauri Integration Interface for DitherLab
//!
//! Provides serde-serializable DTOs and Tauri-compatible command handlers.

use crate::bayer::{apply_bayer, BayerConfig, BayerSize};
use crate::buffer::ImageBuffer;
use crate::color::{AlphaMode, LuminanceModel};
use crate::error::DitherError;
use crate::error_diffusion::{apply_error_diffusion, ErrorDiffusionConfig, ErrorDiffusionKind};
use crate::quantize::{ColorMode, QuantizeMode};
use serde::{Deserialize, Serialize};
use std::time::Instant;

/// Supported dithering algorithm options for Tauri frontend.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum TauriAlgorithm {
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

/// Incoming DTO for Tauri invoke commands.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TauriDitherRequest {
    /// Image width in pixels.
    pub width: u32,
    /// Image height in pixels.
    pub height: u32,
    /// Raw RGBA byte array (length must equal width * height * 4).
    pub rgba_data: Vec<u8>,
    /// Selected algorithm.
    pub algorithm: TauriAlgorithm,
    /// Quantization levels for grayscale/tonal (default: 2, range 2..=256).
    #[serde(default = "default_levels")]
    pub levels: u8,
    /// Optional fixed palette of RGB colors (e.g. [[0,0,0], [255,255,255]]).
    #[serde(default)]
    pub palette: Option<Vec<[u8; 3]>>,
    /// Color mode: "mono", "tonal", "indexed", "rgb". Default: "mono".
    #[serde(default)]
    pub color_mode: ColorMode,
    /// Alpha preservation and masking strategy. Default: "preserve".
    #[serde(default)]
    pub alpha_mode: AlphaMode,
    /// Luminance model: "bt601" or "bt709". Default: "bt601".
    #[serde(default)]
    pub luminance_model: LuminanceModel,
    /// Preprocessing adjustments (brightness, contrast, gamma, invert).
    #[serde(default)]
    pub adjustments: Option<crate::color::Adjustments>,
    /// Pattern / cell scale factor (1, 2, 3, 4, 6, 8). Default: 1.
    #[serde(default = "default_pattern_scale")]
    pub pattern_scale: u32,
    /// Halftone configuration parameters.
    #[serde(default)]
    pub halftone_config: Option<crate::halftone::HalftoneConfig>,
    /// High density monochrome configuration parameters.
    #[serde(default)]
    pub hd_mono_config: Option<crate::high_density::HighDensityMonoConfig>,
    /// Golden Tonal configuration parameters.
    #[serde(default)]
    pub golden_tonal_config: Option<crate::golden_tonal::GoldenTonalConfig>,
    /// Error diffusion strength (0.0 ..= 1.0).
    #[serde(default = "default_dither_strength")]
    pub dither_strength: f32,
    /// Reverse the scan direction on alternating rows for error diffusion.
    #[serde(default)]
    pub serpentine: bool,
    /// Deterministic seed reserved for algorithms that use stochastic choices.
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

/// Outgoing DTO returned to Tauri frontend.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TauriDitherResponse {
    pub width: u32,
    pub height: u32,
    pub rgba_data: Vec<u8>,
    pub duration_ms: f64,
    pub algorithm: String,
    pub status: String,
}

/// Direct handler callable from Tauri `tauri::command`.
pub fn process_tauri_dither(request: TauriDitherRequest) -> Result<TauriDitherResponse, String> {
    let start = Instant::now();
    let algo_name = format!("{:?}", request.algorithm);

    let raw_buf = ImageBuffer::new(request.width, request.height, request.rgba_data)
        .map_err(|e| e.to_string())?;

    // Apply adjustments if requested
    let adjusted_buf = if let Some(ref adj) = request.adjustments {
        raw_buf.apply_adjustments(adj).map_err(|e| e.to_string())?
    } else {
        raw_buf
    };

    let scale = request.pattern_scale.max(1);
    let (input_buf, do_upscale) = if scale > 1 {
        let sub = adjusted_buf.downsample_box(scale).map_err(|e| e.to_string())?;
        (sub, true)
    } else {
        (adjusted_buf, false)
    };

    let quantize = if let Some(pal) = request.palette {
        if pal.is_empty() {
            return Err(DitherError::EmptyPalette.to_string());
        }
        QuantizeMode::Palette { colors: pal }
    } else {
        if request.levels < 2 {
            return Err(DitherError::InvalidLevels {
                levels: request.levels,
            }
            .to_string());
        }
        QuantizeMode::Grayscale {
            levels: request.levels,
        }
    };

    let output_buf = match request.algorithm {
        TauriAlgorithm::FloydSteinberg => {
            let config = ErrorDiffusionConfig {
                kind: ErrorDiffusionKind::FloydSteinberg,
                quantize,
                color_mode: request.color_mode,
                alpha_mode: request.alpha_mode,
                luminance_model: request.luminance_model,
                dither_strength: request.dither_strength,
                serpentine: request.serpentine,
            };
            apply_error_diffusion(&input_buf, &config)
        }
        TauriAlgorithm::Atkinson => {
            let config = ErrorDiffusionConfig {
                kind: ErrorDiffusionKind::Atkinson,
                quantize,
                color_mode: request.color_mode,
                alpha_mode: request.alpha_mode,
                luminance_model: request.luminance_model,
                dither_strength: request.dither_strength,
                serpentine: request.serpentine,
            };
            apply_error_diffusion(&input_buf, &config)
        }
        TauriAlgorithm::JarvisJudiceNinke => {
            let config = ErrorDiffusionConfig { kind: ErrorDiffusionKind::JarvisJudiceNinke, quantize, color_mode: request.color_mode, alpha_mode: request.alpha_mode, luminance_model: request.luminance_model, dither_strength: request.dither_strength, serpentine: request.serpentine };
            apply_error_diffusion(&input_buf, &config)
        }
        TauriAlgorithm::Sierra2 => {
            let config = ErrorDiffusionConfig { kind: ErrorDiffusionKind::Sierra2, quantize, color_mode: request.color_mode, alpha_mode: request.alpha_mode, luminance_model: request.luminance_model, dither_strength: request.dither_strength, serpentine: request.serpentine };
            apply_error_diffusion(&input_buf, &config)
        }
        TauriAlgorithm::StevensonArce => {
            let config = ErrorDiffusionConfig { kind: ErrorDiffusionKind::StevensonArce, quantize, color_mode: request.color_mode, alpha_mode: request.alpha_mode, luminance_model: request.luminance_model, dither_strength: request.dither_strength, serpentine: request.serpentine };
            apply_error_diffusion(&input_buf, &config)
        }
        TauriAlgorithm::Bayer2x2 => {
            let config = BayerConfig {
                matrix_size: BayerSize::B2,
                quantize,
                color_mode: request.color_mode,
                alpha_mode: request.alpha_mode,
                luminance_model: request.luminance_model,
            };
            apply_bayer(&input_buf, &config)
        }
        TauriAlgorithm::Bayer4x4 => {
            let config = BayerConfig {
                matrix_size: BayerSize::B4,
                quantize,
                color_mode: request.color_mode,
                alpha_mode: request.alpha_mode,
                luminance_model: request.luminance_model,
            };
            apply_bayer(&input_buf, &config)
        }
        TauriAlgorithm::Bayer8x8 => {
            let config = BayerConfig {
                matrix_size: BayerSize::B8,
                quantize,
                color_mode: request.color_mode,
                alpha_mode: request.alpha_mode,
                luminance_model: request.luminance_model,
            };
            apply_bayer(&input_buf, &config)
        }
        TauriAlgorithm::Bayer16x16 => {
            let config = BayerConfig {
                matrix_size: BayerSize::B16,
                quantize,
                color_mode: request.color_mode,
                alpha_mode: request.alpha_mode,
                luminance_model: request.luminance_model,
            };
            apply_bayer(&input_buf, &config)
        }
        TauriAlgorithm::Threshold => {
            // Threshold is equivalent to Bayer 2x2 with zero offset, or direct scalar quantization
            let mut out = vec![0u8; input_buf.data.len()];
            let w = input_buf.width as usize;
            let h = input_buf.height as usize;
            for y in 0..h {
                for x in 0..w {
                    let idx = (y * w + x) * 4;
                    let a_in = input_buf.data[idx + 3];
                    if let AlphaMode::Mask { threshold } = request.alpha_mode {
                        if a_in < threshold {
                            out[idx] = 0;
                            out[idx + 1] = 0;
                            out[idx + 2] = 0;
                            out[idx + 3] = a_in;
                            continue;
                        }
                    }

                    match &quantize {
                        QuantizeMode::Grayscale { levels } => {
                            let lum = request.luminance_model.calculate_u8(
                                input_buf.data[idx],
                                input_buf.data[idx + 1],
                                input_buf.data[idx + 2],
                            );
                            let q = crate::quantize::quantize_scalar(lum, *levels);
                            out[idx] = q;
                            out[idx + 1] = q;
                            out[idx + 2] = q;
                        }
                        QuantizeMode::Palette { colors } => {
                            let [qr, qg, qb] = crate::quantize::find_nearest_palette_color(
                                input_buf.data[idx] as f32,
                                input_buf.data[idx + 1] as f32,
                                input_buf.data[idx + 2] as f32,
                                colors,
                            );
                            out[idx] = qr;
                            out[idx + 1] = qg;
                            out[idx + 2] = qb;
                        }
                    }

                    out[idx + 3] = match request.alpha_mode {
                        AlphaMode::Preserve => a_in,
                        AlphaMode::Mask { .. } => a_in,
                        AlphaMode::Opaque => 255,
                    };
                }
            }
            Ok(ImageBuffer {
                width: input_buf.width,
                height: input_buf.height,
                data: out,
            })
        }
        TauriAlgorithm::HalftoneDot => {
            let ht_config = request.halftone_config.unwrap_or_default();
            crate::halftone::apply_dot_halftone(
                &input_buf,
                &ht_config,
                &quantize,
                request.alpha_mode,
                request.luminance_model,
            )
        }
        TauriAlgorithm::HalftoneLine => {
            let ht_config = request.halftone_config.unwrap_or_default();
            crate::halftone::apply_line_halftone(
                &input_buf,
                &ht_config,
                &quantize,
                request.alpha_mode,
                request.luminance_model,
            )
        }
        TauriAlgorithm::HalftoneClustered => {
            let ht_config = request.halftone_config.unwrap_or_default();
            crate::halftone::apply_clustered_dot_halftone(
                &input_buf,
                &ht_config,
                &quantize,
                request.alpha_mode,
                request.luminance_model,
            )
        }
        TauriAlgorithm::HighDensityMono => {
            let hd_config = request.hd_mono_config.unwrap_or_default();
            crate::high_density::apply_high_density_mono(
                &input_buf,
                &hd_config,
                request.alpha_mode,
                request.luminance_model,
            )
        }
        TauriAlgorithm::GoldenTonal => {
            let config = request.golden_tonal_config.unwrap_or_default();
            crate::golden_tonal::apply_golden_tonal(&input_buf, &config, request.alpha_mode)
        }
    }
    .map_err(|e| e.to_string())?;

    let final_buf = if do_upscale {
        output_buf
            .upscale_nearest(request.width, request.height, scale)
            .map_err(|e| e.to_string())?
    } else {
        output_buf
    };

    let duration_ms = start.elapsed().as_secs_f64() * 1000.0;

    Ok(TauriDitherResponse {
        width: final_buf.width,
        height: final_buf.height,
        rgba_data: final_buf.data,
        duration_ms,
        algorithm: algo_name,
        status: "ok".to_string(),
    })
}
