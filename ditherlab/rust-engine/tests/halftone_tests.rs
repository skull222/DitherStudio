use dither_engine::{
    apply_dot_halftone, dither, Algorithm, AlphaMode, DitherParams, HalftoneConfig,
    HalftoneDotShape, ImageBuffer, LuminanceModel, QuantizeMode,
};

#[test]
fn test_halftone_dot_monotonic_luminance_growth() {
    // 32x32 image with 3 horizontal bands: dark (40), mid (128), bright (220)
    let w = 32;
    let h = 32;
    let mut data = vec![255u8; w * h * 4];

    for y in 0..h {
        let lum = if y < 10 {
            40u8
        } else if y < 20 {
            128u8
        } else {
            220u8
        };
        for x in 0..w {
            let idx = (y * w + x) * 4;
            data[idx] = lum;
            data[idx + 1] = lum;
            data[idx + 2] = lum;
            data[idx + 3] = 255;
        }
    }

    let buf = ImageBuffer::new(w as u32, h as u32, data).unwrap();
    let config = HalftoneConfig {
        frequency: 8.0,
        angle: 0.0,
        intensity: 1.0,
        dot_shape: HalftoneDotShape::Circle,
        min_radius: 0.0,
        max_radius: 0.7071,
        ..Default::default()
    };

    let result = apply_dot_halftone(
        &buf,
        &config,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Preserve,
        LuminanceModel::Bt601,
    )
    .unwrap();

    // Count ink pixels (val == 0) in each band
    let mut dark_ink = 0;
    let mut mid_ink = 0;
    let mut bright_ink = 0;

    for y in 0..h {
        for x in 0..w {
            let idx = (y * w + x) * 4;
            let is_ink = result.data[idx] == 0;
            if is_ink {
                if y < 10 {
                    dark_ink += 1;
                } else if y < 20 {
                    mid_ink += 1;
                } else {
                    bright_ink += 1;
                }
            }
        }
    }

    // Monotonicity: dark band must have more ink than mid, and mid more than bright
    assert!(
        dark_ink > mid_ink,
        "Dark band ink ({dark_ink}) must be > mid ink ({mid_ink})"
    );
    assert!(
        mid_ink > bright_ink,
        "Mid band ink ({mid_ink}) must be > bright ink ({bright_ink})"
    );
}

#[test]
fn test_halftone_dot_uniformity_on_flat_tone() {
    // 64x64 flat mid-gray image
    let w = 64;
    let h = 64;
    let gray_val = 120u8;
    let mut data = vec![255u8; w * h * 4];
    for i in 0..(w * h) {
        data[i * 4] = gray_val;
        data[i * 4 + 1] = gray_val;
        data[i * 4 + 2] = gray_val;
        data[i * 4 + 3] = 255;
    }

    let buf = ImageBuffer::new(w as u32, h as u32, data).unwrap();
    let config = HalftoneConfig {
        frequency: 16.0,
        angle: 45.0,
        intensity: 1.0,
        dot_shape: HalftoneDotShape::Circle,
        min_radius: 0.0,
        max_radius: 0.7071,
        ..Default::default()
    };

    let result = apply_dot_halftone(
        &buf,
        &config,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Preserve,
        LuminanceModel::Bt601,
    )
    .unwrap();

    // Verify non-empty ink and reasonable coverage
    let ink_pixels = result.data.chunks_exact(4).filter(|px| px[0] == 0).count();
    let total_pixels = w * h;
    let ink_ratio = ink_pixels as f64 / total_pixels as f64;

    // For mid gray (~120/255 = 47% brightness), ink ratio should be ~40-60%
    assert!(
        ink_ratio > 0.35 && ink_ratio < 0.65,
        "Ink ratio on flat mid tone should be ~50%, got {ink_ratio:.2}"
    );
}

#[test]
fn test_halftone_dot_ink_area_tracks_flat_tone() {
    let w = 128;
    let h = 128;
    let config = HalftoneConfig {
        frequency: 16.0,
        angle: 0.0,
        intensity: 1.0,
        dot_shape: HalftoneDotShape::Circle,
        min_radius: 0.0,
        max_radius: std::f64::consts::FRAC_1_SQRT_2,
        ..Default::default()
    };

    for gray in [64u8, 128, 192] {
        let mut data = vec![255u8; w * h * 4];
        for pixel in data.chunks_exact_mut(4) {
            pixel[0] = gray;
            pixel[1] = gray;
            pixel[2] = gray;
        }
        let input = ImageBuffer::new(w as u32, h as u32, data).unwrap();
        let output = apply_dot_halftone(
            &input,
            &config,
            &QuantizeMode::Grayscale { levels: 2 },
            AlphaMode::Preserve,
            LuminanceModel::Bt601,
        )
        .unwrap();

        let ink_pixels = output
            .data
            .chunks_exact(4)
            .filter(|pixel| pixel[0] == 0)
            .count();
        let actual_ink_area = ink_pixels as f64 / (w * h) as f64;
        let expected_ink_area = 1.0 - gray as f64 / 255.0;
        assert!(
            (actual_ink_area - expected_ink_area).abs() < 0.035,
            "Gray {gray}: expected ink area {expected_ink_area:.3}, got {actual_ink_area:.3}"
        );
    }
}

#[test]
fn test_halftone_dot_rotation_angles() {
    let w = 48;
    let h = 48;
    let mut data = vec![128u8; w * h * 4];
    for i in 0..(w * h) {
        data[i * 4 + 3] = 255;
    }
    let buf = ImageBuffer::new(w as u32, h as u32, data).unwrap();

    let angles = [0.0, 22.5, 45.0];
    let mut results = Vec::new();

    for &angle in &angles {
        let config = HalftoneConfig {
            frequency: 12.0,
            angle,
            intensity: 1.0,
            dot_shape: HalftoneDotShape::Circle,
            min_radius: 0.0,
            max_radius: 0.7071,
            ..Default::default()
        };
        let out = apply_dot_halftone(
            &buf,
            &config,
            &QuantizeMode::Grayscale { levels: 2 },
            AlphaMode::Preserve,
            LuminanceModel::Bt601,
        )
        .unwrap();
        results.push(out);
    }

    // Different angles must produce distinct spatial dot alignments
    assert_ne!(
        results[0].data, results[1].data,
        "0 deg and 22.5 deg must differ"
    );
    assert_ne!(
        results[1].data, results[2].data,
        "22.5 deg and 45 deg must differ"
    );
    assert_ne!(
        results[0].data, results[2].data,
        "0 deg and 45 deg must differ"
    );
}

#[test]
fn test_halftone_dot_rectangular_dimension_preservation() {
    let w = 117;
    let h = 73;
    let data = vec![100u8; w * h * 4];
    let buf = ImageBuffer::new(w as u32, h as u32, data).unwrap();

    let config = HalftoneConfig {
        frequency: 16.0,
        angle: 45.0,
        ..Default::default()
    };
    let out = apply_dot_halftone(
        &buf,
        &config,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Preserve,
        LuminanceModel::Bt601,
    )
    .unwrap();

    assert_eq!(out.width, w as u32);
    assert_eq!(out.height, h as u32);
    assert_eq!(out.data.len(), w * h * 4);
}

#[test]
fn test_halftone_dot_alpha_handling() {
    let w = 20;
    let h = 20;
    let mut data = vec![128u8; w * h * 4];
    for y in 0..h {
        for x in 0..w {
            let idx = (y * w + x) * 4;
            data[idx + 3] = if x < 10 { 50 } else { 200 };
        }
    }
    let buf = ImageBuffer::new(w as u32, h as u32, data).unwrap();

    let config = HalftoneConfig {
        frequency: 8.0,
        ..Default::default()
    };

    // Mask mode with threshold 100
    let out_mask = apply_dot_halftone(
        &buf,
        &config,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Mask { threshold: 100 },
        LuminanceModel::Bt601,
    )
    .unwrap();

    for y in 0..h {
        for x in 0..w {
            let idx = (y * w + x) * 4;
            if x < 10 {
                // Should be completely zeroed out
                assert_eq!(out_mask.data[idx], 0);
                assert_eq!(out_mask.data[idx + 1], 0);
                assert_eq!(out_mask.data[idx + 2], 0);
                assert_eq!(out_mask.data[idx + 3], 50);
            }
        }
    }

    // Opaque mode
    let out_opaque = apply_dot_halftone(
        &buf,
        &config,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Opaque,
        LuminanceModel::Bt601,
    )
    .unwrap();

    for px in out_opaque.data.chunks_exact(4) {
        assert_eq!(px[3], 255);
    }
}

#[test]
fn test_halftone_dot_determinism() {
    let w = 40;
    let h = 40;
    let data = vec![150u8; w * h * 4];
    let buf = ImageBuffer::new(w as u32, h as u32, data).unwrap();

    let params = DitherParams {
        algorithm: Algorithm::HalftoneDot,
        levels: 2,
        halftone_config: Some(HalftoneConfig {
            frequency: 10.0,
            angle: 30.0,
            intensity: 1.2,
            dot_shape: HalftoneDotShape::Ellipse,
            aspect_ratio: 1.8,
            min_radius: 0.05,
            max_radius: 0.65,
            ..Default::default()
        }),
        ..Default::default()
    };

    let run1 = dither(&buf, &params).unwrap();
    let run2 = dither(&buf, &params).unwrap();

    assert_eq!(
        run1.data, run2.data,
        "Halftone Dot must be bit-exact deterministic"
    );
}

#[test]
fn test_halftone_dot_exact_geometric_coordinates() {
    // 16x16 image with uniform mid-luminance (128)
    // Screen angle 0, S = 16: cell center is exactly at (8, 8)
    let w = 16;
    let h = 16;
    let data = vec![128u8; w * h * 4];
    let buf = ImageBuffer::new(w as u32, h as u32, data).unwrap();

    let config = HalftoneConfig {
        frequency: 16.0,
        angle: 0.0,
        intensity: 1.0,
        dot_shape: HalftoneDotShape::Circle,
        min_radius: 0.0,
        max_radius: 0.5, // max radius is 8.0 px (inscribed circle)
        ..Default::default()
    };

    let out = apply_dot_halftone(
        &buf,
        &config,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Preserve,
        LuminanceModel::Bt601,
    )
    .unwrap();

    // Center pixel (8, 8) must be ink (0)
    let center_idx = (8 * w + 8) * 4;
    assert_eq!(out.data[center_idx], 0, "Cell center must be ink");

    // Corner pixel (0, 0) is at dist sqrt(8^2 + 8^2) = 11.31 > target_r (~4.0 px), must be white (255)
    let corner_idx = 0;
    assert_eq!(
        out.data[corner_idx], 255,
        "Cell corner must be background white"
    );
}

#[test]
fn halftone_config_accepts_frontend_and_legacy_field_names() {
    let frontend_config: HalftoneConfig = serde_json::from_str(
        r#"{
            "type":"dot",
            "frequency":11.0,
            "angle":37.0,
            "intensity":1.2,
            "dotShape":"ellipse",
            "aspectRatio":1.75,
            "minRadius":0.05,
            "maxRadius":0.6,
            "phase":2.5
        }"#,
    )
    .expect("frontend camelCase config should deserialize");

    assert_eq!(
        frontend_config.halftone_type,
        dither_engine::HalftoneType::Dot
    );
    assert_eq!(frontend_config.dot_shape, HalftoneDotShape::Ellipse);
    assert_eq!(frontend_config.frequency, 11.0);
    assert_eq!(frontend_config.angle, 37.0);
    assert_eq!(frontend_config.aspect_ratio, 1.75);
    assert_eq!(frontend_config.min_radius, 0.05);
    assert_eq!(frontend_config.max_radius, 0.6);

    let serialized = serde_json::to_value(&frontend_config).unwrap();
    assert_eq!(serialized["type"], "dot");
    assert_eq!(serialized["dotShape"], "ellipse");
    assert_eq!(serialized["aspectRatio"], 1.75);

    let legacy_config: HalftoneConfig = serde_json::from_str(
        r#"{
            "halftone_type":"line",
            "frequency":9.0,
            "dot_shape":"circle",
            "aspect_ratio":1.0
        }"#,
    )
    .expect("legacy snake_case config should deserialize");

    assert_eq!(
        legacy_config.halftone_type,
        dither_engine::HalftoneType::Line
    );
    assert_eq!(legacy_config.frequency, 9.0);
    assert_eq!(legacy_config.dot_shape, HalftoneDotShape::Circle);
}

#[test]
fn halftone_dot_applies_aspect_ratio_only_to_ellipses() {
    let width = 24;
    let height = 24;
    let input = ImageBuffer::new(
        width,
        height,
        (0..width * height)
            .flat_map(|_| [128, 128, 128, 255])
            .collect(),
    )
    .unwrap();
    let render = |dot_shape, aspect_ratio| {
        apply_dot_halftone(
            &input,
            &HalftoneConfig {
                frequency: 12.0,
                angle: 0.0,
                dot_shape,
                aspect_ratio,
                min_radius: 0.0,
                max_radius: 0.5,
                ..Default::default()
            },
            &QuantizeMode::Grayscale { levels: 2 },
            AlphaMode::Preserve,
            LuminanceModel::Bt601,
        )
        .unwrap()
        .data
    };

    assert_eq!(
        render(HalftoneDotShape::Circle, 1.0),
        render(HalftoneDotShape::Circle, 4.0),
        "aspect ratio must not distort circles"
    );
    assert_ne!(
        render(HalftoneDotShape::Ellipse, 1.0),
        render(HalftoneDotShape::Ellipse, 4.0),
        "aspect ratio must change ellipse geometry"
    );
}

#[test]
fn halftone_rejects_non_finite_configuration_values() {
    let input = ImageBuffer::new(1, 1, vec![128, 128, 128, 255]).unwrap();
    let config = HalftoneConfig {
        angle: f64::NAN,
        ..Default::default()
    };

    let result = apply_dot_halftone(
        &input,
        &config,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Preserve,
        LuminanceModel::Bt601,
    );

    assert!(matches!(
        result,
        Err(dither_engine::DitherError::InvalidHalftoneConfig { .. })
    ));
}

#[test]
fn halftone_levels_control_discrete_tonal_output() {
    let width = 64;
    let height = 64;
    let input = ImageBuffer::new(
        width,
        height,
        (0..width * height)
            .flat_map(|_| [128, 128, 128, 255])
            .collect(),
    )
    .unwrap();
    let render = |levels| {
        apply_dot_halftone(
            &input,
            &HalftoneConfig {
                frequency: 16.0,
                angle: 0.0,
                max_radius: 0.5,
                ..Default::default()
            },
            &QuantizeMode::Grayscale { levels },
            AlphaMode::Preserve,
            LuminanceModel::Bt601,
        )
        .unwrap()
        .data
    };

    let binary = render(2);
    let four_levels = render(4);
    let eight_levels = render(8);
    let unique_gray_levels = |pixels: &[u8]| {
        let mut values: Vec<_> = pixels.chunks_exact(4).map(|pixel| pixel[0]).collect();
        values.sort_unstable();
        values.dedup();
        values.len()
    };

    assert_eq!(unique_gray_levels(&binary), 2);
    assert!(unique_gray_levels(&four_levels) <= 4);
    assert!(unique_gray_levels(&eight_levels) <= 8);
    assert_ne!(four_levels, eight_levels);
}
