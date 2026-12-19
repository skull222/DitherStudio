# Sprint 13 — Experimental Golden Tonal Presets

These are experiment recipes only. They are not added to built-in presets,
saved as permanent user presets, or used to change production defaults.

All settings other than the listed selection retain the documented baseline:
gamma 1.00, contrast 1.00, ink density 1.00, shadow depth 0.08, highlight
intensity 1.00, metallic response 1.00, transition width 0.04, generic
`levels` 2 (unused by Golden Tonal), tonal color mode, preserved alpha,
BT.601 luminance, pattern scale 1, and no preprocessing adjustments.

## A. PHOTOGRAPHIC DETAIL

- Mode: Continuous
- Gamma: 0.80
- Output: [`gamma-continuous-0-80.png`](./gamma-continuous-0-80.png)
- Exact request: [`gamma-continuous-0-80.config.json`](./gamma-continuous-0-80.config.json)

This keeps Continuous interpolation and darkens low/midtones. On this source
the measured P05 luminance is 32 versus 45 for the Continuous baseline, while
the median and P95 remain 212. Its pixel output exactly matches the prior
calibration render.

## B. METALLIC BRONZE

- Mode: Discrete
- Ink density: 0.85
- Output: [`ink-density-discrete-0-85.png`](./ink-density-discrete-0-85.png)
- Exact request: [`ink-density-discrete-0-85.config.json`](./ink-density-discrete-0-85.config.json)

This is substantially darker than the Discrete baseline: mean luminance 153.852
versus 184.725, with 346 versus 474 unique RGB colors. It has a deeper bronze
appearance at the cost of light-panel and shadow separation.

## C. GRAPHIC CONTRAST

- Mode: Discrete
- Contrast: 1.20
- Output: [`contrast-discrete-1-20.png`](./contrast-discrete-1-20.png)
- Exact request: [`contrast-discrete-1-20.config.json`](./contrast-discrete-1-20.config.json)

This strengthens graphic separation and increases exact deep-background pixels
from 37,318 to 42,383. That makes dark details assertive but increases the risk
of shadow loss.

## Reproducibility

[`reproduce_presets.ts`](./reproduce_presets.ts) reads the documented prior
configurations, checks the original JPEG SHA-256, invokes the native Rust
renderer through public `dither()`, and requires byte-for-byte agreement with
the corresponding calibration outputs. See
[`reproduction.json`](./reproduction.json) for exact pixel hashes, dimensions,
measurements, render durations, and region hashes.
