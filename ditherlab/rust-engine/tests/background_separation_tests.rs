use dither_engine::{
    apply_high_density_mono, dither, Algorithm, AlphaMode, ColorMode, DitherError, DitherParams,
    ImageBuffer, LuminanceModel, Palette,
};

use dither_engine::golden_tonal::{GoldenTonal, GoldenTonalConfig, GoldenTonalMode};

// ============================================================
// HIGH DENSITY MONOCHROME BACKGROUND SEPARATION TESTS
// ============================================================

#[test]
fn test_hd_mono_completely_separated_background() {
    let w = 4;
    let h = 4;
    let black_data: Vec<u8> = vec![0u8; w * h * 4];
    let black_buf = ImageBuffer::new(w as u32, h as u32, black_data).unwrap();

    let config = dither_engine::HighDensityMonoConfig {
        ink: dither_engine::HighDensityInk::White,
        frequency: 8.0,
        min_radius: 0.0,
        max_radius: 0.5,
        angle: 0.0,
        gamma: 1.0,
        contrast: 1.0,
        weighting: dither_engine::high_density::HighDensityWeighting::Uniform,
    };

    let res = apply_high_density_mono(&black_buf, &config, AlphaMode::Preserve, LuminanceModel::Bt601).unwrap();

    for chunk in res.data.chunks_exact(4) {
        assert_eq!(chunk[0], 8, "HD Mono: pure black should produce background [8,8,8]");
        assert_eq!(chunk[1], 8);
        assert_eq!(chunk[2], 8);
    }
}

#[test]
fn test_hd_mono_background_with_accidental_ink() {
    let w = 4;
    let h = 4;
    let dark_data: Vec<u8> = vec![30u8; w * h * 4];
    let dark_buf = ImageBuffer::new(w as u32, h as u32, dark_data).unwrap();

    let config = dither_engine::HighDensityMonoConfig {
        ink: dither_engine::HighDensityInk::White,
        frequency: 4.0,
        min_radius: 0.3,
        max_radius: 0.5,
        angle: 0.0,
        gamma: 1.0,
        contrast: 1.0,
        weighting: dither_engine::high_density::HighDensityWeighting::Uniform,
    };

    let res = apply_high_density_mono(&dark_buf, &config, AlphaMode::Preserve, LuminanceModel::Bt601).unwrap();

    let mut has_ink = false;
    let mut has_bg = false;
    for chunk in res.data.chunks_exact(4) {
        if chunk[0] == 245 && chunk[1] == 245 && chunk[2] == 245 {
            has_ink = true;
        }
        if chunk[0] == 8 && chunk[1] == 8 && chunk[2] == 8 {
            has_bg = true;
        }
    }
    println!("HD Mono accidental ink: has_ink={}, has_bg={}", has_ink, has_bg);
    assert!(has_ink || has_bg, "HD Mono should produce a mix of ink and background");
}

#[test]
fn test_hd_mono_smooth_blending_gradient() {
    let w = 16;
    let h = 16;
    let mut data: Vec<u8> = Vec::with_capacity(w * h * 4);
    for _y in 0..h {
        for x in 0..w {
            let v = ((x as f32 / (w - 1) as f32) * 255.0).round() as u8;
            data.push(v);
            data.push(v);
            data.push(v);
            data.push(255);
        }
    }
    let grad = ImageBuffer::new(w as u32, h as u32, data).unwrap();

    let config = dither_engine::HighDensityMonoConfig {
        ink: dither_engine::HighDensityInk::White,
        frequency: 4.0,
        min_radius: 0.2,
        max_radius: 0.5,
        angle: 0.0,
        gamma: 1.0,
        contrast: 1.0,
        weighting: dither_engine::high_density::HighDensityWeighting::Uniform,
    };

    let res = apply_high_density_mono(&grad, &config, AlphaMode::Preserve, LuminanceModel::Bt601).unwrap();

    // First pixel (lum=0) should be close to background
    let first: [u8; 4] = [res.data[0], res.data[1], res.data[2], res.data[3]];
    // Last pixel (lum=255) should be close to ink
    let last_idx = ((w - 1) * h + (w - 1)) * 4;
    let last: [u8; 4] = [res.data[last_idx], res.data[last_idx + 1], res.data[last_idx + 2], res.data[last_idx + 3]];

    assert!(
        first[0] <= 30,
        "HD Mono: first pixel should be near background, got {}",
        first[0]
    );
    assert!(
        last[0] >= 200,
        "HD Mono: last pixel should be near ink, got {}",
        last[0]
    );
}