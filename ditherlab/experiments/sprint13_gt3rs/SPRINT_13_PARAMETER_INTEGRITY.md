# Sprint 13 — Golden Tonal Parameter Integrity

## Rendering path

The desktop Sidebar writes `DitherConfig.goldenTonalConfig`. The Tauri branch of
[`engine-bridge.ts`](../../../dither-desktop/src/engine/engine-bridge.ts)
serializes the numeric fields to snake_case and sends
`golden_tonal_config` in the `dither_image` request. The native
[`TauriDitherRequest`](../../rust-engine/src/tauri_bridge.rs) deserializes that
configuration and its Golden Tonal arm calls `apply_golden_tonal`. The core
[`dither()` entry point](../../rust-engine/src/lib.rs) likewise sends the
optional configuration to the specialized Golden Tonal renderer.

If the whole configuration is absent, TypeScript and Rust both resolve to
explicit matching defaults. The TypeScript renderer validates the mode and
numeric ranges; Rust validates numeric ranges and serde constrains the mode to
the two declared enum variants. Values outside either renderer's valid range
are errors, not silently clamped. UI slider ranges are narrower than API ranges
for several controls.

## Control-by-control mapping

| Control | UI property and range | Tauri request property | Rust field / default / API-valid range | Algorithm behavior and controlled result |
|---|---|---|---|---|
| Mode | `goldenTonalConfig.mode`; Continuous / Discrete buttons | `mode` | `mode`; `continuous`; enum `continuous` or `discrete` | Selects continuous interpolation or discrete threshold mapping; outputs differ. |
| Gamma | `gamma`; 0.1–4 | `gamma` | `gamma`; 1.0; 0.01–10 | Used in both modes after shadow remapping and contrast. Gamma 0.80 changed the deterministic grayscale output and the GT3 RS render. |
| Contrast | `contrast`; 0–3 | `contrast` | `contrast`; 1.0; 0–4 | Used in both modes before gamma. Contrast 1.20 changed output. |
| Ink density | `inkDensity`; 0–2 | `ink_density` | `ink_density`; 1.0; 0–4 | Used in both modes to scale effective luminance. 0.85 changed output. |
| Shadow depth | `shadowDepth`; 0–0.5 | `shadow_depth` | `shadow_depth`; 0.08; 0–0.99 | Sets the early background cutoff and remaps remaining luminance. 0.18 changed output. |
| Highlight intensity | `highlightIntensity`; 0–2 | `highlight_intensity` | `highlight_intensity`; 1.0; 0–4 | Only changes the upper Continuous color-stop. It has no effect in Discrete mode; the UI now hides it there. |
| Metallic response | `metallicResponse`; 0.1–4 | `metallic_response` | `metallic_response`; 1.0; 0.01–10 | Shapes effective luminance above 0.5 in both modes. 1.3 changed output. |
| Transition width | `transitionWidth`; shown only in Discrete, 0–0.2 | `transition_width` | `transition_width`; 0.04; 0–0.25 | Smoothstep blend around the four Discrete thresholds; ignored in Continuous. The UI already exposes it only in Discrete. |

The corresponding Sidebar control definitions are in
[`Sidebar.tsx`](../../../dither-desktop/src/components/Sidebar.tsx); the
TypeScript algorithm and its defaults/ranges are in
[`golden-tonal.ts`](../../../dither-desktop/src/engine/golden-tonal.ts); Rust
defaults, validation, and algorithm usage are in
[`golden_tonal.rs`](../../rust-engine/src/golden_tonal.rs).

## Controlled verification

- Rust tests change each active numeric control independently from defaults on
  a deterministic 256-pixel grayscale ramp; each active change alters output.
- Both Continuous and Discrete are passed through public `dither()` and
  `process_tauri_dither()` with non-default values; outputs must match.
- Tauri JSON deserialization round-trips all eight Golden Tonal settings.
- TypeScript verifies that highlight intensity is inactive in Discrete and
  transition width is inactive in Continuous; the Sidebar hides each
  mode-inactive control.
- Five full-resolution photographs were regenerated with the native public
  Rust API and matched the earlier documented images byte-for-byte.

No separate WASM binding/runtime was exercised; no WASM or Native/WASM parity
claim is made. Rust request parsing and `process_tauri_dither` are tested, but
the interactive desktop webview was not driven through a live visual UI test.
