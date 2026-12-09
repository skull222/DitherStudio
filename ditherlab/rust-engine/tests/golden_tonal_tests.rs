use dither_engine::{
    dither, process_tauri_dither, Algorithm, AlphaMode, ColorMode, DitherParams,
    GoldenTonalConfig, GoldenTonalMode, ImageBuffer, LuminanceModel, Rgba, TauriAlgorithm,
    TauriDitherRequest,
};
use dither_engine::golden_tonal::GoldenTonal;

fn grayscale_ramp(width: u32) -> ImageBuffer {
    let mut data = Vec::with_capacity(width as usize * 4);
    for x in 0..width {
        let value = ((x as f64 / (width - 1) as f64) * 255.0).round() as u8;
        data.extend_from_slice(&[value, value, value, 255]);
    }
    ImageBuffer::new(width, 1, data).unwrap()
}

fn render_golden(image: &ImageBuffer, config: GoldenTonalConfig, levels: u8) -> ImageBuffer {
    dither(
        image,
        &DitherParams {
            algorithm: Algorithm::GoldenTonal,
            levels,
            golden_tonal_config: Some(config),
            ..Default::default()
        },
    )
    .unwrap()
}

fn max_neighbor_luminance_step(image: &ImageBuffer) -> f64 {
    image
        .data
        .chunks_exact(4)
        .collect::<Vec<_>>()
        .windows(2)
        .map(|pair| {
            let luminance = |pixel: &[u8]| {
                0.299 * pixel[0] as f64 + 0.587 * pixel[1] as f64 + 0.114 * pixel[2] as f64
            };
            (luminance(pair[0]) - luminance(pair[1])).abs()
        })
        .fold(0.0, f64::max)
}

#[test]
fn discrete_transition_width_reduces_threshold_jumps() {
    let image = grayscale_ramp(4096);
    let engine = GoldenTonal::new();
    let hard = GoldenTonalConfig {
        mode: GoldenTonalMode::Discrete,
        transition_width: 0.0,
        ..Default::default()
    };
    let smooth = GoldenTonalConfig {
        transition_width: 0.04,
        ..hard.clone()
    };
    let hard_output: Vec<u8> = image
        .data
        .chunks_exact(4)
        .flat_map(|pixel| {
            let result = engine
                .apply(Rgba::new(pixel[0], pixel[1], pixel[2], pixel[3]), &hard)
                .unwrap();
            [result.r, result.g, result.b, result.a]
        })
        .collect();
    let smooth_output: Vec<u8> = image
        .data
        .chunks_exact(4)
        .flat_map(|pixel| {
            let result = engine
                .apply(Rgba::new(pixel[0], pixel[1], pixel[2], pixel[3]), &smooth)
                .unwrap();
            [result.r, result.g, result.b, result.a]
        })
        .collect();

    let hard_image = ImageBuffer::new(image.width, image.height, hard_output).unwrap();
    let smooth_image = ImageBuffer::new(image.width, image.height, smooth_output).unwrap();
    assert!(max_neighbor_luminance_step(&hard_image) > 20.0);
    assert!(
        max_neighbor_luminance_step(&smooth_image) < max_neighbor_luminance_step(&hard_image) * 0.3
    );
}

#[test]
fn zero_transition_width_preserves_discrete_thresholds() {
    let engine = GoldenTonal::new();
    let config = GoldenTonalConfig {
        mode: GoldenTonalMode::Discrete,
        shadow_depth: 0.0,
        transition_width: 0.0,
        ..Default::default()
    };

    assert_eq!(
        engine.apply(Rgba::opaque(38, 38, 38), &config).unwrap(),
        Rgba::new(15, 13, 10, 255)
    );
    assert_eq!(
        engine.apply(Rgba::opaque(39, 39, 39), &config).unwrap(),
        Rgba::new(107, 74, 18, 255)
    );
}

#[test]
fn continuous_mode_keeps_legacy_output() {
    let engine = GoldenTonal::new();
    let config = GoldenTonalConfig::default();
    for value in 0..=255 {
        let pixel = Rgba::opaque(value, value, value);
        let actual = engine.apply(pixel, &config).unwrap();
        let base_lum = value as f64 / 255.0;
        let expected = if base_lum < config.shadow_depth {
            Rgba::new(15, 13, 10, 255)
        } else {
            let lum = ((base_lum - config.shadow_depth) / (1.0 - config.shadow_depth))
                .clamp(0.0, 1.0);
            let (from, to, amount) = if lum < 0.25 {
                ([15.0, 13.0, 10.0], [107.0, 74.0, 18.0], lum / 0.25)
            } else if lum < 0.5 {
                ([107.0, 74.0, 18.0], [184.0, 134.0, 11.0], (lum - 0.25) / 0.25)
            } else if lum < 0.75 {
                ([184.0, 134.0, 11.0], [212.0, 175.0, 55.0], (lum - 0.5) / 0.25)
            } else {
                ([212.0, 175.0, 55.0], [243.0, 215.0, 122.0], (lum - 0.75) / 0.25)
            };
            Rgba::new(
                (from[0] * (1.0 - amount) + to[0] * amount).round() as u8,
                (from[1] * (1.0 - amount) + to[1] * amount).round() as u8,
                (from[2] * (1.0 - amount) + to[2] * amount).round() as u8,
                255,
            )
        };
        assert_eq!(actual, expected, "continuous output changed at input {value}");
    }
}

#[test]
fn public_and_tauri_apis_propagate_golden_configuration() {
    let image = grayscale_ramp(256);
    for mode in [GoldenTonalMode::Continuous, GoldenTonalMode::Discrete] {
        let config = GoldenTonalConfig {
            mode,
            gamma: 1.2,
            contrast: 0.9,
            ink_density: 1.1,
            shadow_depth: 0.06,
            highlight_intensity: 1.4,
            metallic_response: 1.3,
            transition_width: 0.02,
        };
        let params = DitherParams {
            algorithm: Algorithm::GoldenTonal,
            golden_tonal_config: Some(config.clone()),
            ..Default::default()
        };
        let core_output = dither(&image, &params).unwrap();
        let request = TauriDitherRequest {
            width: image.width,
            height: image.height,
            rgba_data: image.data.clone(),
            algorithm: TauriAlgorithm::GoldenTonal,
            levels: 2,
            palette: None,
            color_mode: ColorMode::Tonal,
            alpha_mode: AlphaMode::Preserve,
            luminance_model: LuminanceModel::Bt601,
            adjustments: None,
            pattern_scale: 1,
            halftone_config: None,
            hd_mono_config: None,
            golden_tonal_config: Some(config),
            dither_strength: 1.0,
            serpentine: false,
            seed: None,
        };
        let tauri_output = process_tauri_dither(request).unwrap();
        assert_eq!(core_output.data, tauri_output.rgba_data, "{mode:?} output differs");
    }

    let legacy_default = dither(
        &image,
        &DitherParams {
            algorithm: Algorithm::GoldenTonal,
            ..Default::default()
        },
    )
    .unwrap();
    let discrete_configured = render_golden(
        &image,
        GoldenTonalConfig {
            mode: GoldenTonalMode::Discrete,
            gamma: 1.2,
            contrast: 0.9,
            ink_density: 1.1,
            shadow_depth: 0.06,
            highlight_intensity: 1.4,
            metallic_response: 1.3,
            transition_width: 0.02,
        },
        2,
    );
    assert_ne!(discrete_configured.data, legacy_default.data);
}

#[test]
fn invalid_configuration_is_rejected_and_old_json_uses_defaults() {
    let invalid = GoldenTonalConfig {
        gamma: f64::NAN,
        ..Default::default()
    };
    assert!(invalid.validate().is_err());
    assert!(GoldenTonal::new().apply(Rgba::white(), &invalid).is_err());

    let defaults: GoldenTonalConfig = serde_json::from_str(r#"{"mode":"discrete"}"#).unwrap();
    assert_eq!(defaults.mode, GoldenTonalMode::Discrete);
    assert_eq!(defaults.transition_width, 0.04);
    assert_eq!(defaults.gamma, 1.0);
}

#[test]
fn tauri_configuration_json_round_trips_every_golden_setting() {
    let config = GoldenTonalConfig {
        mode: GoldenTonalMode::Discrete,
        gamma: 1.2,
        contrast: 0.9,
        ink_density: 1.1,
        shadow_depth: 0.06,
        highlight_intensity: 1.4,
        metallic_response: 1.3,
        transition_width: 0.08,
    };
    let value = serde_json::json!({ "golden_tonal_config": config });
    let decoded: TauriDitherRequest = serde_json::from_value(serde_json::json!({
        "width": 1,
        "height": 1,
        "rgba_data": [128, 128, 128, 255],
        "algorithm": "golden-tonal",
        "golden_tonal_config": value["golden_tonal_config"]
    }))
    .unwrap();
    assert_eq!(decoded.golden_tonal_config, Some(config));
}

#[test]
fn generic_levels_do_not_change_golden_tonal_output() {
    let image = grayscale_ramp(256);
    for mode in [GoldenTonalMode::Continuous, GoldenTonalMode::Discrete] {
        let config = GoldenTonalConfig {
            mode,
            ..Default::default()
        };
        let baseline = render_golden(&image, config.clone(), 2);
        for levels in [4, 8, 16, 32, 64] {
            assert_eq!(
                render_golden(&image, config.clone(), levels).data,
                baseline.data,
                "Golden Tonal output changed at {levels} levels in {mode:?} mode"
            );
        }
    }
}

#[test]
fn each_active_golden_control_changes_public_api_output() {
    let image = grayscale_ramp(256);
    let continuous = GoldenTonalConfig::default();
    let baseline = render_golden(&image, continuous.clone(), 2);
    let continuous_variants = [
        GoldenTonalConfig {
            gamma: 0.8,
            ..continuous.clone()
        },
        GoldenTonalConfig {
            contrast: 1.2,
            ..continuous.clone()
        },
        GoldenTonalConfig {
            ink_density: 0.85,
            ..continuous.clone()
        },
        GoldenTonalConfig {
            shadow_depth: 0.18,
            ..continuous.clone()
        },
        GoldenTonalConfig {
            highlight_intensity: 1.2,
            ..continuous.clone()
        },
        GoldenTonalConfig {
            metallic_response: 1.3,
            ..continuous.clone()
        },
    ];
    for variant in continuous_variants {
        assert_ne!(render_golden(&image, variant, 2).data, baseline.data);
    }

    let discrete = GoldenTonalConfig {
        mode: GoldenTonalMode::Discrete,
        ..Default::default()
    };
    let discrete_baseline = render_golden(&image, discrete.clone(), 2);
    for variant in [
        GoldenTonalConfig {
            mode: GoldenTonalMode::Continuous,
            ..discrete.clone()
        },
        GoldenTonalConfig {
            gamma: 0.8,
            ..discrete.clone()
        },
        GoldenTonalConfig {
            contrast: 1.2,
            ..discrete.clone()
        },
        GoldenTonalConfig {
            ink_density: 0.85,
            ..discrete.clone()
        },
        GoldenTonalConfig {
            shadow_depth: 0.18,
            ..discrete.clone()
        },
        GoldenTonalConfig {
            metallic_response: 1.3,
            ..discrete.clone()
        },
        GoldenTonalConfig {
            transition_width: 0.0,
            ..discrete.clone()
        },
    ] {
        assert_ne!(render_golden(&image, variant, 2).data, discrete_baseline.data);
    }
}
