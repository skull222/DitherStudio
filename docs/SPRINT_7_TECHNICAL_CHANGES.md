# SPRINT 7: Technical Changes Log

## Architecture
- **Rust Engine Unification**: All core rendering logic moved to `ditherlab/rust-engine`.
- **WASM/Native Bridge**: Defined interface for cross-platform parity.

## Modules
### `halftone.rs`
- Refactored `apply_dot_halftone` to use Euclidean distance.
- Decoupled `frequency` from `max_radius`.

### `high_density.rs` (New)
- Specialized implementation for micro-dot monochrome.
- Includes subpixel AA for smooth tonal transitions.

### `golden_tonal.rs` (New)
- Specialized mapping for gold ink over deep black backgrounds.

### `quantize.rs`
- Added `Palette::median_cut`.
- Implemented `redmean` perceptual color distance.

## Parameter Changes
- `HalftoneConfig`: Added explicit `min_radius` and `max_radius` decoupled from `frequency`.
- `DitherParams`: Added specialized modes for High Density and Golden Tonal.
