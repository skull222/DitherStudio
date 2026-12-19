# Sprint 13 — GT3 RS Visual Validation

## Input and rendering evidence

The unmodified source is `ditherlab/assets/reference/porshe.jpg` (JPEG,
640 × 1137, SHA-256
`81DC25D8B2849C066373524A7791EF2D077BB9D6AF12DD0FE0CCD16329025969`).
The original aspect ratio was preserved. The images were generated with the
native Rust Golden Tonal renderer through its public `dither()` entry point.

The runner regenerated five requested configurations. Each output is
640 × 1137 and matches its corresponding prior GT3 RS calibration PNG
byte-for-byte. That verifies reproduction, not a new improvement over the
baseline. Exact settings, hashes, native durations, and output measurements are
in [`reproduction.json`](./reproduction.json); each output also has an adjacent
`.config.json` file.

![Original and five Golden Tonal comparisons](./contact-sheet.png)

The six panels use the same source, same aspect ratio, and same display
dimensions. [`region-contact-sheet.png`](./region-contact-sheet.png) compares
the original and all five outputs across the eight named crops. Individual
full-resolution images and region crops are saved in this directory.

## Region inspection

| Region | Visual assessment |
|---|---|
| White body panels | Continuous baseline preserves more intermediate gold tones. Gamma 0.80 makes dark markings stand out while retaining blended panel shading. Discrete is more graphic. Ink density 0.85 darkens the panel and surrounding image substantially. |
| Hood area | The visible hood is a light body panel with dark markings; there is no distinct black carbon-fiber texture in the source to validate. |
| Headlights | Headlight ovals and inner dark details remain identifiable in all five outputs. Discrete modes emphasize their outlines; Continuous retains more intermediate shading. |
| Front grille | Dark intake openings remain separated from the body. Contrast 1.20 emphasizes dark boundaries; bronze ink density gives darker surrounding tones. |
| Windshield | The dark windshield remains distinguishable. Gamma 0.80 increases dark detail; Discrete produces a more graphic dark mass. |
| Background typography | The visible word is `PORSCHE`, not `GT3 RS`. All modes retain the large lettering, with the Discrete outputs giving harder boundaries. |
| Floor/reflections | The source shows a light floor and contact shadow, not a strong mirror reflection. The requested reflection-preservation criterion is unavailable. |
| Door decals / GT3 RS lettering | Racing decals and numbers are visible, but a separate legible `GT3 RS` label is not present at this source resolution. |

These are direct side-by-side observations of the supplied photograph and its
generated outputs. They are source-specific and are not generalized to other
photographs.

## Measured output comparison

| Output | Unique RGB colors | Mean luminance | P05 | P50 | P95 | Exact deep-background pixels |
|---|---:|---:|---:|---:|---:|---:|
| Continuous baseline | 533 | 187.648 | 45 | 212 | 212 | 22,385 |
| Photographic Detail (Continuous gamma 0.80) | 535 | 184.817 | 32 | 212 | 212 | 22,895 |
| Discrete baseline | 474 | 184.725 | 13 | 213 | 213 | 37,318 |
| Metallic Bronze (Discrete ink density 0.85) | 346 | 153.852 | 13 | 172 | 172 | 39,298 |
| Graphic Contrast (Discrete contrast 1.20) | 451 | 187.223 | 13 | 213 | 213 | 42,383 |

Luminance is rounded BT.601 8-bit RGB output luminance; P05/P50/P95 are
percentiles. Counts and averages describe the output and are not independent
quality scores.

## Candidate trade-offs

- **Photographic detail:** Continuous gamma 0.80 increases dark-detail
  separation while preserving smooth interpolation; its darker P05 indicates
  shadow trade-off.
- **Metallic bronze:** Discrete ink density 0.85 is the darkest and most
  bronze-forward of these candidates. It substantially reduces light-panel
  separation.
- **Strong graphic contrast:** Discrete contrast 1.20 emphasizes boundaries
  and has the highest exact deep-background count; it has the greatest risk of
  crushed shadows.
- **Overall balance:** Continuous baseline is the conservative default-like
  choice. It retains the continuous mapping without pushing any numeric
  controls away from their documented baseline.

No candidate has been installed as a preset or production default. Human review
is requested before any change in production behavior.
