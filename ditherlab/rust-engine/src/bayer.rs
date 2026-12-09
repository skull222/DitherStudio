use crate::buffer::ImageBuffer;
use crate::color::{AlphaMode, LuminanceModel};
use crate::error::DitherError;
use crate::quantize::{find_nearest_palette_color, quantize_scalar, ColorMode, QuantizeMode};
use serde::{Deserialize, Serialize};

/// Supported Bayer matrix dimensions.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
pub enum BayerSize {
    B2 = 2,
    B4 = 4,
    #[default]
    B8 = 8,
    B16 = 16,
}

impl TryFrom<usize> for BayerSize {
    type Error = DitherError;
    fn try_from(val: usize) -> Result<Self, Self::Error> {
        match val {
            2 => Ok(BayerSize::B2),
            4 => Ok(BayerSize::B4),
            8 => Ok(BayerSize::B8),
            16 => Ok(BayerSize::B16),
            _ => Err(DitherError::InvalidBayerSize { size: val }),
        }
    }
}


// Generates an arbitrary power-of-2 Bayer integer matrix
pub fn generate_bayer_matrix(size: usize) -> Vec<Vec<u32>> {
    if size <= 2 {
        return vec![vec![0, 2], vec![3, 1]];
    }
    let half = size / 2;
    let smaller = generate_bayer_matrix(half);
    let mut matrix = vec![vec![0u32; size]; size];

    for y in 0..half {
        for x in 0..half {
            let val = 4 * smaller[y][x];
            matrix[y][x] = val;
            matrix[y][x + half] = val + 2;
            matrix[y + half][x] = val + 3;
            matrix[y + half][x + half] = val + 1;
        }
    }
    matrix
}

/// Helper struct providing normalized thresholds for ordered dithering.
pub struct BayerMatrix {
    pub size: usize,
    pub thresholds: Vec<f32>, // size * size, threshold in [0.0, 255.0]
    pub dither_offsets: Vec<f32>, // (threshold / 255.0 - 0.5)
}

impl BayerMatrix {
    pub fn new(size: BayerSize) -> Self {
        let n = size as usize;
        let scale = (n * n) as f32;
        let int_mat = generate_bayer_matrix(n);
        let mut thresholds = Vec::with_capacity(n * n);
        let mut dither_offsets = Vec::with_capacity(n * n);

        for y in 0..n {
            for x in 0..n {
                let norm = ((int_mat[y][x] as f32) + 0.5) / scale;
                let thresh = norm * 255.0;
                thresholds.push(thresh);
                dither_offsets.push(norm - 0.5);
            }
        }

        Self {
            size: n,
            thresholds,
            dither_offsets,
        }
    }

    #[inline(always)]
    pub fn threshold_at(&self, x: usize, y: usize) -> f32 {
        let mx = x % self.size;
        let my = y % self.size;
        self.thresholds[my * self.size + mx]
    }

    #[inline(always)]
    pub fn offset_at(&self, x: usize, y: usize) -> f32 {
        let mx = x % self.size;
        let my = y % self.size;
        self.dither_offsets[my * self.size + mx]
    }
}

/// Configuration parameters for Bayer ordered dithering.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BayerConfig {
    pub matrix_size: BayerSize,
    pub quantize: QuantizeMode,
    pub color_mode: ColorMode,
    pub alpha_mode: AlphaMode,
    pub luminance_model: LuminanceModel,
}

impl Default for BayerConfig {
    fn default() -> Self {
        Self {
            matrix_size: BayerSize::B8,
            quantize: QuantizeMode::Grayscale { levels: 2 },
            color_mode: ColorMode::Mono,
            alpha_mode: AlphaMode::Preserve,
            luminance_model: LuminanceModel::Bt601,
        }
    }
}

/// Applies ordered Bayer dithering to an ImageBuffer.
pub fn apply_bayer(input: &ImageBuffer, config: &BayerConfig) -> Result<ImageBuffer, DitherError> {
    input.validate()?;
    crate::quantize::validate_quantize(&config.quantize)?;

    let matrix = BayerMatrix::new(config.matrix_size);
    let total_bytes = input.data.len();
    let mut out = vec![0u8; total_bytes];

    let w = input.width as usize;
    let h = input.height as usize;

    match (&config.quantize, config.color_mode) {
        (QuantizeMode::Grayscale { levels }, ColorMode::Mono) if *levels == 2 => {
            // Fast-path: 1-bit binary thresholding
            for y in 0..h {
                for x in 0..w {
                    let idx = (y * w + x) * 4;
                    let a_in = input.data[idx + 3];

                    match config.alpha_mode {
                        AlphaMode::Mask { threshold } if a_in < threshold => {
                            out[idx] = 0;
                            out[idx + 1] = 0;
                            out[idx + 2] = 0;
                            out[idx + 3] = a_in;
                            continue;
                        }
                        _ => {}
                    }

                    let r = input.data[idx] as f32;
                    let g = input.data[idx + 1] as f32;
                    let b = input.data[idx + 2] as f32;
                    let lum = config.luminance_model.calculate_f32(r, g, b);
                    let threshold = matrix.threshold_at(x, y);

                    let val = if lum >= threshold { 255u8 } else { 0u8 };

                    out[idx] = val;
                    out[idx + 1] = val;
                    out[idx + 2] = val;
                    out[idx + 3] = match config.alpha_mode {
                        AlphaMode::Preserve => a_in,
                        AlphaMode::Mask { .. } => a_in,
                        AlphaMode::Opaque => 255,
                    };
                }
            }
        }
        (QuantizeMode::Grayscale { levels }, ColorMode::Mono | ColorMode::Tonal) => {
            let step = 255.0 / ((*levels - 1) as f32);
            for y in 0..h {
                for x in 0..w {
                    let idx = (y * w + x) * 4;
                    let a_in = input.data[idx + 3];

                    match config.alpha_mode {
                        AlphaMode::Mask { threshold } if a_in < threshold => {
                            out[idx] = 0;
                            out[idx + 1] = 0;
                            out[idx + 2] = 0;
                            out[idx + 3] = a_in;
                            continue;
                        }
                        _ => {}
                    }

                    let r = input.data[idx] as f32;
                    let g = input.data[idx + 1] as f32;
                    let b = input.data[idx + 2] as f32;
                    let lum = config.luminance_model.calculate_f32(r, g, b);

                    let offset = matrix.offset_at(x, y) * step;
                    let perturbed = (lum + offset).clamp(0.0, 255.0);
                    let val = quantize_scalar(perturbed, *levels);

                    out[idx] = val;
                    out[idx + 1] = val;
                    out[idx + 2] = val;
                    out[idx + 3] = match config.alpha_mode {
                        AlphaMode::Preserve => a_in,
                        AlphaMode::Mask { .. } => a_in,
                        AlphaMode::Opaque => 255,
                    };
                }
            }
        }
        (QuantizeMode::Grayscale { levels }, ColorMode::Rgb) => {
            // Per-channel RGB Bayer dithering
            let step = 255.0 / ((*levels - 1) as f32);
            for y in 0..h {
                for x in 0..w {
                    let idx = (y * w + x) * 4;
                    let a_in = input.data[idx + 3];

                    match config.alpha_mode {
                        AlphaMode::Mask { threshold } if a_in < threshold => {
                            out[idx] = 0;
                            out[idx + 1] = 0;
                            out[idx + 2] = 0;
                            out[idx + 3] = a_in;
                            continue;
                        }
                        _ => {}
                    }

                    let offset = matrix.offset_at(x, y) * step;
                    let pr = (input.data[idx] as f32 + offset).clamp(0.0, 255.0);
                    let pg = (input.data[idx + 1] as f32 + offset).clamp(0.0, 255.0);
                    let pb = (input.data[idx + 2] as f32 + offset).clamp(0.0, 255.0);

                    out[idx] = quantize_scalar(pr, *levels);
                    out[idx + 1] = quantize_scalar(pg, *levels);
                    out[idx + 2] = quantize_scalar(pb, *levels);
                    out[idx + 3] = match config.alpha_mode {
                        AlphaMode::Preserve => a_in,
                        AlphaMode::Mask { .. } => a_in,
                        AlphaMode::Opaque => 255,
                    };
                }
            }
        }
        (QuantizeMode::Grayscale { levels }, _) => {
            let step = 255.0 / ((*levels - 1) as f32);
            for y in 0..h {
                for x in 0..w {
                    let idx = (y * w + x) * 4;
                    let a_in = input.data[idx + 3];

                    match config.alpha_mode {
                        AlphaMode::Mask { threshold } if a_in < threshold => {
                            out[idx] = 0;
                            out[idx + 1] = 0;
                            out[idx + 2] = 0;
                            out[idx + 3] = a_in;
                            continue;
                        }
                        _ => {}
                    }

                    let r = input.data[idx] as f32;
                    let g = input.data[idx + 1] as f32;
                    let b = input.data[idx + 2] as f32;
                    let lum = config.luminance_model.calculate_f32(r, g, b);

                    let offset = matrix.offset_at(x, y) * step;
                    let perturbed = (lum + offset).clamp(0.0, 255.0);
                    let val = quantize_scalar(perturbed, *levels);

                    out[idx] = val;
                    out[idx + 1] = val;
                    out[idx + 2] = val;
                    out[idx + 3] = match config.alpha_mode {
                        AlphaMode::Preserve => a_in,
                        AlphaMode::Mask { .. } => a_in,
                        AlphaMode::Opaque => 255,
                    };
                }
            }
        }
        (QuantizeMode::Palette { colors }, _) => {
            // Palette-based Bayer dithering: add dither offset to RGB components before finding nearest color
            for y in 0..h {
                for x in 0..w {
                    let idx = (y * w + x) * 4;
                    let a_in = input.data[idx + 3];

                    match config.alpha_mode {
                        AlphaMode::Mask { threshold } if a_in < threshold => {
                            out[idx] = 0;
                            out[idx + 1] = 0;
                            out[idx + 2] = 0;
                            out[idx + 3] = a_in;
                            continue;
                        }
                        _ => {}
                    }

                    // Spread amplitude based on rough color step
                    let offset = matrix.offset_at(x, y) * (255.0 / (colors.len() as f32).max(2.0));
                    let pr = input.data[idx] as f32 + offset;
                    let pg = input.data[idx + 1] as f32 + offset;
                    let pb = input.data[idx + 2] as f32 + offset;

                    let [qr, qg, qb] = find_nearest_palette_color(pr, pg, pb, colors);

                    out[idx] = qr;
                    out[idx + 1] = qg;
                    out[idx + 2] = qb;
                    out[idx + 3] = match config.alpha_mode {
                        AlphaMode::Preserve => a_in,
                        AlphaMode::Mask { .. } => a_in,
                        AlphaMode::Opaque => 255,
                    };
                }
            }
        }
    }

    Ok(ImageBuffer {
        width: input.width,
        height: input.height,
        data: out,
    })
}
