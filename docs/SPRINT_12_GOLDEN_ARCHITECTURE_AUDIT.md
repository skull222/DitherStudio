# Sprint 12 — Golden Tonal Architecture Audit

## Result

The original API gap is fixed. Golden Tonal configuration now flows from the desktop controls through the Worker or Tauri request to the specialized Rust implementation. Both Continuous and Discrete are selectable. Missing configuration remains backward-compatible and resolves to explicit engine defaults.

## Audit findings

| Question | Finding |
|---|---|
| Was Golden Tonal exposed through the public Rust rendering API? | Before this sprint, `Algorithm::GoldenTonal` existed but `DitherParams` did not carry its configuration, so `dither()` always constructed the engine with its defaults. `DitherParams.golden_tonal_config: Option<GoldenTonalConfig>` is now public and the selected config is dispatched to the engine. |
| Were Continuous and Discrete selectable? | The Rust engine supported both modes, but the desktop algorithm list did not expose Golden Tonal as an algorithm. The desktop now offers Golden Tonal plus a Continuous/Discrete control. |
| Did every Golden Tonal setting reach the specialized engine? | Previously no. `TauriDitherRequest` omitted the config. It now includes an optional config, and the frontend explicitly maps `mode`, `gamma`, `contrast`, `inkDensity`, `shadowDepth`, `highlightIntensity`, `metallicResponse`, and `transitionWidth` to the Rust snake_case fields. |
| Could the desktop invoke the modes? | The desktop UI routes Golden Tonal through its Worker pipeline, and the native bridge accepts the same algorithm/config. Tests cover Worker output, public Rust dispatch, and the Tauri request handler. A production desktop build and full Tauri package check pass. A live Tauri window/native runtime invocation was not performed. |
| Did defaults silently override requests? | Before this sprint, defaults did override requests because the API had no config field. Now `None` intentionally uses `GoldenTonalConfig::default()`; supplied settings are validated and propagated. Invalid values return an error. |
| Is WASM supported? | No binding or WASM runtime was identified or exercised. No WASM support or parity is claimed. |

## Integration path

1. The desktop algorithm selector sets `algorithm: 'golden-tonal'` and initializes explicit defaults.
2. The mode and all seven numeric controls are stored in the typed `GoldenTonalConfig`.
3. The Worker receives that configuration directly; the Tauri bridge serializes each field using the Rust DTO's snake_case names.
4. `DitherParams` and `TauriDitherRequest` each carry `Option<GoldenTonalConfig>`.
5. The public `dither()` path and `process_tauri_dither()` dispatch the chosen config to `apply_golden_tonal`.

Relevant implementation: [Rust public API](../ditherlab/rust-engine/src/lib.rs), [Tauri DTO and handler](../ditherlab/rust-engine/src/tauri_bridge.rs), [Golden Tonal engine](../ditherlab/rust-engine/src/golden_tonal.rs), [desktop bridge](../dither-desktop/src/engine/engine-bridge.ts), [desktop algorithm selector and controls](../dither-desktop/src/components/Sidebar.tsx), and [Worker algorithm](../dither-desktop/src/engine/golden-tonal.ts).

## Defaults and validation

The default mode is Continuous. Defaults are gamma `1`, contrast `1`, ink density `1`, shadow depth `0.08`, highlight intensity `1`, metallic response `1`, and transition width `0.04`. Discrete thresholds remain `0.15`, `0.40`, `0.68`, and `0.88`. A zero transition width explicitly selects the legacy hard thresholds.

Rust and TypeScript validate the supported numeric ranges. Rust serde defaults preserve compatibility with older requests that omit Golden Tonal settings. Tests cover serde defaults, invalid configuration rejection, exact Continuous behavior, selected-mode propagation, and Tauri JSON round-tripping.

## Build evidence

- `cargo check --manifest-path dither-desktop/src-tauri/Cargo.toml` — passed after fixing the existing binary entry point to call the configured `dither_desktop_lib::run()`.
- `npm.cmd --prefix dither-desktop run build` — passed.
- Rust Golden Tonal integration tests — 6 passed as part of the full Rust test run.
- Desktop Golden Tonal tests — 4 passed as part of the full TypeScript suite.
- No live Tauri window or WASM runtime was launched.

Saved command output: [Rust tests](../ditherlab/experiments/sprint12_golden/rust-tests.log), [TypeScript tests](../ditherlab/experiments/sprint12_golden/typescript-tests.log), [Tauri package check](../ditherlab/experiments/sprint12_golden/tauri-check.log), and [desktop build](../ditherlab/experiments/sprint12_golden/desktop-build.log).
