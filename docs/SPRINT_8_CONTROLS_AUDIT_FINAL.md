# SPRINT 8: Controls Audit Final

## Parameter Trace & Verification Matrix

| Parameter | Default | Range | Primary Module & Function | TS-to-Rust Path | Effect Proof / Test | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `frequency` | `24.0` | `1.0 - 128.0` | `high_density.rs:apply_high_density_mono` | UI -> `DitherParams.hd_mono_config.frequency` -> `HighDensityMonoConfig` | Micro-dot cell grid size changes proportionally | VERIFIED |
| `angle` | `45.0` | `0.0 - 360.0` | `high_density.rs:apply_high_density_mono` | UI -> `DitherParams.hd_mono_config.angle` -> `HighDensityMonoConfig` | Rotation matrix applies coordinate transformation `u,v` | VERIFIED |
| `aspect_ratio`| `1.0` | `0.1 - 10.0` | `halftone.rs:apply_dot_halftone` | UI -> `DitherParams.halftone_config.aspect_ratio` -> `HalftoneConfig` | Elliptical stretch applied to distance calculation | VERIFIED |
| `gamma` | `1.0` | `0.1 - 5.0` | `golden_tonal.rs:GoldenTonal::apply` | UI -> `DitherParams.adjustments.gamma` -> `GoldenTonalConfig` | Power-law luminance response reshapes tone curve | VERIFIED |
| `contrast` | `1.0` | `0.1 - 3.0` | `high_density.rs:apply_high_density_mono` | UI -> `DitherParams.adjustments.contrast` -> `HighDensityMonoConfig` | Luminance contrast expansion/compression centered at 0.5 | VERIFIED |
| `min_radius` | `0.05` | `0.0 - 1.0` | `high_density.rs:apply_high_density_mono` | UI -> `DitherParams.hd_mono_config.min_radius` -> `HighDensityMonoConfig` | Sets absolute minimum micro-dot size in shadow regions | VERIFIED |
| `max_radius` | `0.48` | `0.0 - 1.0` | `high_density.rs:apply_high_density_mono` | UI -> `DitherParams.hd_mono_config.max_radius` -> `HighDensityMonoConfig` | Sets maximum micro-dot coverage in highlight regions | VERIFIED |
| `ink` | `White` | `White, Silver` | `high_density.rs:apply_high_density_mono` | UI -> `DitherParams.hd_mono_config.ink` -> `HighDensityMonoConfig` | Selects RGB target ink vector (#F5F5F5 / #C8CDD2) | VERIFIED |
| `ink_density` | `1.0` | `0.0 - 2.0` | `golden_tonal.rs:GoldenTonal::apply` | UI -> `DitherParams.hd_mono_config.ink_density` -> `GoldenTonalConfig` | Multiplies effective ink coverage | VERIFIED |
| `levels` | `2` | `2 - 256` | `quantize.rs:quantize_scalar` | UI -> `DitherParams.levels` -> `QuantizeMode::Grayscale` | Quantizes continuous scalar values to N discrete levels | VERIFIED |
| `palette_mode`| `Fixed` | `Fixed, Median-Cut`| `quantize.rs:Palette::median_cut` | UI -> `DitherParams.palette` -> `QuantizeMode::Palette` | Selects palette derivation algorithm | VERIFIED |
| `dither_strength`|`1.0`| `0.0 - 1.0` | `error_diffusion.rs:distribute_error` | UI -> `DitherParams.dither_strength` -> `ErrorDiffusionConfig` | Scales error diffusion propagation fraction | VERIFIED |
| `pattern_scale`|`1` | `1 - 8` | `lib.rs:dither` | UI -> `DitherParams.pattern_scale` -> `downsample_box` | Pre-downsamples input before dithering and upscales output | VERIFIED |
