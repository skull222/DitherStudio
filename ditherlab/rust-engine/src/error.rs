use thiserror::Error;

/// Error types returned by the DitherLab engine.
#[derive(Error, Debug, Clone, PartialEq, Eq)]
pub enum DitherError {
    #[error("Image dimensions must be non-zero (received width={width}, height={height})")]
    InvalidDimensions { width: u32, height: u32 },

    #[error("Buffer length {actual_len} does not match expected length {expected_len} for {width}x{height} RGBA")]
    BufferLengthMismatch {
        width: u32,
        height: u32,
        expected_len: usize,
        actual_len: usize,
    },

    #[error("Quantization levels must be >= 2 (received {levels})")]
    InvalidLevels { levels: u8 },

    #[error("Palette cannot be empty for indexed palette quantization")]
    EmptyPalette,

    #[error("Image dimension overflow (width={width}, height={height})")]
    DimensionOverflow { width: u32, height: u32 },

    #[error("Unsupported Bayer matrix size: {size} (must be 2, 4, 8, or 16)")]
    InvalidBayerSize { size: usize },

    #[error("Invalid Golden Tonal configuration: {reason}")]
    InvalidGoldenTonalConfig { reason: &'static str },

    #[error("Invalid halftone configuration: {reason}")]
    InvalidHalftoneConfig { reason: &'static str },
}
