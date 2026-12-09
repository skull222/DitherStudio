# SPRINT 10: BASELINE AUDIT

## 1. Current Architecture
DitherLab consists of a high-performance Rust core (WASM/Native) and a TypeScript-based test harness (`Visual Lab`).
- **Core Engine:** Located in `ditherlab/rust-engine/src/`.
- **High-Density Monochrome:** `high_density.rs` (Optimized screening, micro-dot radius, Gaussian/Uniform weighting).
- **Golden Tonal:** `golden_tonal.rs` (Continuous/Discrete interpolation, metallic response curves).
- **Retro Multicolor:** `quantize.rs` (Median-Cut, Redmean distance), `error_diffusion.rs` (Floyd-Steinberg, Atkinson).
- **Pipeline:** `lib.rs` provides `dither()` entry point with `DitherParams` config.

## 2. Engine Implementation Locations
- `ditherlab/rust-engine/src/high_density.rs`
- `ditherlab/rust-engine/src/golden_tonal.rs`
- `ditherlab/rust-engine/src/error_diffusion.rs`
- `ditherlab/rust-engine/src/quantize.rs`

## 3. Existing Rendering Algorithms
- **Error Diffusion:** Floyd-Steinberg, Atkinson.
- **Ordered Dithering:** Bayer 2x2, 4x4, 8x8, 16x16.
- **Halftone:** Dot, Line, Clustered Dot.
- **Specialized:** High Density Mono, Golden Tonal.

## 4. Existing Parameters and Defaults
See `ditherlab/rust-engine/src/lib.rs` (`DitherParams`) and engine-specific config structs in `high_density.rs`, `golden_tonal.rs`, and `quantize.rs`.

## 5. Current Performance
Reference `ditherlab/tools/visual_lab/results/benchmark_results.json` for latest throughput figures.

## 6. Known Visual Weaknesses
- HD Monochrome: Occasional "boxy" artifacting in midtones.
- Golden Tonal: Potential for banding in smooth gradients in Discrete mode.
- Retro Multicolor: Median-Cut quantization may occasionally struggle with very high-frequency details.

## 7. Reproducible Baseline Configurations
`ditherlab/tools/visual_lab/configs/` contains JSON configs for all engines.
