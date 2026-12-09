# SPRINT 7: Deep Pipeline Investigation

## 1. Halftone Engine (`rust-engine/src/halftone.rs`)

The Halftone engine calculates dot/line/cluster coverage based on normalized cell coordinates and a target dot radius/width modulated by local luminance.

### Formulas
- **Coordinate Transformation**: 
    - `u = x * cos(angle) + y * sin(angle)`
    - `v = -x * sin(angle) + y * cos(angle)`
- **Cell Center (u_c, v_c)**: `((u/s).floor() + 0.5) * s`
- **Luminance Sampling**: Uses centered coordinates `(u_c, v_c)` mapped back to image space `(xc, yc)` via inverse rotation.
- **Modulation**: `target_r = (min_r + (1.0 - lum_norm) * (max_r - min_r)) * intensity`
- **Coverage (Dot)**: Based on signed distance `target_r - dist`.
- **Clustered Dot (Cosine Spot)**: `T(u, v) = 0.5 * (1.0 + 0.5 * (cos(2π u_norm) + cos(2π v_norm)))`

**Why circles and rombos appear together**:
The current implementation uses `HalftoneDotShape` (Circle/Ellipse). If the `aspect_ratio` is not 1.0, the "circles" become ellipses. "Rombos" appear when high-density or high-contrast settings interact with the grid alignment (`cell_i`, `cell_j`) or due to antialiasing differences at specific angles.

## 2. Pipeline Tonal (`color.rs`)

Luminance uses BT.601 by default (`0.299R + 0.587G + 0.114B`). Gamma is applied via a LUT in `Adjustments::build_lut` on top of brightness and contrast.

- **Order**: Invert -> Brightness -> Contrast -> Gamma (via LUT).
- **Gamma space**: Applied on 8-bit values in non-linear sRGB-like space (not strictly linearized sRGB).

## 3. Resampling

Uses a Box Filter (average) via `downsample_box`. 
- **Effect**: It is a simple average (decimation) which can cause aliasing at high frequencies if the input image is not pre-blurred. This explains loss of fine details.

## 4. Quantization Engine (`quantize.rs`)

Quantization is performed **during** the dithering process (`QuantizeMode::Palette` or `Grayscale`).
- **Issue**: For Dot Halftones, the luminance is sampled at the center of the cell, then mapped to a palette color *based* on the coverage result (binary or grayscale). This is *not* a per-pixel color quantization, which explains why halftone results often feel "binarized".

## 5. Composition (`AlphaMode`)

- `AlphaMode` handles transparency at the source pixel level.
- **Separation**: Currently, ink and background are defined by the `QuantizeMode` (the extremes of the palette). There is no explicit "background mask" or "ink color override" outside of the palette definition.

## 6. Parity

- **TypeScript vs Rust**: TypeScript `stub` functions are simpler reference implementations (do not support `pattern_scale`, `halftone_config` fully, or advanced adjustments). They are likely causing the discrepancy.

## 7. Diagnostics

- **High Density Mono**: Frequencies and radii are coupled with the cell size. The "rombos" come from the Cosine-based thresholding overlapping at high densities/frequencies.
- **Golden Tonal**: Currently treated as a grayscale quantizer mapped to an arbitrary palette. Lacks specialized background composition (i.e., forced background vs tint).
- **Retro Multicolor**: Palette selection is limited by the distance calculation (`distance_squared`) against arbitrary palette extremes rather than an intelligent clustering (Median Cut/K-means).

## 8. Proposed Corrections

1. **Geometry**: Separate `radius` from `frequency` and implement true Euclidean disk screening.
2. **Golden Tonal**: Implement a dedicated `GoldenTonal` pass that forces background color `0F0D0A` and allows tinting based on luminance-based density maps, independent of the general dithering quantization.
3. **Retro**: Implement a smarter Palette quantizer (k-means or median-cut) to replace simple Euclidean distance.
