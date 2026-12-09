use dither_engine::{
    apply_line_halftone, dither, Algorithm, AlphaMode, DitherParams, HalftoneConfig, ImageBuffer,
    LuminanceModel, QuantizeMode,
};

#[test]
fn test_line_halftone_angles_and_orientation() {
    let w = 32;
    let h = 32;
    let data = vec![128u8; w * h * 4];
    let buf = ImageBuffer::new(w as u32, h as u32, data).unwrap();

    let angles = [0.0, 22.5, 45.0, 90.0];
    let mut outputs = Vec::new();

    for &angle in &angles {
        let config = HalftoneConfig {
            frequency: 8.0,
            angle,
            intensity: 1.0,
            min_radius: 0.0,
            max_radius: 0.5,
            phase: 0.0,
            ..Default::default()
        };

        let res = apply_line_halftone(
            &buf,
            &config,
            &QuantizeMode::Grayscale { levels: 2 },
            AlphaMode::Preserve,
            LuminanceModel::Bt601,
        )
        .unwrap();

        outputs.push(res);
    }

    // For angle = 0, lines are horizontal: pixels in a row should be identical
    let row_0 = &outputs[0].data;
    for y in 0..h {
        let first_val = row_0[(y * w) * 4];
        for x in 1..w {
            assert_eq!(
                row_0[(y * w + x) * 4],
                first_val,
                "0 deg lines must be horizontal (constant along x) at y={y}"
            );
        }
    }

    // For angle = 90, lines are vertical: pixels in a column should be identical
    let col_90 = &outputs[3].data;
    for x in 0..w {
        let first_val = col_90[x * 4];
        for y in 1..h {
            assert_eq!(
                col_90[(y * w + x) * 4],
                first_val,
                "90 deg lines must be vertical (constant along y) at x={x}"
            );
        }
    }

    // Ensure 22.5 and 45 are distinct from horizontal/vertical
    assert_ne!(outputs[1].data, outputs[0].data);
    assert_ne!(outputs[2].data, outputs[0].data);
    assert_ne!(outputs[1].data, outputs[2].data);
}

#[test]
fn test_line_halftone_luminance_thickness_modulation() {
    let w = 32;
    let h = 32;
    let mut data = vec![255u8; w * h * 4];

    // Three horizontal bands: dark (30), mid (128), bright (230)
    for y in 0..h {
        let lum = if y < 10 {
            30u8
        } else if y < 20 {
            128u8
        } else {
            230u8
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
    // Vertical lines (angle = 90) crossing the horizontal bands
    let config = HalftoneConfig {
        frequency: 8.0,
        angle: 90.0,
        intensity: 1.0,
        min_radius: 0.0,
        max_radius: 0.5,
        phase: 0.0,
        ..Default::default()
    };

    let res = apply_line_halftone(
        &buf,
        &config,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Preserve,
        LuminanceModel::Bt601,
    )
    .unwrap();

    let mut dark_ink = 0;
    let mut mid_ink = 0;
    let mut bright_ink = 0;

    for y in 0..h {
        for x in 0..w {
            let idx = (y * w + x) * 4;
            if res.data[idx] == 0 {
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
fn test_line_halftone_max_thickness_behavior() {
    // Pure black image (L = 0) vs pure white image (L = 255)
    let w = 16;
    let h = 16;

    let black_buf = ImageBuffer::new(w as u32, h as u32, vec![0u8; w * h * 4]).unwrap();
    let white_buf = ImageBuffer::new(w as u32, h as u32, vec![255u8; w * h * 4]).unwrap();

    let config = HalftoneConfig {
        frequency: 8.0,
        angle: 0.0,
        intensity: 1.0,
        min_radius: 0.0,
        max_radius: 0.5, // 0.5 half-width covers 100% of cell
        phase: 0.0,
        ..Default::default()
    };

    let black_res = apply_line_halftone(
        &black_buf,
        &config,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Preserve,
        LuminanceModel::Bt601,
    )
    .unwrap();

    let white_res = apply_line_halftone(
        &white_buf,
        &config,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Preserve,
        LuminanceModel::Bt601,
    )
    .unwrap();

    // All pixels in black image must be ink (0)
    for px in black_res.data.chunks_exact(4) {
        assert_eq!(px[0], 0, "Black image must produce 100% ink coverage");
    }

    // All pixels in white image must be white (255)
    for px in white_res.data.chunks_exact(4) {
        assert_eq!(px[0], 255, "White image must produce 0% ink coverage");
    }
}

#[test]
fn test_line_halftone_phase_control() {
    let w = 32;
    let h = 32;
    let data = vec![128u8; w * h * 4];
    let buf = ImageBuffer::new(w as u32, h as u32, data).unwrap();

    let config_0 = HalftoneConfig {
        frequency: 8.0,
        angle: 0.0,
        phase: 0.0,
        ..Default::default()
    };
    let config_shifted = HalftoneConfig {
        frequency: 8.0,
        angle: 0.0,
        phase: 4.0, // Shift by half period
        ..Default::default()
    };

    let res_0 = apply_line_halftone(
        &buf,
        &config_0,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Preserve,
        LuminanceModel::Bt601,
    )
    .unwrap();

    let res_shifted = apply_line_halftone(
        &buf,
        &config_shifted,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Preserve,
        LuminanceModel::Bt601,
    )
    .unwrap();

    assert_ne!(res_0.data, res_shifted.data, "Phase shift must change pattern");

    // Shifting by exactly one full period (frequency = 8.0) must produce identical result
    let config_full_period = HalftoneConfig {
        frequency: 8.0,
        angle: 0.0,
        phase: 8.0,
        ..Default::default()
    };
    let res_full = apply_line_halftone(
        &buf,
        &config_full_period,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Preserve,
        LuminanceModel::Bt601,
    )
    .unwrap();

    assert_eq!(
        res_0.data, res_full.data,
        "Shifting by exactly 1 full period S must produce periodic identical output"
    );
}

#[test]
fn test_line_halftone_rectangular_dimensions() {
    let w = 97;
    let h = 53;
    let data = vec![120u8; w * h * 4];
    let buf = ImageBuffer::new(w as u32, h as u32, data).unwrap();

    let params = DitherParams {
        algorithm: Algorithm::HalftoneLine,
        levels: 2,
        halftone_config: Some(HalftoneConfig {
            frequency: 12.0,
            angle: 22.5,
            ..Default::default()
        }),
        ..Default::default()
    };

    let res = dither(&buf, &params).unwrap();
    assert_eq!(res.width, w as u32);
    assert_eq!(res.height, h as u32);
    assert_eq!(res.data.len(), w * h * 4);
}
