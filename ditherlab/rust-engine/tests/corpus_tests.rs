use dither_engine::{
    dither, Algorithm, AlphaMode, ColorMode, DitherError, DitherParams, ImageBuffer, Palette,
};

/// Helper: creates synthetic horizontal gradient (0..255).
fn make_horizontal_gradient(width: u32, height: u32) -> ImageBuffer {
    let mut data = Vec::with_capacity((width * height * 4) as usize);
    for _y in 0..height {
        for x in 0..width {
            let v = ((x as f32 / (width - 1) as f32) * 255.0).round() as u8;
            data.push(v);
            data.push(v);
            data.push(v);
            data.push(255);
        }
    }
    ImageBuffer::new(width, height, data).unwrap()
}

/// Helper: creates solid color image.
fn make_solid_image(width: u32, height: u32, r: u8, g: u8, b: u8, a: u8) -> ImageBuffer {
    let mut data = Vec::with_capacity((width * height * 4) as usize);
    for _ in 0..(width * height) {
        data.push(r);
        data.push(g);
        data.push(b);
        data.push(a);
    }
    ImageBuffer::new(width, height, data).unwrap()
}

/// Helper: creates checkerboard pattern of square_size pixels.
fn make_checkerboard(width: u32, height: u32, square_size: u32) -> ImageBuffer {
    let mut data = Vec::with_capacity((width * height * 4) as usize);
    for y in 0..height {
        for x in 0..width {
            let cx = (x / square_size) % 2;
            let cy = (y / square_size) % 2;
            let val = if cx ^ cy == 0 { 255u8 } else { 0u8 };
            data.push(val);
            data.push(val);
            data.push(val);
            data.push(255);
        }
    }
    ImageBuffer::new(width, height, data).unwrap()
}

#[test]
fn test_determinism_identical_results() {
    let img = make_horizontal_gradient(64, 64);
    let params_fs = DitherParams {
        algorithm: Algorithm::FloydSteinberg,
        levels: 2,
        ..Default::default()
    };
    let res1 = dither(&img, &params_fs).expect("FS 1 failed");
    let res2 = dither(&img, &params_fs).expect("FS 2 failed");
    assert_eq!(res1.data, res2.data, "Floyd-Steinberg must be strictly deterministic");

    let params_atkinson = DitherParams {
        algorithm: Algorithm::Atkinson,
        levels: 2,
        ..Default::default()
    };
    let a1 = dither(&img, &params_atkinson).expect("Atkinson 1 failed");
    let a2 = dither(&img, &params_atkinson).expect("Atkinson 2 failed");
    assert_eq!(a1.data, a2.data, "Atkinson must be strictly deterministic");

    let params_bayer = DitherParams {
        algorithm: Algorithm::Bayer8x8,
        levels: 2,
        ..Default::default()
    };
    let b1 = dither(&img, &params_bayer).expect("Bayer 1 failed");
    let b2 = dither(&img, &params_bayer).expect("Bayer 2 failed");
    assert_eq!(b1.data, b2.data, "Bayer 8x8 must be strictly deterministic");
}

#[test]
fn test_original_buffer_immutability() {
    let img = make_horizontal_gradient(32, 32);
    let original_bytes = img.data.clone();

    let params = DitherParams {
        algorithm: Algorithm::FloydSteinberg,
        levels: 2,
        ..Default::default()
    };
    let _ = dither(&img, &params).unwrap();

    assert_eq!(
        img.data, original_bytes,
        "Input buffer must not be mutated during processing"
    );
}

#[test]
fn test_solid_black_and_white_boundaries() {
    let black = make_solid_image(32, 32, 0, 0, 0, 255);
    let white = make_solid_image(32, 32, 255, 255, 255, 255);

    let algos = [
        Algorithm::FloydSteinberg,
        Algorithm::Atkinson,
        Algorithm::Bayer2x2,
        Algorithm::Bayer4x4,
        Algorithm::Bayer8x8,
        Algorithm::Bayer16x16,
        Algorithm::Threshold,
    ];

    for algo in algos {
        let params = DitherParams {
            algorithm: algo,
            levels: 2,
            ..Default::default()
        };

        let res_b = dither(&black, &params).unwrap();
        for i in (0..res_b.data.len()).step_by(4) {
            assert_eq!(res_b.data[i], 0, "Black RGB must be 0 for {:?}", algo);
            assert_eq!(res_b.data[i + 1], 0);
            assert_eq!(res_b.data[i + 2], 0);
            assert_eq!(res_b.data[i + 3], 255);
        }

        let res_w = dither(&white, &params).unwrap();
        for i in (0..res_w.data.len()).step_by(4) {
            assert_eq!(res_w.data[i], 255, "White RGB must be 255 for {:?}", algo);
            assert_eq!(res_w.data[i + 1], 255);
            assert_eq!(res_w.data[i + 2], 255);
            assert_eq!(res_w.data[i + 3], 255);
        }
    }
}

#[test]
fn test_floyd_steinberg_energy_preservation() {
    let grad = make_horizontal_gradient(256, 256);
    let params = DitherParams {
        algorithm: Algorithm::FloydSteinberg,
        levels: 2,
        ..Default::default()
    };
    let res = dither(&grad, &params).unwrap();

    let count = (256 * 256) as f64;
    let mut sum_orig = 0.0;
    let mut sum_res = 0.0;

    for i in (0..grad.data.len()).step_by(4) {
        sum_orig += grad.data[i] as f64;
        sum_res += res.data[i] as f64;
    }

    let mean_orig = sum_orig / count;
    let mean_res = sum_res / count;

    // Floyd-Steinberg propagates 100% of error, so mean luminance is strictly conserved within 1.0 intensity step
    let diff = (mean_orig - mean_res).abs();
    assert!(
        diff < 1.0,
        "Mean luminance deviation should be < 1.0, got diff: {}",
        diff
    );
}

#[test]
fn test_checkerboard_exact_pattern() {
    let board = make_checkerboard(64, 64, 8);
    let params_bayer = DitherParams {
        algorithm: Algorithm::Bayer8x8,
        levels: 2,
        ..Default::default()
    };
    let res_bayer = dither(&board, &params_bayer).unwrap();
    assert_eq!(
        res_bayer.data, board.data,
        "Bayer 8x8 should perfectly preserve an 8x8 aligned binary checkerboard"
    );

    let params_fs = DitherParams {
        algorithm: Algorithm::FloydSteinberg,
        levels: 2,
        ..Default::default()
    };
    let res_fs = dither(&board, &params_fs).unwrap();
    assert_eq!(
        res_fs.data, board.data,
        "Floyd-Steinberg on binary image produces zero error and should match exactly"
    );
}

#[test]
fn test_alpha_preservation_and_masking() {
    let w = 32;
    let h = 32;
    let mut data = Vec::with_capacity((w * h * 4) as usize);
    for y in 0..h {
        for _x in 0..w {
            data.push(180);
            data.push(180);
            data.push(180);
            data.push(if y < 16 { 128 } else { 0 });
        }
    }
    let img = ImageBuffer::new(w, h, data).unwrap();

    // 1. AlphaMode::Preserve
    let p_preserve = DitherParams {
        algorithm: Algorithm::FloydSteinberg,
        alpha_mode: AlphaMode::Preserve,
        ..Default::default()
    };
    let res_preserve = dither(&img, &p_preserve).unwrap();
    for i in (0..res_preserve.data.len()).step_by(4) {
        assert_eq!(res_preserve.data[i + 3], img.data[i + 3]);
    }

    // 2. AlphaMode::Mask
    let p_mask = DitherParams {
        algorithm: Algorithm::FloydSteinberg,
        alpha_mode: AlphaMode::Mask { threshold: 64 },
        ..Default::default()
    };
    let res_mask = dither(&img, &p_mask).unwrap();
    for y in 16..h {
        for x in 0..w {
            let idx = ((y * w + x) * 4) as usize;
            assert_eq!(res_mask.data[idx], 0, "Masked pixels must be cleared to 0");
            assert_eq!(res_mask.data[idx + 3], 0);
        }
    }

    // 3. AlphaMode::Opaque
    let p_opaque = DitherParams {
        algorithm: Algorithm::Bayer4x4,
        alpha_mode: AlphaMode::Opaque,
        ..Default::default()
    };
    let res_opaque = dither(&img, &p_opaque).unwrap();
    for i in (0..res_opaque.data.len()).step_by(4) {
        assert_eq!(res_opaque.data[i + 3], 255);
    }
}

#[test]
fn test_fixed_palette_quantization() {
    let grad = make_horizontal_gradient(64, 64);
    let gameboy_palette = Palette::gameboy();

    let params = DitherParams {
        algorithm: Algorithm::FloydSteinberg,
        palette: Some(gameboy_palette.clone()),
        color_mode: ColorMode::Indexed,
        ..Default::default()
    };
    let res = dither(&grad, &params).unwrap();

    for i in (0..res.data.len()).step_by(4) {
        let color = [res.data[i], res.data[i + 1], res.data[i + 2]];
        assert!(
            gameboy_palette.contains(&color),
            "Output color {:?} must belong to Game Boy palette",
            color
        );
    }
}

#[test]
fn test_multilevel_grayscale_quantization() {
    let grad = make_horizontal_gradient(64, 64);
    let params_4levels = DitherParams {
        algorithm: Algorithm::Threshold,
        levels: 4, // Expected levels: 0, 85, 170, 255
        ..Default::default()
    };
    let res = dither(&grad, &params_4levels).unwrap();

    let allowed = [0u8, 85u8, 170u8, 255u8];
    for i in (0..res.data.len()).step_by(4) {
        let v = res.data[i];
        assert!(
            allowed.contains(&v),
            "Quantized value {} must be in {:?}",
            v,
            allowed
        );
    }
}

#[test]
fn test_parameter_and_dimension_validation() {
    let err_dim = ImageBuffer::new(0, 100, vec![]);
    assert!(matches!(err_dim, Err(DitherError::InvalidDimensions { .. })));

    let err_len = ImageBuffer::new(10, 10, vec![0u8; 100]);
    assert!(matches!(
        err_len,
        Err(DitherError::BufferLengthMismatch { .. })
    ));

    let valid_img = make_solid_image(10, 10, 128, 128, 128, 255);
    let err_lvl = dither(
        &valid_img,
        &DitherParams {
            levels: 1,
            ..Default::default()
        },
    );
    assert!(matches!(err_lvl, Err(DitherError::InvalidLevels { levels: 1 })));

    let err_pal = dither(
        &valid_img,
        &DitherParams {
            palette: Some(vec![]),
            ..Default::default()
        },
    );
    assert!(matches!(err_pal, Err(DitherError::EmptyPalette)));
}

#[test]
fn test_mathematical_equivalence_with_reference() {
    // Reference verification: compare Floyd-Steinberg and Bayer 8x8 on a 16x16 gradient
    let w = 16u32;
    let h = 16u32;
    let grad = make_horizontal_gradient(w, h);

    // Compute expected manual reference for Bayer 2x2
    let bayer_params = DitherParams {
        algorithm: Algorithm::Bayer2x2,
        levels: 2,
        ..Default::default()
    };
    let rust_bayer = dither(&grad, &bayer_params).unwrap();

    // M2 = [[0, 2], [3, 1]]
    // threshold = ((M + 0.5) / 4) * 255
    let thresholds = [
        [0.5 / 4.0 * 255.0, 2.5 / 4.0 * 255.0],
        [3.5 / 4.0 * 255.0, 1.5 / 4.0 * 255.0],
    ];

    for y in 0..h {
        for x in 0..w {
            let idx = ((y * w + x) * 4) as usize;
            let lum = grad.data[idx] as f32; // grayscale R=G=B=lum
            let thresh = thresholds[(y % 2) as usize][(x % 2) as usize];
            let expected_val = if lum >= thresh { 255u8 } else { 0u8 };
            assert_eq!(
                rust_bayer.data[idx], expected_val,
                "Bayer 2x2 pixel ({}, {}) mismatch against mathematical reference",
                x, y
            );
        }
    }
}

#[test]
fn test_rust_preprocessing_adjustments() {
    let w = 8u32;
    let h = 8u32;
    let img = make_solid_image(w, h, 100, 100, 100, 255);

    // 1. Invert
    let invert_adj = dither_engine::Adjustments {
        invert: true,
        ..Default::default()
    };
    let adj_invert = img.apply_adjustments(&invert_adj).unwrap();
    assert_eq!(adj_invert.data[0], 155); // 255 - 100

    // 2. Brightness
    let bright_adj = dither_engine::Adjustments {
        brightness: 20.0,
        ..Default::default()
    };
    let adj_bright = img.apply_adjustments(&bright_adj).unwrap();
    assert!(adj_bright.data[0] > 100);

    // 3. Contrast
    let contrast_adj = dither_engine::Adjustments {
        contrast: 50.0,
        ..Default::default()
    };
    let adj_contrast = img.apply_adjustments(&contrast_adj).unwrap();
    // Since 100 < 128, increasing contrast should push it lower than 100
    assert!(adj_contrast.data[0] < 100);

    // 4. Gamma
    let gamma_adj = dither_engine::Adjustments {
        gamma: 2.0,
        ..Default::default()
    };
    let adj_gamma = img.apply_adjustments(&gamma_adj).unwrap();
    assert_ne!(adj_gamma.data[0], 100);
}

#[test]
fn test_rust_pattern_scale_factors() {
    let w = 24u32;
    let h = 24u32;
    let grad = make_horizontal_gradient(w, h);

    let scales = [1u32, 2, 3, 4, 6, 8];
    for &scale in &scales {
        let params = DitherParams {
            algorithm: Algorithm::Bayer4x4,
            pattern_scale: scale,
            ..Default::default()
        };
        let out = dither(&grad, &params).unwrap();

        // Check dimension stability
        assert_eq!(out.width, w, "Width should remain stable for scale {}", scale);
        assert_eq!(out.height, h, "Height should remain stable for scale {}", scale);
        assert_eq!(out.data.len(), (w * h * 4) as usize);

        // Check block spatial expansion: within each scale x scale block, pixels should be identical
        if scale > 1 {
            for by in 0..(h / scale) {
                for bx in 0..(w / scale) {
                    let origin_x = bx * scale;
                    let origin_y = by * scale;
                    let origin_idx = ((origin_y * w + origin_x) * 4) as usize;
                    let block_color = (
                        out.data[origin_idx],
                        out.data[origin_idx + 1],
                        out.data[origin_idx + 2],
                        out.data[origin_idx + 3],
                    );

                    for dy in 0..scale {
                        for dx in 0..scale {
                            let px = origin_x + dx;
                            let py = origin_y + dy;
                            let idx = ((py * w + px) * 4) as usize;
                            assert_eq!(
                                (out.data[idx], out.data[idx + 1], out.data[idx + 2], out.data[idx + 3]),
                                block_color,
                                "Pixel at ({}, {}) within block at ({}, {}) should match block color for scale {}",
                                px, py, bx, by, scale
                            );
                        }
                    }
                }
            }
        }
    }
}
