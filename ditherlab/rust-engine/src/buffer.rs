use crate::error::DitherError;
use serde::{Deserialize, Serialize};

/// Maximum safe pixel count to prevent integer overflow and excessive memory allocation (~256 MP).
pub const MAX_PIXELS: usize = 16384 * 16384;

/// Raw RGBA 8-bit image buffer.
#[repr(C)]
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ImageBuffer {
    pub width: u32,
    pub height: u32,
    pub data: Vec<u8>,
}

impl ImageBuffer {
    /// Creates a new ImageBuffer from dimensions and raw RGBA data with validation.
    pub fn new(width: u32, height: u32, data: Vec<u8>) -> Result<Self, DitherError> {
        let buf = Self { width, height, data };
        buf.validate()?;
        Ok(buf)
    }

    /// Creates an empty (black, transparent) ImageBuffer of given dimensions.
    pub fn blank(width: u32, height: u32) -> Result<Self, DitherError> {
        let total = Self::calculate_expected_len(width, height)?;
        Ok(Self {
            width,
            height,
            data: vec![0u8; total],
        })
    }

    /// Calculate expected byte length (width * height * 4) with overflow checking.
    pub fn calculate_expected_len(width: u32, height: u32) -> Result<usize, DitherError> {
        if width == 0 || height == 0 {
            return Err(DitherError::InvalidDimensions { width, height });
        }

        let pixel_count = (width as usize)
            .checked_mul(height as usize)
            .ok_or(DitherError::DimensionOverflow { width, height })?;

        if pixel_count > MAX_PIXELS {
            return Err(DitherError::DimensionOverflow { width, height });
        }

        let total_bytes = pixel_count
            .checked_mul(4)
            .ok_or(DitherError::DimensionOverflow { width, height })?;

        Ok(total_bytes)
    }

    /// Validates dimensions, memory constraints, and data buffer size.
    pub fn validate(&self) -> Result<(), DitherError> {
        let expected = Self::calculate_expected_len(self.width, self.height)?;
        if self.data.len() != expected {
            return Err(DitherError::BufferLengthMismatch {
                width: self.width,
                height: self.height,
                expected_len: expected,
                actual_len: self.data.len(),
            });
        }
        Ok(())
    }

    /// Total pixel count.
    #[inline(always)]
    pub fn pixel_count(&self) -> usize {
        (self.width as usize) * (self.height as usize)
    }

    /// Retrieve RGBA values at (x, y). Panics if out of bounds in debug, unchecked in release if inlined.
    #[inline(always)]
    pub fn get_pixel(&self, x: u32, y: u32) -> (u8, u8, u8, u8) {
        let idx = ((y * self.width + x) as usize) * 4;
        (
            self.data[idx],
            self.data[idx + 1],
            self.data[idx + 2],
            self.data[idx + 3],
        )
    }

    /// Applies tonal adjustments using an 8-bit lookup table.
    pub fn apply_adjustments(&self, adjustments: &crate::color::Adjustments) -> Result<Self, DitherError> {
        if adjustments.is_identity() {
            return Ok(self.clone());
        }
        let lut = adjustments.build_lut();
        let mut out_data = vec![0u8; self.data.len()];
        let len = self.data.len();
        for i in (0..len).step_by(4) {
            out_data[i] = lut[self.data[i] as usize];
            out_data[i + 1] = lut[self.data[i + 1] as usize];
            out_data[i + 2] = lut[self.data[i + 2] as usize];
            out_data[i + 3] = self.data[i + 3];
        }
        Self::new(self.width, self.height, out_data)
    }

    /// Box-averages the image into blocks of size `scale x scale`.
    pub fn downsample_box(&self, scale: u32) -> Result<Self, DitherError> {
        if scale <= 1 {
            return Ok(self.clone());
        }
        let sub_w = (self.width + scale - 1) / scale;
        let sub_h = (self.height + scale - 1) / scale;
        let mut out_data = vec![0u8; (sub_w as usize) * (sub_h as usize) * 4];

        for sy in 0..sub_h {
            let y0 = sy * scale;
            let y1 = (y0 + scale).min(self.height);
            for sx in 0..sub_w {
                let x0 = sx * scale;
                let x1 = (x0 + scale).min(self.width);

                let mut r_sum = 0u32;
                let mut g_sum = 0u32;
                let mut b_sum = 0u32;
                let mut a_sum = 0u32;
                let mut count = 0u32;

                for y in y0..y1 {
                    let row_start = (y * self.width) as usize;
                    for x in x0..x1 {
                        let idx = (row_start + (x as usize)) * 4;
                        r_sum += self.data[idx] as u32;
                        g_sum += self.data[idx + 1] as u32;
                        b_sum += self.data[idx + 2] as u32;
                        a_sum += self.data[idx + 3] as u32;
                        count += 1;
                    }
                }

                let sub_idx = ((sy * sub_w + sx) as usize) * 4;
                out_data[sub_idx] = ((r_sum + count / 2) / count) as u8;
                out_data[sub_idx + 1] = ((g_sum + count / 2) / count) as u8;
                out_data[sub_idx + 2] = ((b_sum + count / 2) / count) as u8;
                out_data[sub_idx + 3] = ((a_sum + count / 2) / count) as u8;
            }
        }

        Self::new(sub_w, sub_h, out_data)
    }

    /// Upscales a low-res buffer to target dimensions via nearest-neighbor replication.
    pub fn upscale_nearest(&self, target_w: u32, target_h: u32, scale: u32) -> Result<Self, DitherError> {
        if scale <= 1 && self.width == target_w && self.height == target_h {
            return Ok(self.clone());
        }
        let total_bytes = Self::calculate_expected_len(target_w, target_h)?;
        let mut out_data = vec![0u8; total_bytes];

        for y in 0..target_h {
            let sy = (y / scale).min(self.height.saturating_sub(1));
            let sub_row = (sy * self.width) as usize;
            let row_start = (y * target_w) as usize;
            for x in 0..target_w {
                let sx = (x / scale).min(self.width.saturating_sub(1));
                let sub_idx = (sub_row + (sx as usize)) * 4;
                let out_idx = (row_start + (x as usize)) * 4;

                out_data[out_idx] = self.data[sub_idx];
                out_data[out_idx + 1] = self.data[sub_idx + 1];
                out_data[out_idx + 2] = self.data[sub_idx + 2];
                out_data[out_idx + 3] = self.data[sub_idx + 3];
            }
        }

        Self::new(target_w, target_h, out_data)
    }
}
