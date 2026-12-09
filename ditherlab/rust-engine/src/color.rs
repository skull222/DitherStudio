use serde::{Deserialize, Serialize};

/// 8-bit RGBA pixel representation.
#[repr(C)]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Rgba {
    pub r: u8,
    pub g: u8,
    pub b: u8,
    pub a: u8,
}

impl Rgba {
    #[inline(always)]
    pub const fn new(r: u8, g: u8, b: u8, a: u8) -> Self {
        Self { r, g, b, a }
    }

    #[inline(always)]
    pub const fn opaque(r: u8, g: u8, b: u8) -> Self {
        Self { r, g, b, a: 255 }
    }

    #[inline(always)]
    pub const fn black() -> Self {
        Self::opaque(0, 0, 0)
    }

    #[inline(always)]
    pub const fn white() -> Self {
        Self::opaque(255, 255, 255)
    }
}

/// 8-bit RGB color representation.
#[repr(C)]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Rgb {
    pub r: u8,
    pub g: u8,
    pub b: u8,
}

impl Rgb {
    #[inline(always)]
    pub const fn new(r: u8, g: u8, b: u8) -> Self {
        Self { r, g, b }
    }

    /// Squared Euclidean distance between two colors in RGB space.
    #[inline(always)]
    pub fn distance_squared(&self, other: &Rgb) -> u32 {
        let dr = (self.r as i32) - (other.r as i32);
        let dg = (self.g as i32) - (other.g as i32);
        let db = (self.b as i32) - (other.b as i32);
        (dr * dr + dg * dg + db * db) as u32
    }
}

/// Luminance conversion model.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "snake_case")]
pub enum LuminanceModel {
    /// ITU-R BT.601 (Y = 0.299*R + 0.587*G + 0.114*B) - Standard for DitherLab and legacy media.
    #[default]
    Bt601,
    /// ITU-R BT.709 (Y = 0.2126*R + 0.7152*G + 0.0722*B) - Standard for sRGB and HDTV.
    Bt709,
}

impl LuminanceModel {
    /// Compute scalar luminance in range [0.0, 255.0] from RGB components.
    #[inline(always)]
    pub fn calculate_f32(&self, r: f32, g: f32, b: f32) -> f32 {
        match self {
            LuminanceModel::Bt601 => 0.299 * r + 0.587 * g + 0.114 * b,
            LuminanceModel::Bt709 => 0.2126 * r + 0.7152 * g + 0.0722 * b,
        }
    }

    /// Compute scalar luminance in range [0.0, 255.0] from u8 RGB components.
    #[inline(always)]
    pub fn calculate_u8(&self, r: u8, g: u8, b: u8) -> f32 {
        self.calculate_f32(r as f32, g as f32, b as f32)
    }
}

/// Alpha preservation and masking strategy.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "snake_case")]
pub enum AlphaMode {
    /// Alpha passes directly from input to output pixel (A_out = A_in).
    #[default]
    Preserve,
    /// Pixels with alpha strictly below threshold are preserved as transparent and excluded from error propagation.
    Mask { threshold: u8 },
    /// Forces output alpha to 255 (fully opaque).
    Opaque,
}

/// Preprocessing tonal adjustments (Brightness, Contrast, Gamma, Invert).
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Adjustments {
    #[serde(default)]
    pub brightness: f32, // -100.0..=100.0
    #[serde(default)]
    pub contrast: f32,   // -100.0..=100.0
    #[serde(default = "default_gamma")]
    pub gamma: f32,      // 0.01..=10.0, default 1.0
    #[serde(default)]
    pub invert: bool,
}

fn default_gamma() -> f32 {
    1.0
}

impl Default for Adjustments {
    fn default() -> Self {
        Self {
            brightness: 0.0,
            contrast: 0.0,
            gamma: 1.0,
            invert: false,
        }
    }
}

impl Adjustments {
    pub fn is_identity(&self) -> bool {
        self.brightness == 0.0
            && self.contrast == 0.0
            && (self.gamma - 1.0).abs() < 1e-4
            && !self.invert
    }

    pub fn build_lut(&self) -> [u8; 256] {
        let mut lut = [0u8; 256];
        let c_factor = (259.0 * (self.contrast + 255.0)) / (255.0 * (259.0 - self.contrast));
        let inv_gamma = 1.0 / self.gamma.max(0.01);

        for i in 0..256 {
            let mut v = i as f32;

            if self.invert {
                v = 255.0 - v;
            }

            v += (self.brightness * 255.0) / 100.0;
            v = c_factor * (v - 128.0) + 128.0;
            v = v.clamp(0.0, 255.0);

            if (self.gamma - 1.0).abs() >= 1e-4 {
                v = 255.0 * (v / 255.0).powf(inv_gamma);
            }

            lut[i] = v.round().clamp(0.0, 255.0) as u8;
        }
        lut
    }
}
