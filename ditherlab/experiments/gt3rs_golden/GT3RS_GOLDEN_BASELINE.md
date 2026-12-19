# GT3 RS Golden Tonal — Baseline

## Input verification

| Property | Verified value |
|---|---|
| Workspace source | `ditherlab/assets/reference/porshe.jpg` |
| Source filename | `porshe.jpg` (spelled this way on disk) |
| Format | JPEG, successfully decoded |
| Source dimensions | 640 × 1137 pixels |
| Aspect ratio | 640:1137 (about 0.563:1) |
| File size | 54,594 bytes |
| SHA-256 | `81DC25D8B2849C066373524A7791EF2D077BB9D6AF12DD0FE0CCD16329025969` |
| Source modified | No |
| Copy verification | `porshe_original.jpg` is byte-identical to source; SHA-256 matches |

The original JPEG is retained as [porshe_original.jpg](./porshe_original.jpg). [original.png](./original.png) is a lossless PNG decode for image comparisons, not a replacement source. The raw RGBA pixels used by the renderer are [porshe_original_rgba.raw](./porshe_original_rgba.raw).

## Baseline renderer and parameters

The baseline uses the Rust native Golden Tonal implementation through public `dither()` and the `Algorithm::GoldenTonal` dispatch. The original 640 × 1137 image is not resized. Parameters common to both baselines:

| Parameter | Value |
|---|---:|
| Quantization levels (`DitherParams.levels`) | 2 |
| Color mode | `tonal` |
| Alpha | `preserve` |
| Luminance model | BT.601 |
| Pattern scale | 1 |
| Preprocessing adjustments | None |
| Gamma | 1.00 |
| Contrast | 1.00 |
| Ink density | 1.00 |
| Shadow depth | 0.08 |
| Highlight intensity | 1.00 |
| Metallic response | 1.00 |
| Transition width | 0.04 |

Continuous is the current default mode. Discrete differs only by `mode: discrete`; its transition width remains 0.04.

| Output | Configuration | Dimensions |
|---|---|---:|
| [Continuous baseline](./continuous-baseline.png) | `continuous-baseline` | 640 × 1137 |
| [Discrete baseline](./discrete-baseline.png) | `discrete-baseline` | 640 × 1137 |

Both exact configurations and output names are in [configurations.json](./configurations.json). The baseline measured 533 distinct output RGB colors in Continuous and 474 in Discrete; output luminance statistics are also recorded there.

## Visual gallery

All panels use the same source, preserve the original aspect ratio, and are displayed at the same thumbnail size. Quantization-level panels are Continuous renders; the level field is retained in each request for the controlled comparison.

![GT3 RS baseline and requested level comparison](./contact-sheet.png)

The [full-resolution contact sheet](./contact-sheet.png) is for quick comparison; the individual full-resolution files remain available. Full-size parameter comparisons and region crops are indexed in [GT3RS_GOLDEN_EXPERIMENTS.md](./GT3RS_GOLDEN_EXPERIMENTS.md).

## Source-content limits

The verified image shows a white Porsche race car on a mostly white/light floor, with large gold `PORSCHE` background typography. The hood is a light body panel with dark markings; there is no distinct visible black carbon-fiber hood. The side has racing decals, but a separate `GT3 RS` marking is not legible at this resolution. The floor is predominantly light with a contact shadow, not a strong mirror reflection.

Consequently, the regions named carbon hood, GT3 RS lettering, and floor reflections are best-effort nearby crops, not proof those features exist in the source. These limits are noted in the ROI metadata and the experiment report.
