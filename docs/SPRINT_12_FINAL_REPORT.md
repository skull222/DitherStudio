# Sprint 12 — Golden Tonal Integration and Discrete Band Reduction

## Executive summary

The Golden Tonal API integration gap was confirmed and fixed. Both Continuous and Discrete modes, including all supported settings, now flow from the desktop configuration through the Worker and native Tauri request paths to the specialized engine. Discrete threshold transitions can now be softened with a bounded smoothstep width. Setting width to zero reproduces the previous hard thresholds; Continuous output remains unchanged.

Synthetic, deterministic evidence verifies reduced adjacent-pixel luminance jumps. **Photographic improvement is NOT VERIFIED** because no photographic inputs were processed. **WASM support/parity is NOT VERIFIED** because the project has no exercised WASM binding/runtime.

## Root cause and changes

Before the sprint, the Rust Golden Tonal engine existed but its configuration was not exposed in `DitherParams`; the main API therefore used defaults. The Tauri DTO also lacked Golden Tonal settings, and the desktop did not expose Golden Tonal as a selectable algorithm. The source-confirmed Discrete mapping used hard palette changes at effective luminance `0.15`, `0.40`, `0.68`, and `0.88`.

Changes made:

- Added optional `golden_tonal_config` to public `DitherParams` and `TauriDitherRequest`; both dispatch the selected config to the specialized engine.
- Added type-safe desktop config and explicit camelCase-to-snake_case native serialization for all settings.
- Added Golden Tonal to the desktop algorithm selector with Continuous/Discrete selection and parameter controls.
- Added input validation with explicit errors in Rust and TypeScript.
- Added configurable Discrete smoothstep transitions; width `0` retains hard thresholds.
- Included Golden Tonal settings in Visual Lab canonical configuration fingerprints.
- Corrected the existing Tauri binary entry point to call `dither_desktop_lib::run()`, which had blocked compiling the full native package.
- Preserved Continuous mode behavior; a Rust regression test compares its output to the previous formula for every grayscale input value.

Implementation references: [Rust Golden Tonal module](../ditherlab/rust-engine/src/golden_tonal.rs), [Rust public API](../ditherlab/rust-engine/src/lib.rs), [Tauri integration](../ditherlab/rust-engine/src/tauri_bridge.rs), [desktop Golden Tonal renderer](../dither-desktop/src/engine/golden-tonal.ts), [desktop engine bridge](../dither-desktop/src/engine/engine-bridge.ts), [sidebar controls](../dither-desktop/src/components/Sidebar.tsx), and [Visual Lab fingerprint](../dither-desktop/src/engine/visual-lab-parameter-engine.ts).

## Synthetic visual evidence

Six generated input types were rendered by the Rust engine: horizontal grayscale, vertical grayscale, radial grayscale, a smooth photo-like synthetic ramp, a color gradient, and threshold crossings. Each has a baseline, three transition widths, and Continuous reference output in [sprint12_golden](../ditherlab/experiments/sprint12_golden/).

The selected width `0.04` reduced the maximum adjacent luminance step on a 4096-pixel horizontal ramp from 64.227 to 10.170 (84.2% lower). Width `0.02` measured 20.052; width `0.08` measured 5.441. Width `0.04` is the chosen default to reduce the abrupt threshold jump without applying the widest tested blend. This is a quantitative synthetic result, not a claim that photographic banding or metallic appearance improved.

See the before/after gallery and exact settings in [SPRINT_12_GOLDEN_REFINEMENT.md](./SPRINT_12_GOLDEN_REFINEMENT.md), with raw measurements in [measurements.json](../ditherlab/experiments/sprint12_golden/measurements.json). The continuous reference is available for all six fixtures; its existing tonal palette and mapping were not modified.

## Configuration and defaults

Default Golden Tonal settings are: mode `continuous`; gamma `1`; contrast `1`; ink density `1`; shadow depth `0.08`; highlight intensity `1`; metallic response `1`; transition width `0.04`. Discrete thresholds and gold palette stops are unchanged. The retained shadow/background RGB is `[15, 13, 10]` (deep near-black).

`transition_width` accepts `0..=0.25`; zero explicitly selects the legacy hard steps. Other settings have validated ranges in the Rust and TypeScript implementations. Missing configuration remains compatible with older callers and resolves to defaults.

Exact JSON configurations accompany the generated images in [the evidence directory](../ditherlab/experiments/sprint12_golden/).

## API and desktop verification

- Rust tests verify public `dither()` and Tauri handler use the selected Discrete configuration and produce identical data.
- Serde round-trip test covers every Golden Tonal setting; old partial JSON defaults are tested.
- Four desktop Golden Tonal tests pass, including deterministic output, mode distinction, validation, and transparent-pixel handling.
- The desktop UI Worker path was exercised for both modes; rendered outputs differed and no UI errors were observed.
- Native Tauri library/request code compiles and the full Tauri package `cargo check` passes. A live packaged/native window was not launched, so runtime invocation through an actual Tauri window remains unverified.
- No WASM binding/runtime was exercised; no Native/WASM parity claim is made.

## Tests and builds

| Validation | Result |
|---|---|
| `cargo test --manifest-path ditherlab/rust-engine/Cargo.toml` | Passed; 42 Rust integration tests (the library unit-test target contains 0 tests), including 6 Golden Tonal tests. [Log](../ditherlab/experiments/sprint12_golden/rust-tests.log) |
| `npm.cmd --prefix ditherlab test` | Passed; 12 files, 98 tests. [Log](../ditherlab/experiments/sprint12_golden/typescript-tests.log) |
| `npm.cmd --prefix dither-desktop run build` | Passed; TypeScript build and Vite production build. [Log](../ditherlab/experiments/sprint12_golden/desktop-build.log) |
| `cargo check --manifest-path dither-desktop/src-tauri/Cargo.toml` | Passed. [Log](../ditherlab/experiments/sprint12_golden/tauri-check.log) |
| Golden deterministic gradient renderer | Generated all 6 input fixtures and baseline/transition/Continuous outputs |

The Rust suite emitted existing unused-import warnings in unrelated integration tests; no test failed.

## Performance

Release renderer benchmark: deterministic grayscale ramps, one warmup and five timed samples per variant/resolution. Timed region covers the Golden Tonal render call; process startup, input/output file I/O, and PNG encoding are excluded.

| Resolution | Hard Discrete median | Discrete `0.04` median | Median overhead |
|---|---:|---:|---:|
| 600×600 | 14.061 ms | 17.205 ms | 22.4% |
| 1920×1080 | 110.815 ms | 132.947 ms | 20.0% |
| 3840×2160 | 373.064 ms | 396.373 ms | 6.3% |

Timing sample spread was high (for example, 195.734–421.450 ms for hard Discrete at 4K); interpret these as directional local measurements, not stable production latency. Sprint 10's throughput claim does not document comparable Golden Tonal runs, so a valid baseline comparison is unavailable.

## Limitations and status

- Gradient evidence is synthetic; photographic appearance, metallic character, portrait detail, and real-image shadow/highlight retention remain **NOT VERIFIED**.
- The live native Tauri window was not run. The Worker UI path, native handler tests, and package compilation are verified separately.
- No WASM binding/runtime is present or tested.
- Smoothstep reduces the maximum local luminance step but does not prove all visible banding is gone. Transition width changes how much of each palette band is blended.
- Performance samples show variability and are not an end-to-end desktop benchmark.

Sprint 12 Golden Tonal scope is complete. High Density Monochrome and Retro Multicolor were not modified. No unrelated rendering engine was changed.
