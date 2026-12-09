//! Pure Mathematical Halftone Screening Engine
//!
//! Provides Dot Halftone (Euclidean circles and ellipses), Line Halftone,
//! and Clustered Dot algorithms with exact geometric rotated coordinates.

use crate::buffer::ImageBuffer;
use crate::color::{AlphaMode, LuminanceModel};
use crate::error::DitherError;
use crate::quantize::{validate_quantize, QuantizeMode};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum HalftoneType {
    Dot,
    Line,
    ClusteredDot,
}

impl Default for HalftoneType {
    fn default() -> Self {
        HalftoneType::Dot
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum HalftoneDotShape {
    Circle,
    Ellipse,
}

impl Default for HalftoneDotShape {
    fn default() -> Self {
        HalftoneDotShape::Circle
    }
}

fn default_frequency() -> f64 {
    16.0
}
fn default_angle() -> f64 {
    45.0
}
fn default_intensity() -> f64 {
    1.0
}
fn default_aspect_ratio() -> f64 {
    1.0
}
fn default_min_radius() -> f64 {
    0.0
}
fn default_max_radius() -> f64 {
    std::f64::consts::FRAC_1_SQRT_2 // ~0.7071
}

/// Shared halftone settings; legacy Rust snake_case keys remain accepted.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HalftoneConfig {
    #[serde(default, rename = "type", alias = "halftone_type")]
    pub halftone_type: HalftoneType,
    #[serde(default = "default_frequency")]
    pub frequency: f64,
    #[serde(default = "default_angle")]
    pub angle: f64,
    #[serde(default = "default_intensity")]
    pub intensity: f64,
    /// Circle or ellipse geometry; aspect_ratio only affects ellipses.
    #[serde(default, alias = "dot_shape")]
    pub dot_shape: HalftoneDotShape,
    #[serde(default = "default_aspect_ratio", alias = "aspect_ratio")]
    pub aspect_ratio: f64,
    #[serde(default = "default_min_radius", alias = "min_radius")]
    pub min_radius: f64,
    #[serde(default = "default_max_radius", alias = "max_radius")]
    pub max_radius: f64,
    /// Pixel offset consumed by line screening.
    #[serde(default)]
    pub phase: f64,
}

impl HalftoneConfig {
    pub fn validate(&self) -> Result<(), DitherError> {
        if [
            self.frequency,
            self.angle,
            self.intensity,
            self.aspect_ratio,
            self.min_radius,
            self.max_radius,
            self.phase,
        ]
        .iter()
        .any(|value| !value.is_finite())
        {
            return Err(DitherError::InvalidHalftoneConfig {
                reason: "all numeric parameters must be finite",
            });
        }

        Ok(())
    }

    /// Returns the frequency parameter.
    pub fn frequency(&self) -> f64 {
        self.frequency
    }

    /// Returns min_radius parameter.
    pub fn min_radius(&self) -> f64 {
        self.min_radius
    }

    /// Returns max_radius parameter.
    pub fn max_radius(&self) -> f64 {
        self.max_radius
    }

    /// Returns the dot_shape parameter.
    pub fn dot_shape(&self) -> HalftoneDotShape {
        self.dot_shape
    }

    /// Returns the aspect_ratio parameter.
    pub fn aspect_ratio(&self) -> f64 {
        self.aspect_ratio
    }

    /// Returns the angle parameter.
    pub fn angle(&self) -> f64 {
        self.angle
    }
}

impl Default for HalftoneConfig {
    fn default() -> Self {
        Self {
            halftone_type: HalftoneType::Dot,
            frequency: default_frequency(),
            angle: default_angle(),
            intensity: default_intensity(),
            dot_shape: HalftoneDotShape::Circle,
            aspect_ratio: default_aspect_ratio(),
            min_radius: default_min_radius(),
            max_radius: default_max_radius(),
            phase: 0.0,
        }
    }
}

#[inline(always)]
fn quantize_gray_coverage(coverage: f64, levels: u8) -> u8 {
    let value = (1.0 - coverage) * 255.0;
    let step = 255.0 / (levels - 1) as f64;
    ((value / step).round() * step).round().clamp(0.0, 255.0) as u8
}

fn dot_cell_coverage(radius: f64) -> f64 {
    if radius <= 0.5 {
        return (std::f64::consts::PI * radius * radius).clamp(0.0, 1.0);
    }
    if radius >= std::f64::consts::FRAC_1_SQRT_2 {
        return 1.0;
    }

    let corner_x = (radius * radius - 0.25).sqrt();
    let primitive = |x: f64| {
        0.5 * (x * (radius * radius - x * x).sqrt()
            + radius * radius * (x / radius).asin())
    };
    (2.0 * corner_x + 4.0 * (primitive(0.5) - primitive(corner_x))).clamp(0.0, 1.0)
}

fn radius_for_dot_coverage(coverage: f64, min_radius: f64, max_radius: f64) -> f64 {
    let min_coverage = dot_cell_coverage(min_radius);
    let max_coverage = dot_cell_coverage(max_radius);
    if coverage <= min_coverage {
        return min_radius;
    }
    if coverage >= max_coverage {
        return max_radius;
    }

    let mut low = min_radius;
    let mut high = max_radius;
    for _ in 0..16 {
        let mid = (low + high) * 0.5;
        if dot_cell_coverage(mid) < coverage {
            low = mid;
        } else {
            high = mid;
        }
    }
    (low + high) * 0.5
}

fn build_dot_radius_lut(min_radius: f64, max_radius: f64) -> [f64; 256] {
    let min_coverage = dot_cell_coverage(min_radius);
    let max_coverage = dot_cell_coverage(max_radius);
    std::array::from_fn(|index| {
        let darkness = index as f64 / 255.0;
        let coverage = min_coverage + darkness * (max_coverage - min_coverage);
        radius_for_dot_coverage(coverage, min_radius, max_radius)
    })
}

/// Applies Dot Halftone screening to the input ImageBuffer.
pub fn apply_dot_halftone(
    input: &ImageBuffer,
    config: &HalftoneConfig,
    quantize: &QuantizeMode,
    alpha_mode: AlphaMode,
    luminance_model: LuminanceModel,
) -> Result<ImageBuffer, DitherError> {
    input.validate()?;
    config.validate()?;
    validate_quantize(quantize)?;

    let w = input.width as usize;
    let h = input.height as usize;
    let mut out = vec![0u8; input.data.len()];

    let s = config.frequency().max(1.0);
    let angle_rad = config.angle().to_radians();
    let cos_a = angle_rad.cos();
    let sin_a = angle_rad.sin();

    let r_min_norm = config.min_radius().max(0.0);
    let r_max_norm = config.max_radius().max(0.01);
    let min_r = s * r_min_norm;
    let max_r = s * r_max_norm;
    let dot_radius_lut = if r_min_norm <= r_max_norm
        && dot_cell_coverage(r_min_norm) < dot_cell_coverage(r_max_norm)
    {
        Some(build_dot_radius_lut(r_min_norm, r_max_norm))
    } else {
        None
    };

    let intensity = config.intensity.max(0.01);
    let is_ellipse = config.dot_shape() == HalftoneDotShape::Ellipse;
    let aspect_ratio = config.aspect_ratio().clamp(0.1, 10.0);
    let sqrt_aspect = aspect_ratio.sqrt();

    // Palette extremes if in Palette mode
    let (pal_dark, pal_light) = match quantize {
        QuantizeMode::Palette { colors } if !colors.is_empty() => {
            let mut min_l = f32::INFINITY;
            let mut max_l = f32::NEG_INFINITY;
            let mut dark = colors[0];
            let mut light = colors[0];
            for &c in colors {
                let l = luminance_model.calculate_u8(c[0], c[1], c[2]);
                if l < min_l {
                    min_l = l;
                    dark = c;
                }
                if l > max_l {
                    max_l = l;
                    light = c;
                }
            }
            (dark, light)
        }
        _ => ([0, 0, 0], [255, 255, 255]),
    };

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
            let center_idx = (clamp_yc * w + clamp_xc) * 4;

            let cr = input.data[center_idx];
            let cg = input.data[center_idx + 1];
            let cb = input.data[center_idx + 2];
            let cell_lum_norm = (luminance_model.calculate_u8(cr, cg, cb) / 255.0) as f64;

            // 4. Map tone to approximate ink area, not linearly to radius.
            let darkness = (1.0 - cell_lum_norm).clamp(0.0, 1.0);
            let target_r = if let Some(radius_lut) = &dot_radius_lut {
                let lut_position = darkness * 255.0;
                let lower = lut_position.floor() as usize;
                let upper = (lower + 1).min(255);
                let fraction = lut_position - lower as f64;
                let radius_norm = radius_lut[lower]
                    + (radius_lut[upper] - radius_lut[lower]) * fraction;
                radius_norm * s * intensity
            } else {
                (min_r + darkness * (max_r - min_r)) * intensity
            };

            // 5. Displacement from cell center
            let du = u - uc;
            let dv = v - vc;

            // 6. Geometric distance (Circle vs Ellipse)
            let dist = if is_ellipse {
                ((du / sqrt_aspect).powi(2) + (dv * sqrt_aspect).powi(2)).sqrt()
            } else {
                (du.powi(2) + dv.powi(2)).sqrt()
            };

            // 7. Signed distance and coverage
            let coverage = if target_r <= 1e-5 {
                0.0
            } else {
                let signed_dist = target_r - dist;
                (signed_dist + 0.5).clamp(0.0, 1.0)
            };

            // 8. Output assignment
            match quantize {
                QuantizeMode::Palette { .. } => {
                    if coverage >= 0.5 {
                        out[idx] = pal_dark[0];
                        out[idx + 1] = pal_dark[1];
                        out[idx + 2] = pal_dark[2];
                    } else {
                        out[idx] = pal_light[0];
                        out[idx + 1] = pal_light[1];
                        out[idx + 2] = pal_light[2];
                    }
                }
                QuantizeMode::Grayscale { levels } if *levels == 2 => {
                    let val = if coverage >= 0.5 { 0 } else { 255 };
                    out[idx] = val;
                    out[idx + 1] = val;
                    out[idx + 2] = val;
                }
                QuantizeMode::Grayscale { levels } => {
                    let gray_val = quantize_gray_coverage(coverage, *levels);
                    out[idx] = gray_val;
                    out[idx + 1] = gray_val;
                    out[idx + 2] = gray_val;
                }
            }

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

/// Applies Line Halftone screening to the input ImageBuffer.
pub fn apply_line_halftone(
    input: &ImageBuffer,
    config: &HalftoneConfig,
    quantize: &QuantizeMode,
    alpha_mode: AlphaMode,
    luminance_model: LuminanceModel,
) -> Result<ImageBuffer, DitherError> {
    input.validate()?;
    config.validate()?;
    validate_quantize(quantize)?;

    let w = input.width as usize;
    let h = input.height as usize;
    let mut out = vec![0u8; input.data.len()];

    let s = config.frequency().max(1.0);
    let angle_rad = config.angle().to_radians();
    let cos_a = angle_rad.cos();
    let sin_a = angle_rad.sin();
    let phase = config.phase;

    let r_min_norm = config.min_radius().max(0.0);
    let r_max_norm = config.max_radius().max(0.01);
    let min_w = s * r_min_norm;
    let max_w = s * r_max_norm;

    let intensity = config.intensity.max(0.01);

    // Palette extremes if in Palette mode
    let (pal_dark, pal_light) = match quantize {
        QuantizeMode::Palette { colors } if !colors.is_empty() => {
            let mut min_l = f32::INFINITY;
            let mut max_l = f32::NEG_INFINITY;
            let mut dark = colors[0];
            let mut light = colors[0];
            for &c in colors {
                let l = luminance_model.calculate_u8(c[0], c[1], c[2]);
                if l < min_l {
                    min_l = l;
                    dark = c;
                }
                if l > max_l {
                    max_l = l;
                    light = c;
                }
            }
            (dark, light)
        }
        _ => ([0, 0, 0], [255, 255, 255]),
    };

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

            // 1. Orthogonal coordinate along modulation axis
            let p = -x_f * sin_a + y_f * cos_a + phase;

            // 2. Distance from centerline of the current period
            let k = (p / s).floor();
            let pc = (k + 0.5) * s;
            let dp = (p - pc).abs();

            // 3. Local luminance
            let cr = input.data[idx];
            let cg = input.data[idx + 1];
            let cb = input.data[idx + 2];
            let lum_norm = (luminance_model.calculate_u8(cr, cg, cb) / 255.0) as f64;

            // 4. Modulate target half-width
            let target_half_w = (min_w + (1.0 - lum_norm) * (max_w - min_w)) * intensity;

            // 5. Signed distance and coverage
            let coverage = if target_half_w <= 1e-5 {
                0.0
            } else {
                let signed_dist = target_half_w - dp;
                (signed_dist + 0.5).clamp(0.0, 1.0)
            };

            // 6. Output assignment
            match quantize {
                QuantizeMode::Palette { .. } => {
                    if coverage >= 0.5 {
                        out[idx] = pal_dark[0];
                        out[idx + 1] = pal_dark[1];
                        out[idx + 2] = pal_dark[2];
                    } else {
                        out[idx] = pal_light[0];
                        out[idx + 1] = pal_light[1];
                        out[idx + 2] = pal_light[2];
                    }
                }
                QuantizeMode::Grayscale { levels } if *levels == 2 => {
                    let val = if coverage >= 0.5 { 0 } else { 255 };
                    out[idx] = val;
                    out[idx + 1] = val;
                    out[idx + 2] = val;
                }
                QuantizeMode::Grayscale { levels } => {
                    let gray_val = quantize_gray_coverage(coverage, *levels);
                    out[idx] = gray_val;
                    out[idx + 1] = gray_val;
                    out[idx + 2] = gray_val;
                }
            }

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

/// Applies Clustered Dot Halftone screening to the input ImageBuffer.
/// Implements the continuous Holladay / PostScript Cosine spot threshold function:
///   T(u, v) = 0.5 * (1.0 + 0.5 * (cos(2π u) + cos(2π v)))
pub fn apply_clustered_dot_halftone(
    input: &ImageBuffer,
    config: &HalftoneConfig,
    quantize: &QuantizeMode,
    alpha_mode: AlphaMode,
    luminance_model: LuminanceModel,
) -> Result<ImageBuffer, DitherError> {
    input.validate()?;
    config.validate()?;
    validate_quantize(quantize)?;

    let w = input.width as usize;
    let h = input.height as usize;
    let mut out = vec![0u8; input.data.len()];

    let s = config.frequency().max(1.0);
    let angle_rad = config.angle().to_radians();
    let cos_a = angle_rad.cos();
    let sin_a = angle_rad.sin();
    let intensity = config.intensity.max(0.01);

    // Palette extremes if in Palette mode
    let (pal_dark, pal_light) = match quantize {
        QuantizeMode::Palette { colors } if !colors.is_empty() => {
            let mut min_l = f32::INFINITY;
            let mut max_l = f32::NEG_INFINITY;
            let mut dark = colors[0];
            let mut light = colors[0];
            for &c in colors {
                let l = luminance_model.calculate_u8(c[0], c[1], c[2]);
                if l < min_l {
                    min_l = l;
                    dark = c;
                }
                if l > max_l {
                    max_l = l;
                    light = c;
                }
            }
            (dark, light)
        }
        _ => ([0, 0, 0], [255, 255, 255]),
    };

    let two_pi = 2.0 * std::f64::consts::PI;

    for y in 0..h {
        let row_offset = y * w;
        let y_f = y as f64 + 0.5;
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

            let x_f = x as f64 + 0.5;

            // 1. Transform coordinates to screen space
            let u = x_f * cos_a + y_f * sin_a;
            let v = -x_f * sin_a + y_f * cos_a;

            // 2. Identify cell center in image space for stable luminance sampling
            let cell_i = (u / s).floor();
            let cell_j = (v / s).floor();
            let uc = (cell_i + 0.5) * s;
            let vc = (cell_j + 0.5) * s;

            let xc = uc * cos_a - vc * sin_a;
            let yc = uc * sin_a + vc * cos_a;
            let clamp_xc = (xc.round() as isize).clamp(0, (w - 1) as isize) as usize;
            let clamp_yc = (yc.round() as isize).clamp(0, (h - 1) as isize) as usize;
            let center_idx = (clamp_yc * w + clamp_xc) * 4;

            let cr = input.data[center_idx];
            let cg = input.data[center_idx + 1];
            let cb = input.data[center_idx + 2];
            let lum_norm = (luminance_model.calculate_u8(cr, cg, cb) / 255.0) as f64;

            // 3. Normalized cell coordinates in [0.0, 1.0)
            let u_norm = ((u % s) + s) % s / s;
            let v_norm = ((v % s) + s) % s / s;

            // 4. Documented Holladay / PostScript Cosine spot function T(u, v) in [0.0, 1.0]
            let threshold_t =
                0.5 * (1.0 + 0.5 * ((two_pi * u_norm).cos() + (two_pi * v_norm).cos()));

            // 5. Target ink requirement
            let target_ink = ((1.0 - lum_norm) * intensity).clamp(0.0, 1.0);

            // 6. Subpixel antialiased coverage
            let coverage = if target_ink <= 1e-5 {
                0.0
            } else if target_ink >= 0.99999 {
                1.0
            } else {
                let diff = (target_ink - threshold_t) * s;
                (diff + 0.5).clamp(0.0, 1.0)
            };

            // 7. Output assignment
            match quantize {
                QuantizeMode::Palette { .. } => {
                    if coverage >= 0.5 {
                        out[idx] = pal_dark[0];
                        out[idx + 1] = pal_dark[1];
                        out[idx + 2] = pal_dark[2];
                    } else {
                        out[idx] = pal_light[0];
                        out[idx + 1] = pal_light[1];
                        out[idx + 2] = pal_light[2];
                    }
                }
                QuantizeMode::Grayscale { levels } if *levels == 2 => {
                    let val = if coverage >= 0.5 { 0 } else { 255 };
                    out[idx] = val;
                    out[idx + 1] = val;
                    out[idx + 2] = val;
                }
                QuantizeMode::Grayscale { levels } => {
                    let gray_val = quantize_gray_coverage(coverage, *levels);
                    out[idx] = gray_val;
                    out[idx + 1] = gray_val;
                    out[idx + 2] = gray_val;
                }
            }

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
