# Sprint 11 — High-Density Monochrome

## Status

**Photo validation blocked; no engine change made.** The eight photographic corpus files named in Sprint 10 are absent. The available render artifacts are synthetic, 256 × 256 Visual Lab outputs from the TypeScript desktop engine, not renders from the dedicated Rust `HighDensityMono` engine. There is therefore no verified photographic before/after pair on which to base a rendering change.

## Phase 0 evidence

The Sprint 10 baseline audit identifies `ditherlab/rust-engine/src/high_density.rs` as the dedicated engine. That implementation:

- assigns pixels to rotated screen cells and samples each cell from a 3 × 3 neighborhood around its center;
- supports Uniform and Gaussian weights;
- maps sampled luminance linearly to a dot radius after contrast and gamma;
- computes coverage with a clamped linear signed-distance ramp.

The Sprint 10 refinement report describes a “smoother radial envelope,” but the current source uses a linear coverage ramp. The test suite verifies ink/background colors and the presence of intermediate values; it does not assert spatial regularity, midtone artifact frequency, or photographic detail retention.

The existing Visual Lab winner is a different pipeline: TypeScript `halftone-dot`, 256 × 256 `horizontal-gradient.png`, frequency 8, mono output. It does not validate the dedicated Rust engine or the Sprint 10 requested resolutions.

## Available deterministic evidence

Input (synthetic):

![Existing horizontal gradient input](../ditherlab/corpus/reference/horizontal-gradient.png)

Existing Visual Lab render (not a Sprint 11 “after” image):

![Existing high-density experiment output](../tools/visual_lab/results/high-density-mono/freq-1.png)

Existing amplified difference image:

![Existing high-density difference image](../tools/visual_lab/results/high-density-mono/freq-1_diff_x5.png)

Exact saved render configuration for `freq-1.png`:

```json
{
  "engine": "DitherStudio desktop TypeScript",
  "input": "ditherlab/corpus/reference/horizontal-gradient.png",
  "dimensions": [256, 256],
  "algorithm": "halftone-dot",
  "levels": 2,
  "colorMode": "mono",
  "luminanceModel": "bt601",
  "adjustments": {
    "contrast": 15,
    "gamma": 1.05,
    "inputDpi": 150,
    "sharpenStrength": 40,
    "sharpenRadius": 1
  },
  "halftoneConfig": {
    "type": "dot",
    "frequency": 8,
    "angle": 45,
    "intensity": 1,
    "dotShape": "circle",
    "minRadius": 0,
    "maxRadius": 0.7071,
    "phase": 0
  }
}
```

The recorded winner metrics (SSIM 0.6496, edge preservation 32.158, ink density 45.12%, spatial entropy 2.9077) are from the existing 256 × 256 synthetic experiment. They are not photographic evidence and do not establish an improvement.

## Conclusion

Boxy midtone artifacts in the dedicated Rust engine were **not reproduced** with the available evidence. Cell-wise luminance sampling is a candidate mechanism to investigate, not a confirmed root cause. No algorithm or configuration was changed, and no before/after claim is made. A photographic corpus and reproducible renders from the actual Rust/Native/WASM engine are required to complete the requested comparison.
