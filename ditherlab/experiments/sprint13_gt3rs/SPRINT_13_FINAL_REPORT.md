# DitherStudio Sprint 13 — Final Report

## Summary

The generic `levels` control was shown for Golden Tonal even though its
specialized renderer does not use generic quantization. It is now hidden for
Golden Tonal; indexed palette configurations hide it when an effective palette
is present. No rendering algorithm, production default, or permanent preset was
changed.

The parameter audit also found that Highlight Intensity is ignored by Discrete
mode. That inactive control is now hidden while Discrete is selected. Transition
Width remains visible only for Discrete, where it is used.

## Root cause and changes

1. **Golden Tonal levels mismatch:** The shared Rust API builds/validates a
   generic quantizer, then dispatches Golden Tonal directly to
   `apply_golden_tonal`, which uses `GoldenTonalConfig` and never consumes
   `levels`. The TypeScript Golden Tonal branch likewise bypasses generic
   quantization. Levels 2–64 therefore produce identical Golden Tonal pixels.
2. **Control presentation:** The Sidebar incorrectly exposed the generic levels
   selector for Golden Tonal. It now hides that control, retains levels for
   grayscale Bayer quantization, and hides inactive levels metadata in history
   and built-in preset views. Fixed-palette indexed rendering is also tested as
   palette-driven rather than levels-driven.
3. **Mode-specific control:** The renderer uses Highlight Intensity only for
   Continuous, and Transition Width only for Discrete. The Sidebar now hides
   Highlight Intensity in Discrete mode; existing Discrete-only Transition
   Width presentation is preserved.

High Density Monochrome was confirmed to ignore generic levels as well; the
desktop algorithm selector does not expose a High Density algorithm or generic
levels UI for it. No High Density or Retro rendering implementation was
modified.

## Parameter propagation

All Golden Tonal fields are mapped by the TypeScript native bridge into
snake_case Tauri request properties, deserialized into Rust
`GoldenTonalConfig`, and consumed by the specialized engine where active.
Defaults match across TypeScript and Rust. Numeric values outside renderer
validation ranges are rejected. The generic `levels` field remains in shared
APIs for compatibility and is still validated even where a specialized engine
does not consume it.

Controlled tests verify:

- Every active numeric Golden Tonal control changes deterministic public Rust
  API output when independently varied.
- Both Continuous and Discrete configurations reach `process_tauri_dither` and
  match public `dither()` output.
- Rust Tauri configuration JSON round-trips all settings.
- A TypeScript native-bridge test verifies both modes and all snake_case
  request fields.
- Mode-inactive Highlight Intensity and Transition Width produce no output
  change in the opposite mode.

## Photo reproduction and visual evidence

The verified, unchanged input was
`ditherlab/assets/reference/porshe.jpg` (JPEG, 640 × 1137,
SHA-256 `81DC25D8B2849C066373524A7791EF2D077BB9D6AF12DD0FE0CCD16329025969`).
The current optimized native renderer was rebuilt, then the five documented
configurations were regenerated at full source resolution. Every output matched
its prior calibration output byte-for-byte.

- [`contact-sheet.png`](./contact-sheet.png): Original, Continuous baseline,
  Photographic Detail, Discrete baseline, Metallic Bronze, and Graphic
  Contrast at identical display scale.
- [`region-contact-sheet.png`](./region-contact-sheet.png): Original and five
  outputs across the eight requested region crops.
- [`reproduction.json`](./reproduction.json): Source identity, output
  dimensions, pixel hashes, exact-match checks, measurements, ROI hashes, and
  native render durations.
- Each output has an adjacent exact `.config.json`; all full-resolution PNGs
  and region crops are included in this directory.

The visible source contains a white race car and large `PORSCHE` lettering. It
does not provide a clearly identifiable black carbon-fiber hood, legible
`GT3 RS` lettering, or strong floor reflection. Those named features remain
unverified. The outputs reproduce prior experiments; they do not establish a
new rendering-quality improvement. No production defaults were changed.

The image-specific recommendations remain:

- **Photographic detail:** Continuous gamma 0.80; darker shadows but improved
  separation of dark car details.
- **Metallic bronze:** Discrete ink density 0.85; richer/darker bronze, with
  reduced light-panel separation.
- **Strong graphic contrast:** Discrete contrast 1.20; stronger dark boundaries
  and increased shadow-crush risk.
- **Overall balance:** Continuous baseline; closest to the established default
  behavior.

See [`SPRINT_13_VISUAL_VALIDATION.md`](./SPRINT_13_VISUAL_VALIDATION.md) for
region observations and measurements, and
[`SPRINT_13_EXPERIMENTAL_PRESETS.md`](./SPRINT_13_EXPERIMENTAL_PRESETS.md) for
the exact experimental recipes. None are saved as built-in or permanent user
presets.

## Validation

| Validation | Result |
|---|---|
| Rust engine `cargo test` | Passed; 47 integration tests, including Golden Tonal, generic levels, High Density, and fixed indexed palette checks |
| TypeScript/Vitest | Passed; 107 tests across 14 files |
| Desktop frontend build | Passed (`tsc -b` and Vite production build) |
| Tauri crate `cargo test` | Passed; compiled successfully, but the Tauri crate itself contains 0 tests |
| TypeScript-to-Tauri mapping | Passed; mocked native bridge test covers both modes and all settings |
| Rust Tauri request handler | Passed via `process_tauri_dither` tests in the Rust engine integration suite |
| Native photographic reproduction | Passed; all five renders match previous PNG pixels byte-for-byte |
| Current release renderer build | Passed |
| Native/WASM parity | Not claimed; no executable WASM runtime was tested |
| Performance comparison | Not performed; single-image render durations are retained as observations, not benchmarks |

Saved logs are in [`validation/`](./validation): Rust tests, TypeScript tests,
desktop build, Tauri crate tests, and current native renderer build.
`cargo fmt --check` could not run because the installed stable Rust toolchain
does not include the `rustfmt` component.

## Remaining limitations and review boundary

- Photographic conclusions are limited to this single 640 × 1137 source.
- The live desktop webview was not manually driven; the desktop build, Sidebar
  rendering tests, TypeScript-to-Tauri request mapping, and native Rust Tauri
  handler were verified separately.
- No WASM implementation/runtime parity or performance benchmark is asserted.
- Human visual review is required before any future algorithm, default, or
  permanent preset change.

Sprint 13 implementation and evidence generation are complete. No further
production changes are made pending review.
