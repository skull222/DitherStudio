use crate::buffer::ImageBuffer;
use crate::color::{AlphaMode, Rgb, Rgba};
use crate::error::DitherError;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum GoldenTonalMode {
    Continuous,
    Discrete,
}

impl Default for GoldenTonalMode {
    fn default() -> Self {
        GoldenTonalMode::Continuous
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct GoldenTonalConfig {
    #[serde(default)]
    pub mode: GoldenTonalMode,
    #[serde(default = "default_gt_gamma")]
    pub gamma: f64,
    #[serde(default = "default_gt_contrast")]
    pub contrast: f64,
    #[serde(default = "default_gt_ink_density")]
    pub ink_density: f64,
    #[serde(default = "default_gt_shadow_depth")]
    pub shadow_depth: f64,
    #[serde(default = "default_gt_highlight_intensity")]
    pub highlight_intensity: f64,
    #[serde(default = "default_gt_metallic_response")]
    pub metallic_response: f64,
    #[serde(default = "default_gt_transition_width")]
    pub transition_width: f64,
}

fn default_gt_gamma() -> f64 {
    1.0
}
fn default_gt_contrast() -> f64 {
    1.0
}
fn default_gt_ink_density() -> f64 {
    1.0
}
fn default_gt_shadow_depth() -> f64 {
    0.08
}
fn default_gt_highlight_intensity() -> f64 {
    1.0
}
fn default_gt_metallic_response() -> f64 {
    1.0
}
fn default_gt_transition_width() -> f64 {
    0.04
}

impl Default for GoldenTonalConfig {
    fn default() -> Self {
        Self {
            mode: GoldenTonalMode::Continuous,
            gamma: default_gt_gamma(),
            contrast: default_gt_contrast(),
            ink_density: default_gt_ink_density(),
            shadow_depth: default_gt_shadow_depth(),
            highlight_intensity: default_gt_highlight_intensity(),
            metallic_response: default_gt_metallic_response(),
            transition_width: default_gt_transition_width(),
        }
    }
}

impl GoldenTonalConfig {
    pub fn validate(&self) -> Result<(), DitherError> {
        let finite_range = |value: f64, min: f64, max: f64| value.is_finite() && value >= min && value <= max;
        if !finite_range(self.gamma, 0.01, 10.0) {
            return Err(DitherError::InvalidGoldenTonalConfig { reason: "gamma must be finite and in 0.01..=10" });
        }
        if !finite_range(self.contrast, 0.0, 4.0) {
            return Err(DitherError::InvalidGoldenTonalConfig { reason: "contrast must be finite and in 0..=4" });
        }
        if !finite_range(self.ink_density, 0.0, 4.0) {
            return Err(DitherError::InvalidGoldenTonalConfig { reason: "ink_density must be finite and in 0..=4" });
        }
        if !finite_range(self.shadow_depth, 0.0, 0.99) {
            return Err(DitherError::InvalidGoldenTonalConfig { reason: "shadow_depth must be finite and in 0..=0.99" });
        }
        if !finite_range(self.highlight_intensity, 0.0, 4.0) {
            return Err(DitherError::InvalidGoldenTonalConfig { reason: "highlight_intensity must be finite and in 0..=4" });
        }
        if !finite_range(self.metallic_response, 0.01, 10.0) {
            return Err(DitherError::InvalidGoldenTonalConfig { reason: "metallic_response must be finite and in 0.01..=10" });
        }
        if !finite_range(self.transition_width, 0.0, 0.25) {
            return Err(DitherError::InvalidGoldenTonalConfig { reason: "transition_width must be finite and in 0..=0.25" });
        }
        Ok(())
    }
}

pub struct GoldenTonal {
    background: Rgba,
    palette: [Rgb; 4],
}

impl GoldenTonal {
    pub const fn new() -> Self {
        Self {
            background: Rgba::new(15, 13, 10, 255), // #0F0D0A (Deep Black)
            palette: [
                Rgb::new(107, 74, 18),   // Dark Gold: #6B4A12
                Rgb::new(184, 134, 11),  // Mid Gold: #B8860B
                Rgb::new(212, 175, 55),  // Main Gold: #D4AF37
                Rgb::new(243, 215, 122), // Light Gold: #F3D77A
            ],
        }
    }

    pub fn apply(&self, pixel: Rgba, config: &GoldenTonalConfig) -> Result<Rgba, DitherError> {
        config.validate()?;
        Ok(self.apply_validated(pixel, config))
    }

    fn apply_validated(&self, pixel: Rgba, config: &GoldenTonalConfig) -> Rgba {
        if pixel.a == 0 {
            return pixel;
        }

        let base_lum = (0.299 * pixel.r as f64 + 0.587 * pixel.g as f64 + 0.114 * pixel.b as f64) / 255.0;

        // 1. Shadow depth cutoff / threshold adjustment
        if base_lum < config.shadow_depth {
            return self.background;
        }

        // Remap remaining range [shadow_depth, 1.0] -> [0.0, 1.0]
        let mut lum = (base_lum - config.shadow_depth) / (1.0 - config.shadow_depth).max(1e-5);

        // 2. Tonal contrast (centered at 0.5)
        if (config.contrast - 1.0).abs() > 1e-5 {
            lum = ((lum - 0.5) * config.contrast + 0.5).clamp(0.0, 1.0);
        }

        // 3. Gamma response
        if (config.gamma - 1.0).abs() > 1e-5 {
            lum = lum.powf(1.0 / config.gamma);
        }

        // 4. Ink density & Metallic reflectivity response curve
        let mut effective_lum = (lum * config.ink_density).clamp(0.0, 1.0);

        // Metallic response shapes highlight roll-off (simulates specular reflectivity)
        if (config.metallic_response - 1.0).abs() > 1e-5 && effective_lum > 0.5 {
            let norm_hi = (effective_lum - 0.5) * 2.0;
            let metallic_hi = norm_hi.powf(1.0 / config.metallic_response.max(0.1));
            effective_lum = 0.5 + 0.5 * metallic_hi;
        }

        let result = match config.mode {
            GoldenTonalMode::Discrete => {
                const THRESHOLDS: [f64; 4] = [0.15, 0.40, 0.68, 0.88];
                let colors = [
                    Rgb::new(self.background.r, self.background.g, self.background.b),
                    self.palette[0],
                    self.palette[1],
                    self.palette[2],
                    self.palette[3],
                ];
                let mut color_index = THRESHOLDS
                    .iter()
                    .take_while(|&&threshold| effective_lum >= threshold)
                    .count();

                if config.transition_width > 0.0 {
                    if let Some((index, threshold)) = THRESHOLDS.iter().enumerate().find(|(_, threshold)| {
                        (effective_lum - **threshold).abs() < config.transition_width * 0.5
                    }) {
                        let amount = (effective_lum - (threshold - config.transition_width * 0.5))
                            / config.transition_width;
                        let smooth_amount = amount * amount * (3.0 - 2.0 * amount);
                        return Rgba::new(
                            interpolate_channel(colors[index].r, colors[index + 1].r, smooth_amount),
                            interpolate_channel(colors[index].g, colors[index + 1].g, smooth_amount),
                            interpolate_channel(colors[index].b, colors[index + 1].b, smooth_amount),
                            pixel.a,
                        );
                    }
                    color_index = THRESHOLDS
                        .iter()
                        .take_while(|&&threshold| effective_lum >= threshold + config.transition_width * 0.5)
                        .count();
                }
                Rgba::new(colors[color_index].r, colors[color_index].g, colors[color_index].b, pixel.a)
            }
            GoldenTonalMode::Continuous => {
                // Interpolate continuously across Gold color stops
                let (c1, c2, t) = if effective_lum < 0.25 {
                    let bg_rgb = Rgb::new(self.background.r, self.background.g, self.background.b);
                    (bg_rgb, self.palette[0], effective_lum / 0.25)
                } else if effective_lum < 0.50 {
                    (self.palette[0], self.palette[1], (effective_lum - 0.25) / 0.25)
                } else if effective_lum < 0.75 {
                    (self.palette[1], self.palette[2], (effective_lum - 0.50) / 0.25)
                } else {
                    let light_gold_boost = Rgb::new(
                        (self.palette[3].r as f64 * config.highlight_intensity).round().clamp(0.0, 255.0) as u8,
                        (self.palette[3].g as f64 * config.highlight_intensity).round().clamp(0.0, 255.0) as u8,
                        (self.palette[3].b as f64 * config.highlight_intensity).round().clamp(0.0, 255.0) as u8,
                    );
                    (self.palette[2], light_gold_boost, (effective_lum - 0.75) / 0.25)
                };

                let t_clamped = t.clamp(0.0, 1.0);
                let r = (c1.r as f64 * (1.0 - t_clamped) + c2.r as f64 * t_clamped).round() as u8;
                let g = (c1.g as f64 * (1.0 - t_clamped) + c2.g as f64 * t_clamped).round() as u8;
                let b = (c1.b as f64 * (1.0 - t_clamped) + c2.b as f64 * t_clamped).round() as u8;

                Rgba::new(r, g, b, pixel.a)
            }
        };
        result
    }
}

pub fn apply_golden_tonal(
    input: &ImageBuffer,
    config: &GoldenTonalConfig,
    alpha_mode: AlphaMode,
) -> Result<ImageBuffer, DitherError> {
    input.validate()?;
    config.validate()?;

    let engine = GoldenTonal::new();
    let mut output = vec![0; input.data.len()];
    for (index, pixel) in input.data.chunks_exact(4).enumerate() {
        let alpha = pixel[3];
        let offset = index * 4;
        if let AlphaMode::Mask { threshold } = alpha_mode {
            if alpha < threshold {
                output[offset + 3] = alpha;
                continue;
            }
        }

        let result = engine.apply_validated(Rgba::new(pixel[0], pixel[1], pixel[2], alpha), config);
        output[offset] = result.r;
        output[offset + 1] = result.g;
        output[offset + 2] = result.b;
        output[offset + 3] = match alpha_mode {
            AlphaMode::Preserve | AlphaMode::Mask { .. } => alpha,
            AlphaMode::Opaque => 255,
        };
    }

    Ok(ImageBuffer {
        width: input.width,
        height: input.height,
        data: output,
    })
}

#[inline]
fn interpolate_channel(from: u8, to: u8, amount: f64) -> u8 {
    (from as f64 * (1.0 - amount) + to as f64 * amount).round() as u8
}
