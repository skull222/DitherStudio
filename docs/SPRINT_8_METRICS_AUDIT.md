# SPRINT 8: Metrics Methodology Audit

## Methodology Analysis

### 1. SSIM (Structural Similarity Index)
- **Formula**: Implementation follows Wang et al. (2004) modeling luminance (l), contrast (c), and structure (s).
- **Parameters**: `K1=0.01`, `K2=0.03`, `win_size=11`.
- **Direction**: Values closer to 1.0 indicate higher structural preservation.
- **Reference**: Used exclusively for internal DitherStudio regression testing against synthetic references.

### 2. Local Gradient Density Ratio (Former "Edge Retention")
- **Definition**: A ratio calculated by `Sobel(Output) / Sobel(Input)` within high-frequency regions.
- **Interpretation**: A value > 1.0 (like 32.16x) indicates the engine is significantly amplifying local contrast via point-based screening. It measures "screening sharpness" rather than "image fidelity".

### 3. Background Separation
- **Formula**: `Sum(Pixels in Mask where Output != BG) / Total Pixels in Mask`.
- **Target**: 100% (Absolute separation) for Golden Tonal and High Density Mono modes.

### 4. Palette Coverage
- **Formula**: `CountUnique(Output Colors mapped to Palette) / Target Palette Size`.
- **Context**: Used to verify `Median-Cut` effectiveness in Retro Multicolor modes.

## Disclaimer
SSIM scores in DitherStudio reports are metrics of **reproducibility** and **internal consistency**. They do not represent objective similarity to DitherTone Pro unless explicitly stated as an "External Reference Comparison".
