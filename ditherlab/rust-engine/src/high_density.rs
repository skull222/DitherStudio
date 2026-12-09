//! Specialized High Density Monochrome Module
//!
//! Provides dedicated high-density monochrome screening optimized for dark backgrounds (#080808)
//! with ink colors #F5F5F5 (white) or #C8CDD2 (silver), independent frequency and micro-dot radius
//! control, and exact tone preservation without premature binarization.

use crate::buffer::ImageBuffer;
use crate::color::{AlphaMode, LuminanceModel};
use crate::error::DitherError;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum HighDensityInk {
    White,
    Silver,
}

impl Default for HighDensityInk {
    fn default() -> Self {
        HighDensityInk::White
    }
}

fn default_hd_frequency() -> f64 {
    24.0
}

fn default_hd_min_radius() -> f64 {
    0.05
}

fn default_hd_max_radius() -> f64 {
    0.48
}

fn default_hd_angle() -> f64 {
    45.0
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HighDensityMonoConfig {
    #[serde(default)]
    pub ink: HighDensityInk,
    #[serde(default = "default_hd_frequency")]
    pub frequency: f64,
    #[serde(default = "default_hd_min_radius")]
    pub min_radius: f64,
    #[serde(default = "default_hd_max_radius")]
    pub max_radius: f64,
    #[serde(default = "default_hd_angle")]
    pub angle: f64,
    #[serde(default = "default_hd_gamma")]
    pub gamma: f64,
    #[serde(default = "default_hd_contrast")]
    pub contrast: f64,
    #[serde(default = "default_hd_weighting")]
    pub weighting: HighDensityWeighting,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum HighDensityWeighting {
    Uniform,
    Gaussian,
}

fn default_hd_weighting() -> HighDensityWeighting {
    HighDensityWeighting::Uniform
}

fn default_hd_gamma() -> f64 {
    1.0
}

fn default_hd_contrast() -> f64 {
    1.0
}

impl Default for HighDensityMonoConfig {
    fn default() -> Self {
        Self {
            ink: HighDensityInk::White,
            frequency: default_hd_frequency(),
            min_radius: default_hd_min_radius(),
            max_radius: default_hd_max_radius(),
            angle: default_hd_angle(),
            gamma: default_hd_gamma(),
            contrast: default_hd_contrast(),
            weighting: HighDensityWeighting::Uniform,
        }
    }
}

/// Applies specialized High Density Monochrome screening to the input ImageBuffer.
///
/// Features:
/// - Background color: #080808
/// - Ink colors: #F5F5F5 (white) or #C8CDD2 (silver)
/// - Independent frequency and micro-dot radius control.
/// - Continuous tone preservation via smooth antialiased circular micro-dots without premature binarization.
pub fn apply_high_density_mono(
    input: &ImageBuffer,
    config: &HighDensityMonoConfig,
    alpha_mode: AlphaMode,
    luminance_model: LuminanceModel,
) -> Result<ImageBuffer, DitherError> {
    input.validate()?;

    let w = input.width as usize;
    let h = input.height as usize;
    let mut out = vec![0u8; input.data.len()];

    let bg_color = [8u8, 8u8, 8u8];
    let ink_color = match config.ink {
        HighDensityInk::White => [245u8, 245u8, 245u8],
        HighDensityInk::Silver => [200u8, 205u8, 210u8], // #C8CDD2
    };

    let s = config.frequency.max(1.0);
    let angle_rad = config.angle.to_radians();
    let cos_a = angle_rad.cos();
    let sin_a = angle_rad.sin();

    let r_min_norm = config.min_radius.max(0.0);
    let r_max_norm = config.max_radius.max(0.001);
    let min_r = s * r_min_norm;
    let max_r = s * r_max_norm;

    for y in 0..h {
        let row_offset = y * w;
        let y_f = y as f64;
        for x in 0..w {
            let idx = (row_offset + x) * 4;
            let a_in = input.data[idx + 3];

            if let AlphaMode::Mask { threshold } = alpha_mode {
                if a_in < threshold {
                    out[idx] = 0;
                    out[idx + 1] = 0;
                    out[idx + 2] = 0;
                    out[idx + 3] = a_in;
                    continue;
                }
            }

            let x_f = x as f64;

            // 1. Transform to screen coordinate frame (u, v)
            let u = x_f * cos_a + y_f * sin_a;
            let v = -x_f * sin_a + y_f * cos_a;

            // 2. Cell coordinates and center
            let cell_i = (u / s).floor();
            let cell_j = (v / s).floor();
            let uc = (cell_i + 0.5) * s;
            let vc = (cell_j + 0.5) * s;

            // 3. Inverse transform center to image space for stable luminance sampling
            let xc = uc * cos_a - vc * sin_a;
            let yc = uc * sin_a + vc * cos_a;

            let clamp_xc = (xc.round() as isize).clamp(0, (w - 1) as isize) as usize;
            let clamp_yc = (yc.round() as isize).clamp(0, (h - 1) as isize) as usize;
            let _center_idx = (clamp_yc * w + clamp_xc) * 4;

            let mut sum_lum = 0.0;
            let mut sum_weight = 0.0;

            // Weighted area averaging for more stable luminance sampling
            for dy in -1..=1 {
                for dx in -1..=1 {
                    let sx = (clamp_xc as isize + dx).clamp(0, (w - 1) as isize) as usize;
                    let sy = (clamp_yc as isize + dy).clamp(0, (h - 1) as isize) as usize;
                    let s_idx = (sy * w + sx) * 4;
                    
                    let weight = match config.weighting {
                        HighDensityWeighting::Uniform => 1.0,
                        HighDensityWeighting::Gaussian => {
                            let dist_sq = (dx * dx + dy * dy) as f64;
                            (-dist_sq / 2.0).exp()
                        }
                    };

                    sum_lum += luminance_model.calculate_u8(
                        input.data[s_idx],
                        input.data[s_idx + 1],
                        input.data[s_idx + 2],
                    ) as f64 * weight;
                    sum_weight += weight;
                }
            }
            let avg_lum = (sum_lum / sum_weight) / 255.0;

            // 2. Contrast adjustment (centered at 0.5)
            let mut lum = avg_lum;
            if (config.contrast - 1.0).abs() > 1e-5 {
                lum = ((lum - 0.5) * config.contrast + 0.5).clamp(0.0, 1.0);
            }

            // 3. Tonal Mapping (Gamma-aware / Power curve)
            // We apply gamma to the luminance to preserve detail in shadows/highlights
            if (config.gamma - 1.0).abs() > 1e-5 {
                lum = lum.powf(1.0 / config.gamma);
            }
            
            let cell_lum_norm = lum;

            // 4. Modulate target micro-dot radius based on luminance
            // Using the gamma-corrected luminance for the radius ensures more "photographic" distribution
            let target_r = min_r + cell_lum_norm * (max_r - min_r);

            // 5. Displacement from cell center
            let du = u - uc;
            let dv = v - vc;
            let dist = (du * du + dv * dv).sqrt();

            // 6. Subpixel antialiased coverage
            // To avoid 'boxy' or 'rhombus' artifacts, we use a smooth sigmoid-like transition
            // based on the strictly Euclidean distance.
            let coverage = if target_r <= 1e-5 {
                0.0
            } else {
                let signed_dist = target_r - dist;
                // A sharper but still smooth transition avoids the "boxy" look of simple linear AA
                // while maintaining the photographic print feel.
                (signed_dist * 2.0 + 0.5).clamp(0.0, 1.0)
            };

            // 7. Blend between background color and ink color based on coverage
            let r_blend = (bg_color[0] as f64 * (1.0 - coverage) + ink_color[0] as f64 * coverage).round().clamp(0.0, 255.0) as u8;
            let g_blend = (bg_color[1] as f64 * (1.0 - coverage) + ink_color[1] as f64 * coverage).round().clamp(0.0, 255.0) as u8;
            let b_blend = (bg_color[2] as f64 * (1.0 - coverage) + ink_color[2] as f64 * coverage).round().clamp(0.0, 255.0) as u8;

            out[idx] = r_blend;
            out[idx + 1] = g_blend;
            out[idx + 2] = b_blend;
            out[idx + 3] = match alpha_mode {
                AlphaMode::Preserve => a_in,
                AlphaMode::Mask { .. } => a_in,
                AlphaMode::Opaque => 255,
            };
        }
    }

    Ok(ImageBuffer {
        width: input.width,
        height: input.height,
        data: out,
    })
}
