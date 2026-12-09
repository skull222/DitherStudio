use dither_engine::{
    apply_high_density_mono, dither, Algorithm, AlphaMode, DitherParams, HighDensityInk,
    HighDensityMonoConfig, ImageBuffer, LuminanceModel,
};

#[test]
fn test_high_density_mono_ink_colors_and_background() {
    let w = 4;
    let h = 4;
    // Pure black image (luminance 0) => background #080808 (8, 8, 8)
    let black_data = vec![0u8; w * h * 4].into_iter().enumerate().map(|(i, _)| if i % 4 == 3 { 255 } else { 0 }).collect();
    let black_buf = ImageBuffer::new(w as u32, h as u32, black_data).unwrap();

    let config_white = HighDensityMonoConfig {
        ink: HighDensityInk::White,
        frequency: 8.0,
        min_radius: 0.0,
        max_radius: 0.5,
        angle: 0.0,
        gamma: 1.0,
        contrast: 1.0,
        weighting: dither_engine::high_density::HighDensityWeighting::Uniform,
    };

    let res_black = apply_high_density_mono(&black_buf, &config_white, AlphaMode::Preserve, LuminanceModel::Bt601).unwrap();
    // With 0 luminance and 0 min_radius, coverage is 0 => output background [8, 8, 8]
    assert_eq!([res_black.data[0], res_black.data[1], res_black.data[2]], [8, 8, 8]);

    // Pure white image (luminance 255) => center pixel should fall inside the micro-dot and render ink color [245, 245, 245]
    let white_data = vec![255u8; w * h * 4];
    let white_buf = ImageBuffer::new(w as u32, h as u32, white_data).unwrap();
    let res_white = apply_high_density_mono(&white_buf, &config_white, AlphaMode::Preserve, LuminanceModel::Bt601).unwrap();
    
    // Find at least one pixel that hit the center of a dot and got ink color
    let mut got_ink = false;
    for chunk in res_white.data.chunks_exact(4) {
        if chunk[0] == 245 && chunk[1] == 245 && chunk[2] == 245 {
            got_ink = true;
            break;
        }
    }
    assert!(got_ink, "White image should produce ink dots of color [245, 245, 245]");

    // Test silver ink #C8CDD2 (200, 205, 210)
    let config_silver = HighDensityMonoConfig {
        ink: HighDensityInk::Silver,
        frequency: 8.0,
        min_radius: 0.0,
        max_radius: 0.5,
        angle: 0.0,
        gamma: 1.0,
        contrast: 1.0,
        weighting: dither_engine::high_density::HighDensityWeighting::Uniform,
    };
    let res_silver = apply_high_density_mono(&white_buf, &config_silver, AlphaMode::Preserve, LuminanceModel::Bt601).unwrap();
    let mut got_silver_ink = false;
    for chunk in res_silver.data.chunks_exact(4) {
        if chunk[0] == 200 && chunk[1] == 205 && chunk[2] == 210 {
            got_silver_ink = true;
            break;
        }
    }
    assert!(got_silver_ink, "Silver ink color [200, 205, 210] should be produced");
}

#[test]
fn test_high_density_mono_tonal_preservation() {
    let w = 16;
    let h = 16;
    let mid_data = vec![128u8; w * h * 4];
    let mid_buf = ImageBuffer::new(w as u32, h as u32, mid_data).unwrap();

    let config = HighDensityMonoConfig {
        ink: HighDensityInk::White,
        frequency: 4.0,
        min_radius: 0.1,
        max_radius: 0.4,
        angle: 0.0,
        gamma: 1.0,
        contrast: 1.0,
        weighting: dither_engine::high_density::HighDensityWeighting::Uniform,
    };

    let params = DitherParams {
        algorithm: Algorithm::HighDensityMono,
        hd_mono_config: Some(config),
        ..Default::default()
    };

    let res = dither(&mid_buf, &params).unwrap();

    // Check that intermediate values (antialiased tone blending) exist between background 8 and ink 245
    let mut contains_intermediate = false;
    for chunk in res.data.chunks_exact(4) {
        if chunk[0] > 8 && chunk[0] < 245 {
            contains_intermediate = true;
            break;
        }
    }
    assert!(contains_intermediate, "Continuous antialiased tone blending should preserve smooth gradations without premature binarization");
}
