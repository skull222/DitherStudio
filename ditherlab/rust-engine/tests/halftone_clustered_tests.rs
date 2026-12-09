use dither_engine::{
    apply_clustered_dot_halftone, dither, Algorithm, AlphaMode, DitherParams, HalftoneConfig,
    ImageBuffer, LuminanceModel, QuantizeMode,
};

#[test]
fn test_clustered_dot_monotonic_cluster_growth() {
    let w = 48;
    let h = 48;
    let mut data = vec![255u8; w * h * 4];

    // Three horizontal bands: dark (30), mid (128), bright (230)
    for y in 0..h {
        let lum = if y < 16 {
            30u8
        } else if y < 32 {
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
    let config = HalftoneConfig {
        frequency: 16.0,
        angle: 45.0,
        intensity: 1.0,
        ..Default::default()
    };

    let res = apply_clustered_dot_halftone(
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
                if y < 16 {
                    dark_ink += 1;
                } else if y < 32 {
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
fn test_clustered_dot_checkerboard_symmetry_at_mid_gray() {
    // At L = 128 (approx 50% luminance), the cosine spot function T = 0.5
    // produces an exact 50% ink / 50% white balanced checkerboard pattern.
    let w = 64;
    let h = 64;
    let data = vec![128u8; w * h * 4];
    let buf = ImageBuffer::new(w as u32, h as u32, data).unwrap();

    let config = HalftoneConfig {
        frequency: 16.0,
        angle: 0.0,
        intensity: 1.0,
        ..Default::default()
    };

    let res = apply_clustered_dot_halftone(
        &buf,
        &config,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Preserve,
        LuminanceModel::Bt601,
    )
    .unwrap();

    let ink_pixels = res.data.chunks_exact(4).filter(|px| px[0] == 0).count();
    let total_pixels = w * h;
    let ink_ratio = ink_pixels as f64 / total_pixels as f64;
    println!("Clustered dot debug: ink_pixels={ink_pixels}, total={total_pixels}, ratio={ink_ratio}");

    // For mid gray (~50%), in a discrete 16x16 1-bit grid, the boundary is 112-144 pixels (43.75% to 56.25%)
    assert!(
        ink_ratio >= 0.40 && ink_ratio <= 0.60,
        "At 50% luminance, clustered dot coverage must be balanced ~50%, got {ink_ratio:.3}"
    );
}

#[test]
fn test_clustered_dot_extreme_tones() {
    let w = 16;
    let h = 16;
    let black_buf = ImageBuffer::new(w as u32, h as u32, vec![0u8; w * h * 4]).unwrap();
    let white_buf = ImageBuffer::new(w as u32, h as u32, vec![255u8; w * h * 4]).unwrap();

    let config = HalftoneConfig {
        frequency: 8.0,
        angle: 45.0,
        intensity: 1.0,
        ..Default::default()
    };

    let black_res = apply_clustered_dot_halftone(
        &black_buf,
        &config,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Preserve,
        LuminanceModel::Bt601,
    )
    .unwrap();

    let white_res = apply_clustered_dot_halftone(
        &white_buf,
        &config,
        &QuantizeMode::Grayscale { levels: 2 },
        AlphaMode::Preserve,
        LuminanceModel::Bt601,
    )
    .unwrap();

    for px in black_res.data.chunks_exact(4) {
        assert_eq!(px[0], 0, "Black must produce 100% ink coverage");
    }

    for px in white_res.data.chunks_exact(4) {
        assert_eq!(px[0], 255, "White must produce 0% ink coverage");
    }
}

#[test]
fn test_clustered_dot_angles_rotation() {
    let w = 32;
    let h = 32;
    let data = vec![128u8; w * h * 4];
    let buf = ImageBuffer::new(w as u32, h as u32, data).unwrap();

    let angles = [0.0, 22.5, 45.0];
    let mut outputs = Vec::new();

    for &angle in &angles {
        let config = HalftoneConfig {
            frequency: 10.0,
            angle,
            ..Default::default()
        };
        let out = apply_clustered_dot_halftone(
            &buf,
            &config,
            &QuantizeMode::Grayscale { levels: 2 },
            AlphaMode::Preserve,
            LuminanceModel::Bt601,
        )
        .unwrap();
        outputs.push(out);
    }

    assert_ne!(outputs[0].data, outputs[1].data);
    assert_ne!(outputs[1].data, outputs[2].data);
    assert_ne!(outputs[0].data, outputs[2].data);
}

#[test]
fn test_clustered_dot_rectangular_dimensions() {
    let w = 103;
    let h = 67;
    let data = vec![140u8; w * h * 4];
    let buf = ImageBuffer::new(w as u32, h as u32, data).unwrap();

    let params = DitherParams {
        algorithm: Algorithm::HalftoneClustered,
        levels: 2,
        halftone_config: Some(HalftoneConfig {
            frequency: 14.0,
            angle: 30.0,
            ..Default::default()
        }),
        ..Default::default()
    };

    let res = dither(&buf, &params).unwrap();
    assert_eq!(res.width, w as u32);
    assert_eq!(res.height, h as u32);
    assert_eq!(res.data.len(), w * h * 4);
}

#[test]
fn test_clustered_dot_determinism() {
    let w = 32;
    let h = 32;
    let data = vec![110u8; w * h * 4];
    let buf = ImageBuffer::new(w as u32, h as u32, data).unwrap();

    let params = DitherParams {
        algorithm: Algorithm::HalftoneClustered,
        levels: 2,
        halftone_config: Some(HalftoneConfig {
            frequency: 12.0,
            angle: 45.0,
            intensity: 1.0,
            ..Default::default()
        }),
        ..Default::default()
    };

    let r1 = dither(&buf, &params).unwrap();
    let r2 = dither(&buf, &params).unwrap();

    assert_eq!(r1.data, r2.data, "Clustered Dot must be bit-exact deterministic");
}
