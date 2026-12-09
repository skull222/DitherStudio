use dither_engine::{
    dither, process_tauri_dither, Algorithm, AlphaMode, ColorMode, DitherParams, ImageBuffer,
    LuminanceModel, TauriAlgorithm, TauriDitherRequest,
};

fn image() -> ImageBuffer {
    let mut data = Vec::new();
    for value in [12, 54, 98, 143, 187, 231, 76, 165, 119] {
        data.extend_from_slice(&[value, value, value, 255]);
    }
    ImageBuffer::new(3, 3, data).unwrap()
}

#[test]
fn tauri_dispatch_matches_core_for_all_new_diffusion_algorithms() {
    for (algorithm, tauri_algorithm) in [
        (Algorithm::JarvisJudiceNinke, TauriAlgorithm::JarvisJudiceNinke),
        (Algorithm::Sierra2, TauriAlgorithm::Sierra2),
        (Algorithm::StevensonArce, TauriAlgorithm::StevensonArce),
    ] {
        let input = image();
        let params = DitherParams {
            algorithm,
            levels: 2,
            color_mode: ColorMode::Mono,
            dither_strength: 0.65,
            serpentine: true,
            seed: Some(42),
            ..Default::default()
        };
        let core = dither(&input, &params).unwrap();
        let tauri = process_tauri_dither(TauriDitherRequest {
            width: input.width,
            height: input.height,
            rgba_data: input.data,
            algorithm: tauri_algorithm,
            levels: 2,
            palette: None,
            color_mode: ColorMode::Mono,
            alpha_mode: AlphaMode::Preserve,
            luminance_model: LuminanceModel::Bt601,
            adjustments: None,
            pattern_scale: 1,
            halftone_config: None,
            hd_mono_config: None,
            golden_tonal_config: None,
            dither_strength: 0.65,
            serpentine: true,
            seed: Some(42),
        })
        .unwrap();

        assert_eq!(core.data, tauri.rgba_data, "{tauri_algorithm:?} diverged from core");
    }
}
