# SPRINT 8: Baseline Audit

## 1. Technical Audit

### High Density Monochrome (`high_density.rs`)
- **Algorithm**: Circular screening with subpixel antialiasing.
- **Tonal Control**: 3x3 area averaging for luminance sampling, followed by contrast and gamma adjustments.
- **Geometry**: 
    - Frequency determines cell size (`s`).
    - Radius is modulated linearly: `target_r = min_r + cell_lum_norm * (max_r - min_r)`.
    - Uses Euclidean distance for coverage.
- **Colors**: Hardcoded background `#080808` and ink `#F5F5F5` / `#C8CDD2`.

### Golden Tonal (`golden_tonal.rs`)
- **Algorithm**: Discrete luminance thresholding (5 levels).
- **Tonal Control**: Simple contrast and gamma applied to pixel luminance.
- **Geometry**: No spatial dithering; it's a direct pixel-to-palette mapping.
- **Colors**: Fixed palette based on Gold tones over `#0F0D0A`.

### Retro Multicolor (`quantize.rs`)
- **Algorithm**: Median-Cut for palette generation; Redmean for perceptual distance mapping.
- **Dithering**: Integrated with `lib.rs` (FS, Atkinson, Bayer).
- **Colors**: Supports various standard retro palettes (CGA, GameBoy, etc.).

### Pipeline Architecture
- **Sequence**: Adjustments -> Resampling (Box Filter) -> Dithering/Screening -> Upscale (Nearest).
- **Parity**: Confirmed bit-for-bit identical for basic cases; needs expanded coverage.

## 2. Baseline Visual Diagnosis

| Style | Observed Baseline | Top 5 Problems |
| :--- | :--- | :--- |
| **HD Mono** | Stable microdots, but tonal transitions can feel "steppy" in deep shadows. | 1. Shadow detail loss. 2.-5. (TBD after image generation) |
| **Golden** | Accurate colors, but "posterized" appearance due to discrete thresholds. | 1. Lack of continuous tonal transitions. 2. "Flat" metallic feel. 3.-5. (TBD) |
| **Retro** | Good color balance, but high-contrast edges can exhibit aliasing. | 1. Edge noise. 2. Palette redundancy in some images. 3.-5. (TBD) |

## 3. Baseline Image Set
The following categories will be used for the baseline:
- Portrait
- Landscape
- Architecture
- High Contrast
- Deep Shadows
- Saturated Colors
- Smooth Gradients
- Fine Detail
