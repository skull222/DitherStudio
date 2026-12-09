use crate::error::DitherError;
use serde::{Deserialize, Serialize};

/// Color operation mode.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "snake_case")]
pub enum ColorMode {
    /// Pure 1-bit or multi-level monochrome (grayscale luminance).
    #[default]
    Mono,
    /// Grayscale tonal quantization.
    Tonal,
    /// Indexed palette (maps colors to nearest palette color).
    Indexed,
    /// Per-channel RGB quantization (independent R, G, B channels).
    Rgb,
}

/// Quantization mode specification.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", content = "config")]
pub enum QuantizeMode {
    /// Uniform grayscale quantization with given number of steps (>= 2).
    Grayscale { levels: u8 },
    /// Fixed palette matching against an explicit list of RGB colors.
    Palette { colors: Vec<[u8; 3]> },
}

impl Default for QuantizeMode {
    fn default() -> Self {
        QuantizeMode::Grayscale { levels: 2 }
    }
}

/// Quantize a single continuous scalar value [0.0, 255.0] to N evenly spaced discrete levels in [0, 255].
#[inline(always)]
pub fn quantize_scalar(val: f32, levels: u8) -> u8 {
    if levels <= 2 {
        if val >= 127.5 {
            255
        } else {
            0
        }
    } else {
        let step = 255.0 / ((levels - 1) as f32);
        let quantized = ((val / step).round() * step).round();
        quantized.clamp(0.0, 255.0) as u8
    }
}

/// Quantize continuous RGB values to the nearest color in a non-empty palette
/// using a balanced perceptual distance metric (weighted Euclidean in sRGB/linear space
/// with human luminance perception weighting to prevent dominant-color bias).
#[inline(always)]
pub fn find_nearest_palette_color(r: f32, g: f32, b: f32, palette: &[[u8; 3]]) -> [u8; 3] {
    let cr = r.clamp(0.0, 255.0);
    let cg = g.clamp(0.0, 255.0);
    let cb = b.clamp(0.0, 255.0);

    let mut min_dist = f32::MAX;
    let mut best_color = palette[0];

    // Mean red component for Redmean color distance weighting
    for &color in palette {
        let pr = color[0] as f32;
        let pg = color[1] as f32;
        let pb = color[2] as f32;

        let dr = cr - pr;
        let dg = cg - pg;
        let db = cb - pb;

        // Redmean / perceptual weighting formula
        let r_mean = (cr + pr) * 0.5;
        let weight_r = 2.0 + r_mean / 256.0;
        let weight_g = 4.0;
        let weight_b = 2.0 + (255.0 - r_mean) / 256.0;

        let dist = weight_r * dr * dr + weight_g * dg * dg + weight_b * db * db;

        if dist < min_dist {
            min_dist = dist;
            best_color = color;
            if dist == 0.0 {
                break;
            }
        }
    }

    best_color
}

/// Built-in standard palettes.
pub struct Palette;

impl Palette {
    /// Standard 1-bit Black and White palette.
    pub fn monochrome() -> Vec<[u8; 3]> {
        vec![[0, 0, 0], [255, 255, 255]]
    }

    /// 3-color palette (optimized for 3-color quantization).
    pub fn palette_3() -> Vec<[u8; 3]> {
        vec![
            [0, 0, 0],
            [128, 128, 128],
            [255, 255, 255],
        ]
    }

    /// 4-color palette (Game Boy DMG-01 4-shade greenish palette).
    pub fn gameboy() -> Vec<[u8; 3]> {
        vec![
            [15, 56, 15],     // Darkest green
            [48, 98, 48],     // Dark green
            [139, 172, 15],   // Light green
            [155, 188, 15],   // Bright yellow-green
        ]
    }

    /// Classic CGA Mode 1 (High Intensity): Black, Cyan, Magenta, White (4 colors).
    pub fn cga() -> Vec<[u8; 3]> {
        vec![
            [0, 0, 0],
            [85, 255, 255],
            [255, 85, 255],
            [255, 255, 255],
        ]
    }

    /// 8-color standard RGB cube / pastel 8 palette.
    pub fn palette_8() -> Vec<[u8; 3]> {
        vec![
            [0, 0, 0],
            [0, 0, 255],
            [0, 255, 0],
            [0, 255, 255],
            [255, 0, 0],
            [255, 0, 255],
            [255, 255, 0],
            [255, 255, 255],
        ]
    }

    /// Classic CGA 16-color palette.
    pub fn cga_16() -> Vec<[u8; 3]> {
        vec![
            [0, 0, 0],       // Black
            [0, 0, 170],     // Blue
            [0, 170, 0],     // Green
            [0, 170, 170],   // Cyan
            [170, 0, 0],     // Red
            [170, 0, 170],   // Magenta
            [170, 85, 0],    // Brown
            [170, 170, 170], // Light Gray
            [85, 85, 85],    // Dark Gray
            [85, 85, 255],   // Bright Blue
            [85, 255, 85],   // Bright Green
            [85, 255, 255],  // Bright Cyan
            [255, 85, 85],   // Bright Red
            [255, 85, 255],  // Bright Magenta
            [255, 255, 85],  // Yellow
            [255, 255, 255], // White
        ]
    }

    /// 3-color primary/neutral palette.
    pub fn cga_3() -> Vec<[u8; 3]> {
        vec![
            [0, 0, 0],
            [255, 255, 255],
            [255, 0, 0],
        ]
    }

    /// Pastel palette (4 colors).
    pub fn pastel_4() -> Vec<[u8; 3]> {
        vec![
            [255, 179, 186],
            [255, 223, 186],
            [186, 255, 201],
            [186, 225, 255],
        ]
    }

    /// Neon palette (4 colors).
    pub fn neon_4() -> Vec<[u8; 3]> {
        vec![
            [255, 16, 240],
            [0, 255, 255],
            [57, 255, 20],
            [255, 255, 0],
        ]
    }

    /// Pastel 8-color palette.
    pub fn pastel_8() -> Vec<[u8; 3]> {
        vec![
            [255, 179, 186],
            [255, 223, 186],
            [255, 255, 186],
            [186, 255, 201],
            [186, 225, 255],
            [221, 160, 221],
            [255, 218, 185],
            [240, 255, 240],
        ]
    }

    /// Neon 8-color palette.
    pub fn neon_8() -> Vec<[u8; 3]> {
        vec![
            [255, 16, 240],
            [0, 255, 255],
            [57, 255, 20],
            [255, 255, 0],
            [255, 105, 180],
            [0, 191, 255],
            [50, 205, 50],
            [255, 69, 0],
        ]
    }

    /// Pastel 16-color palette.
    pub fn pastel_16() -> Vec<[u8; 3]> {
        vec![
            [255, 179, 186], [255, 223, 186], [255, 255, 186], [186, 255, 201],
            [186, 225, 255], [221, 160, 221], [255, 218, 185], [240, 255, 240],
            [255, 192, 203], [230, 230, 250], [255, 239, 213], [245, 222, 179],
            [176, 224, 230], [255, 228, 225], [240, 255, 255], [250, 240, 230],
        ]
    }

    /// Neon 16-color palette.
    pub fn neon_16() -> Vec<[u8; 3]> {
        vec![
            [255, 16, 240], [0, 255, 255], [57, 255, 20], [255, 255, 0],
            [255, 105, 180], [0, 191, 255], [50, 205, 50], [255, 69, 0],
            [255, 0, 128], [0, 255, 128], [128, 0, 255], [255, 128, 0],
            [0, 128, 255], [128, 255, 0], [255, 0, 255], [0, 255, 0],
        ]
    }

    /// Perceptual color quantization using Median-Cut algorithm on image RGB samples.
    pub fn median_cut(pixels: &[[u8; 3]], max_colors: usize) -> Vec<[u8; 3]> {
        if pixels.is_empty() || max_colors == 0 {
            return vec![[0, 0, 0]];
        }
        let target_colors = max_colors.max(1).min(256);
        let mut boxes = vec![pixels.to_vec()];

        while boxes.len() < target_colors {
            let mut best_box_idx = None;
            let mut max_range = -1;

            for (i, b) in boxes.iter().enumerate() {
                if b.len() <= 1 { continue; }
                let (rmin, rmax, gmin, gmax, bmin, bmax) = color_bounds(b);
                let span = (rmax - rmin).max(gmax - gmin).max(bmax - bmin) as i32;
                if span > max_range {
                    max_range = span;
                    best_box_idx = Some(i);
                }
            }

            if let Some(idx) = best_box_idx {
                let mut box_pixels = boxes.remove(idx);
                let (rmin, rmax, gmin, gmax, bmin, bmax) = color_bounds(&box_pixels);
                let r_span = rmax - rmin;
                let g_span = gmax - gmin;
                let b_span = bmax - bmin;

                if r_span >= g_span && r_span >= b_span {
                    box_pixels.sort_unstable_by_key(|p| p[0]);
                } else if g_span >= r_span && g_span >= b_span {
                    box_pixels.sort_unstable_by_key(|p| p[1]);
                } else {
                    box_pixels.sort_unstable_by_key(|p| p[2]);
                }

                let mid = box_pixels.len() / 2;
                let second = box_pixels.split_off(mid);
                boxes.push(box_pixels);
                boxes.push(second);
            } else {
                break;
            }
        }

        boxes.into_iter().map(|b| {
            if b.is_empty() { [0, 0, 0] } else {
                let mut sum_r = 0u64;
                let mut sum_g = 0u64;
                let mut sum_b = 0u64;
                for p in &b {
                    sum_r += p[0] as u64;
                    sum_g += p[1] as u64;
                    sum_b += p[2] as u64;
                }
                let count = b.len() as u64;
                [(sum_r / count) as u8, (sum_g / count) as u8, (sum_b / count) as u8]
            }
        }).collect()
    }
}

/// Helper to compute min/max bounds for a set of RGB colors.
fn color_bounds(pixels: &[[u8; 3]]) -> (u8, u8, u8, u8, u8, u8) {
    let mut rmin = 255;
    let mut rmax = 0;
    let mut gmin = 255;
    let mut gmax = 0;
    let mut bmin = 255;
    let mut bmax = 0;

    for p in pixels {
        rmin = rmin.min(p[0]);
        rmax = rmax.max(p[0]);
        gmin = gmin.min(p[1]);
        gmax = gmax.max(p[1]);
        bmin = bmin.min(p[2]);
        bmax = bmax.max(p[2]);
    }
    (rmin, rmax, gmin, gmax, bmin, bmax)
}

/// Validates quantization configuration.
pub fn validate_quantize(mode: &QuantizeMode) -> Result<(), DitherError> {
    match mode {
        QuantizeMode::Grayscale { levels } => {
            if *levels < 2 {
                return Err(DitherError::InvalidLevels { levels: *levels });
            }
        }
        QuantizeMode::Palette { colors } => {
            if colors.is_empty() {
                return Err(DitherError::EmptyPalette);
            }
        }
    }
    Ok(())
}
