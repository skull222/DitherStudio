# GT3 RS Golden Tonal — Controlled Experiments

## Method

All 56 configurations were rendered from the same verified 640 × 1137 JPEG through the Rust public `dither()` API with `Algorithm::GoldenTonal`. Color mode, alpha mode, luminance model, pattern scale, adjustments, and source pixels were held fixed. No production algorithm or default was modified.

The reproducible runner is [run_experiments.ts](./run_experiments.ts); it invokes the isolated Rust API renderer [golden_tonal_pipeline_render.rs](../../rust-engine/examples/golden_tonal_pipeline_render.rs). The exact per-render configuration, output filename, source hash, timing, pixel metrics, and ROI measurements are stored in [configurations.json](./configurations.json). PNGs are full-resolution unless the filename identifies a contact sheet or region crop.

## What “levels” actually controls

The generic `levels` field is **not tonal quantization for Golden Tonal**:

- The desktop Golden Tonal branch calls `processGoldenTonal(...)` directly and does not use `levels`.
- Rust `dither()` validates and constructs the generic quantization mode, but its `GoldenTonal` match arm calls `apply_golden_tonal(...)` without using that quantizer.
- The Tauri Golden Tonal arm likewise dispatches directly to the specialized engine.

The six values (2, 4, 8, 16, 32, 64) were sent through the public Rust API for both Continuous and Discrete. Byte-for-byte comparisons show that all six levels produce identical pixels within each mode. They do not control output color count, number of tonal regions, or tonal quantization in this engine. `levels=2` remains in the baseline configuration simply as the requested generic parameter value.

| Mode | Levels tested | Pixel differences across levels | Unique RGB colors at defaults |
|---|---|---:|---:|
| Continuous | 2, 4, 8, 16, 32, 64 | None; all byte-identical | 533 |
| Discrete | 2, 4, 8, 16, 32, 64 | None; all byte-identical | 474 |

The Continuous level gallery files are [2](./best-2-levels.png), [4](./best-4-levels.png), [8](./best-8-levels.png), [16](./best-16-levels.png), [32](./best-32-levels.png), and [64](./best-64-levels.png). They are intentionally identical because the implementation ignores the field. Matching Discrete quantization outputs are available as `quantization-discrete-{2,4,8,16,32,64}-levels.png`.

## Independent parameter sweeps

Each tested setting below was changed alone from the baseline while the other Golden Tonal settings stayed at their baseline values. Parameters other than transition width were tested in both modes. Transition width applies only to Discrete; changing it in Continuous has no effect. Every individual PNG path and exact setting appears in `configurations.json`.

| Parameter | Values tested |
|---|---|
| Gamma | 0.80, 1.00, 1.20 |
| Contrast | 0.80, 1.00, 1.20 |
| Ink density | 0.70, 0.85, 1.00 |
| Shadow depth | 0.05, 0.08, 0.12, 0.18 |
| Highlight intensity | 0.80, 1.00, 1.20 |
| Metallic response | 0.70, 1.00, 1.30 |
| Transition width (Discrete) | 0.00, 0.02, 0.04, 0.08 |

![Gamma comparisons](./parameter-gamma.png)
![Contrast comparisons](./parameter-contrast.png)
![Ink density comparisons](./parameter-ink-density.png)
![Shadow depth comparisons](./parameter-shadow-depth.png)
![Highlight intensity comparisons](./parameter-highlight-intensity.png)
![Metallic response comparisons](./parameter-metallic-response.png)
![Transition width comparisons](./parameter-transition-width.png)

## Measurements

Measurements are over rendered RGB pixels at native resolution. “Mean” and P05/P95 are 8-bit BT.601 output luminance; `deep` is the count of exact engine-background pixels `(15,13,10)` out of 727,680. A larger unique-color count is descriptive, not by itself a quality score.

| Variant | Unique colors | Mean | P05/P95 | Deep-background pixels |
|---|---:|---:|---:|---:|
| Continuous baseline | 533 | 187.648 | 45 / 212 | 22,385 |
| Discrete baseline | 474 | 184.725 | 13 / 213 | 37,318 |
| Continuous gamma 0.80 | 535 | 184.817 | 32 / 212 | 22,895 |
| Discrete ink density 0.85 | 346 | 153.852 | 13 / 172 | 39,298 |
| Discrete contrast 1.20 | 451 | 187.223 | 13 / 213 | 42,383 |
| Continuous highlight intensity 0.80 | 463 | 157.341 | 45 / 170 | 22,385 |
| Continuous highlight intensity 1.20 | 608 | 208.463 | 45 / 241 | 22,385 |

Highlight intensity 1.20 clips at least one RGB channel in 3,850 pixels; no baseline output pixels have a channel at 255. In Discrete mode, the highlight-intensity values are byte-identical: that parameter is only used by the Continuous palette mapping.

| Discrete transition width | Unique colors | Mean | P05/P95 | Deep-background pixels |
|---:|---:|---:|---:|---:|
| 0.00 | 5 | 184.711 | 13 / 213 | 38,870 |
| 0.02 | 420 | 184.710 | 13 / 213 | 38,154 |
| 0.04 | 474 | 184.725 | 13 / 213 | 37,318 |
| 0.08 | 508 | 185.010 | 17 / 213 | 35,631 |

At width 0, the Discrete output is exactly the five palette/background colors. Wider transitions create blended intermediate colors; they do not increase source detail. Full per-variant statistics and render times are available in [configurations.json](./configurations.json).

## Region inspection

The region sheet shows Original, Continuous baseline, Discrete baseline, and 8-level Continuous at matched scaling. Each crop is also saved separately under `regions/<region>/`.

![Region-by-region comparison](./region-review-contact-sheet.png)

| Region | Source rectangle (x,y,w,h) | Visual inspection |
|---|---|---|
| White body panels | 230,610,380,190 | Both modes retain the large white-panel forms and dark outlines after gold mapping. Continuous gives more intermediate tones; Discrete makes dirt/edge texture more graphic. |
| Hood area | 250,590,290,125 | White hood with dark markings is visible. No separate black carbon texture can be identified in the source. |
| Headlights | 265,610,325,105 | Headlight ovals and dark inner shapes remain visible in both modes; Discrete emphasizes their edges. |
| Front grille | 325,690,275,105 | Black intake openings remain dark and separated; Discrete gives harder surrounding edges. |
| Windshield | 195,555,270,105 | Dark windshield remains distinguishable. Discrete gives stronger dark masses; Continuous retains more intermediate reflection shades. |
| Background typography | 65,345,510,270 | The visible word is `PORSCHE`, not `GT3 RS`. Both outputs retain the letterforms; Discrete produces stronger graphic separation. |
| Floor/reflection area | 25,770,590,150 | Mostly light floor with a contact shadow; the input does not contain a strong reflection to preserve. |
| Door decals | 110,650,150,155 | Racing graphics/numbers are present, but a separate `GT3 RS` label is not clearly legible. |

ROI measurements for all four comparison variants are in `configurations.json`. Named features absent or unclear in the source are not treated as verified evaluation targets.

## Summary of visible trade-offs

- **Continuous:** smoother range of gold shades and more output colors. Gamma 0.80 makes the car’s dark details stronger while preserving the Continuous mapping, but deepens low midtones.
- **Discrete:** stronger graphic edges, richer dark-gold/near-black regions, and more assertive lettering and car outlines. It is less smooth and may flatten subtle tonal transitions.
- **Ink density:** 0.85 in Discrete is substantially darker than baseline (mean luminance 153.852 vs 184.725), giving a richer mustard/bronze look but sacrificing light-body separation.
- **Contrast:** Discrete 1.20 increases exact deep-background pixels from 37,318 to 42,383. It is a graphic option with increased shadow-crush risk.
- **Highlights:** 0.80 visibly dulls highlight separation; 1.20 is bright but clips some channels. Default 1.00 is the safer highlight setting on this source.
- **Transition width:** 0 gives the most limited 5-color appearance; 0.08 gives the broadest blend. The existing 0.04 is an intermediate choice, not a universal optimum.

No experiment output was used to alter production code or defaults.
