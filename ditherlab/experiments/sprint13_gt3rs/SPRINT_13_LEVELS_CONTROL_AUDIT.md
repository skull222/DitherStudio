# Sprint 13 — Levels Control Audit

## Result

The generic `levels` field has no rendering effect in Golden Tonal. The UI now
hides its generic quantization section for Golden Tonal, while retaining it for
grayscale algorithms that use quantization. It remains in shared request types
for compatibility with the other engines.

## Engine behavior

| Engine/path | What `levels` controls | Verified behavior |
|---|---|---|
| High Density Monochrome | No specialized-renderer behavior; its `HighDensityMonoConfig` drives the dot renderer | Identical output at 2 and 64 |
| Golden Tonal | No tonal quantization, color count, or number of tonal regions | Identical output at 2, 4, 8, 16, 32, and 64 in Continuous and Discrete |
| Retro / fixed indexed palette | Palette selection and nearest-palette mapping control output colors; generic levels do not | Indexed Bayer output is identical at levels 2 and 8 for a fixed four-color palette |
| Generic tonal Bayer | Grayscale quantization levels | Levels 2 and 8 produce different output |

These are deterministic tests against the native Rust public API and the
TypeScript engine; test files are
[`levels_control_tests.rs`](../../rust-engine/tests/levels_control_tests.rs),
[`golden_tonal_tests.rs`](../../rust-engine/tests/golden_tonal_tests.rs), and
[`engine.test.ts`](../../../dither-desktop/src/tests/engine.test.ts).

## UI and metadata changes

- [`Sidebar.tsx`](../../../dither-desktop/src/components/Sidebar.tsx) hides
  generic levels for Golden Tonal. High Density Monochrome has no generic level
  selector in the desktop algorithm list; it is configured through its
  specialized renderer settings. The Sidebar also hides the selector for an
  indexed configuration only when an effective palette exists; generic
  grayscale quantization remains visible.
- [`HistoryDrawer.tsx`](../../../dither-desktop/src/components/HistoryDrawer.tsx)
  no longer suggests an active level count for Golden Tonal or indexed output.
- [`PresetDrawer.tsx`](../../../dither-desktop/src/components/PresetDrawer.tsx)
  omits the same inactive level metadata for built-in presets.
- Shared API fields and engine behavior outside this presentation change remain
  in place.

The Golden Tonal `levels` value is still validated by shared Rust request
construction even though the specialized algorithm does not consume it.
Consequently, an invalid value below 2 can still be rejected. Normal UI values
remain valid, and the control is no longer presented as affecting Golden Tonal.

## Evidence

The previous calibration tested levels 2, 4, 8, 16, 32, and 64 on the verified
GT3 RS photograph in both modes; all were pixel-identical within each mode.
Sprint 13 independently reran the control checks in automated tests. The
deterministic photographic renders in this directory also retain generic
`levels: 2` in their request manifest only for API compatibility; it is not a
Golden Tonal preset setting.
