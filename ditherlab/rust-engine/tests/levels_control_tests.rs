use dither_engine::{
    dither, Algorithm, AlphaMode, ColorMode, DitherParams, HighDensityMonoConfig, ImageBuffer,
    LuminanceModel,
};

fn grayscale_ramp(width: u32, height: u32) -> ImageBuffer {
    let mut data = Vec::with_capacity(width as usize * height as usize * 4);
    for _ in 0..height {
        for x in 0..width {
            let value = ((x * 255) / (width - 1)) as u8;
            data.extend_from_slice(&[value, value, value, 255]);
        }
    }
    ImageBuffer::new(width, height, data).unwrap()
}

#[test]
fn generic_levels_change_grayscale_quantization() {
    let image = grayscale_ramp(64, 16);
    let render = |levels| {
        dither(
            &image,
            &DitherParams {
                algorithm: Algorithm::Bayer4x4,
                levels,
                color_mode: ColorMode::Tonal,
                ..Default::default()
            },
        )
        .unwrap()
    };

    assert_ne!(render(2).data, render(8).data);
}

#[test]
fn high_density_output_is_independent_of_generic_levels() {
    let image = grayscale_ramp(64, 64);
    let config = HighDensityMonoConfig::default();
    let render = |levels| {
        dither(
            &image,
            &DitherParams {
                algorithm: Algorithm::HighDensityMono,
                levels,
                hd_mono_config: Some(config.clone()),
                alpha_mode: AlphaMode::Preserve,
                luminance_model: LuminanceModel::Bt601,
                ..Default::default()
            },
        )
        .unwrap()
    };

    assert_eq!(render(2).data, render(64).data);
}

#[test]
fn indexed_retro_palette_output_is_independent_of_generic_levels() {
    let image = grayscale_ramp(64, 16);
    let palette = vec![[15, 56, 15], [48, 98, 48], [139, 172, 15], [155, 188, 15]];
    let render = |levels| {
        dither(
            &image,
            &DitherParams {
                algorithm: Algorithm::Bayer4x4,
                levels,
                palette: Some(palette.clone()),
                color_mode: ColorMode::Indexed,
                ..Default::default()
            },
        )
        .unwrap()
    };

    assert_eq!(render(2).data, render(64).data);
}
