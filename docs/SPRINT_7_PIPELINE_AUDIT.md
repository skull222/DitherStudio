# SPRINT 7: Pipeline Audit

## A. Pipeline Overview

The pipeline processes images through a series of stages designed for high-fidelity dithering and halftone screening.

### 1. Input
- Images are accepted as `ImageBuffer` objects, containing raw `Uint8Array` pixel data in RGBA format (4 channels per pixel).

### 2. Conversions (RGB/RGBA)
- Color processing is handled in `rust-engine/src/color.rs`.
- Luminance is calculated using specified models (BT.601, BT.709) before quantization or dithering.

### 3. Adjustments
- `dither()` in `lib.rs` optionally calls `apply_adjustments()` for brightness, contrast, gamma, and inversion.

### 4. Preprocessing
- Downsampling via box filter (if `pattern_scale > 1`) is performed before dithering to control pattern size and frequency.

### 5. Dithering Engines
- **Error Diffusion** (`error_diffusion.rs`): Floyd-Steinberg, Atkinson.
- **Ordered Dithering** (`bayer.rs`): Bayer 2x2, 4x4, 8x8, 16x16.
- **Halftone Screening** (`halftone.rs`):
    - `apply_dot_halftone`: Circular/Elliptical dot screening.
    - `apply_line_halftone`: Line-based screening.
    - `apply_clustered_dot_halftone`: Cosine-based clustered screening.

### 6. Quantization
- Handled in `quantize.rs` via `QuantizeMode`:
    - `Grayscale`: Quantization to N-levels.
    - `Palette`: Mapping to a fixed set of RGB colors.

### 7. Composición
- `AlphaMode` handles transparency: `Preserve`, `Mask`, or `Opaque`.

### 8. Exportation
- Result is returned as an `ImageBuffer`, ready to be converted back to a displayable format by the frontend.

## Potential Areas for Optimization (Sprint 7)
- **High Density Monochrome**: Decouple frequency from radius modulation to avoid geometry artifacts.
- **Golden Tonal**: Introduce explicit background/foreground separation independent of general quantization.
- **Retro Multicolor**: Improve quantization to support richer palette mapping and spatial distribution.
- **Halftone**: Review dot radius modulation to improve tonal precision.
