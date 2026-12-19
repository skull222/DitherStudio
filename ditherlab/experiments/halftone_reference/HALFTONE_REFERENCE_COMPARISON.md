# Halftone dot comparison

## Scope and finding

This refinement is limited to the round/elliptical Dot Halftone renderer. The previous renderer mapped darkness linearly to dot radius, while printed ink coverage grows nonlinearly with radius. This caused flat midtones to render too light and brighter tones to lose too much ink.

The Rust and TypeScript implementations now use a 256-entry, deterministic lookup table based on the area of a dot inside its square screen cell. The existing screen geometry, controls, and fallback for reversed or coverage-degenerate radius ranges remain unchanged. This does not reproduce DitherEffect's complete effect catalog or claim pixel parity with that site.

## Photographic evidence

The unmodified source `ditherlab/assets/reference/porshe.jpg` was verified as a 640 x 1137 JPEG with SHA-256 `81DC25D8B2849C066373524A7791EF2D077BB9D6AF12DD0FE0CCD16329025969`. The original aspect ratio was retained. Both halftone images were rendered by the production TypeScript Dot Halftone function on this same decoded input.

- [Original](./original.png)
- [Before](./before-typescript.png)
- [After](./after-typescript.png)
- [Contact sheet](./comparison-contact-sheet.png)

Render settings: Dot, monochrome, 2 levels, frequency 10 px, angle 45 degrees, intensity 1, circle, aspect ratio 1, minimum radius 0, maximum radius `sqrt(1/2)`, BT.601 luminance, preserve alpha. Full configuration, hashes, and timings are in [before-measurements.json](./before-measurements.json) and [after-measurements.json](./after-measurements.json). Replaying the pre-change radius formula reproduced the saved before image byte-for-byte.

The actual photograph comparison shows a modest increase in printed ink coverage (black pixels: 10.205% before, 13.348% after). These outputs are direct evidence of changed photographic rendering, not a claim that every image region is visually improved.

## Controlled tone test

For 128 x 128 flat grayscale inputs at frequency 16 px and angle 0 degrees, the expected ink area was compared with the binary output coverage:

| Gray input | Target ink area | Previous area | Previous error | Refined area | Refined error |
|---:|---:|---:|---:|---:|---:|
| 64 | 74.902% | 82.422% | 7.520 pp | 74.426% | 0.476 pp |
| 128 | 49.804% | 37.891% | 11.913 pp | 49.500% | 0.304 pp |
| 192 | 24.706% | 8.203% | 16.503 pp | 24.731% | 0.026 pp |

Measurements are reproducible in [flat-tone-comparison.json](./flat-tone-comparison.json). The focused test cases were added to [halftone_tests.rs](../../rust-engine/tests/halftone_tests.rs) and [halftone-dot.test.ts](../../../dither-desktop/src/tests/halftone-dot.test.ts).

## Validation and limitations

- **Verified:** `npm run build` completed successfully.
- **Verified:** TypeScript production rendering produced the before/after photograph and the three flat-tone measurements above.
- **Not verified:** Rust compilation, Rust tests, and Rust formatting. Windows Application Control blocked the Cargo-generated build scripts and the `rustfmt` executable (OS error 4551).
- **Not verified:** Native/WASM parity. No WASM runtime comparison was run.
- **Not verified:** Broad photographic quality across portraits, landscapes, or other halftone shapes. The visual evidence here uses the supplied GT3 RS image only.

The Rust source mirrors the TypeScript mapping, but it remains uncompiled in this environment. No Native/WASM parity or cross-backend visual equivalence is claimed.
