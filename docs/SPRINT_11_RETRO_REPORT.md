# Sprint 11 — Retro Multicolor

## Status

**High-frequency photographic defect not reproduced; Median-Cut retained.** No engine change was made because the photo corpus and comparable before/after renders are absent.

## Phase 0 evidence

The Rust `Palette::median_cut` implementation chooses the box with the largest unweighted RGB channel span, splits on that channel at the median, and returns each box's integer-average RGB color. Redmean distance is used separately by `find_nearest_palette_color`; it is not used to select Median-Cut split axes or representatives.

The existing `median_cut_tests.rs` checks only that requests for 3, 4, 8, and 16 colors return that many entries. It does not render a high-frequency image or measure edge retention, color transitions, or detail. The current Visual Lab output named `cga-floyd-steinberg.png` uses a fixed CGA palette in the desktop TypeScript engine; it does not exercise Rust Median-Cut.

The available 256 × 256 corpus includes synthetic checkerboards, rings, bars, and gradients. It does not include leaves, hair, fabric, architecture, or other photographic high-frequency detail from the requested corpus.

## Available deterministic evidence

Synthetic color-bar source:

![Synthetic color bars](../ditherlab/corpus/reference/color-bars.png)

Existing generated Floyd–Steinberg output (synthetic, not Median-Cut):

![Existing color bars Floyd–Steinberg output](../ditherlab/corpus/generated/color-bars_floyd-steinberg.png)

Existing Visual Lab retro output (synthetic horizontal-gradient input; fixed CGA palette):

![Existing CGA Floyd–Steinberg experiment](../tools/visual_lab/results/retro-multicolor/cga-floyd-steinberg.png)

Saved Visual Lab configuration for the latter:

```json
{
  "engine": "DitherStudio desktop TypeScript",
  "input": "ditherlab/corpus/reference/horizontal-gradient.png",
  "dimensions": [256, 256],
  "algorithm": "floyd-steinberg",
  "levels": 4,
  "colorMode": "indexed",
  "paletteId": "cga-mode1",
  "luminanceModel": "bt601",
  "adjustments": {
    "contrast": 15,
    "gamma": 1,
    "inputDpi": 150,
    "sharpenStrength": 0,
    "noise": 0,
    "denoise": 0,
    "blur": 0
  }
}
```

## Comparison decision

No evidence justifies replacing Median-Cut. A meaningful comparison must run Median-Cut-generated palettes and fixed palettes with Floyd–Steinberg, Atkinson, and ordered dithering on identical high-frequency photographic inputs, measuring both edge/detail retention and palette/color stability. Those runs were not possible with the current files. No output is presented as an “after” image and no improvement is claimed.
