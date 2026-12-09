use dither_engine::{
    dither, Algorithm, AlphaMode, ColorMode, DitherParams, HalftoneConfig, HalftoneDotShape,
    HalftoneType, ImageBuffer, LuminanceModel,
};
use serde::Deserialize;
use std::env;
use std::fs;
use std::time::Instant;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RenderConfig {
    frequency: f64,
    angle: f64,
    intensity: f64,
    dot_shape: HalftoneDotShape,
    aspect_ratio: f64,
    min_radius: f64,
    max_radius: f64,
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = env::args().collect();
    if args.len() != 4 {
        return Err(
            "usage: halftone_pipeline_render <config.json> <input.raw> <output.raw>".into(),
        );
    }

    let config: RenderConfig = serde_json::from_slice(&fs::read(&args[1])?)?;
    let bytes = fs::read(&args[2])?;
    if bytes.len() < 8 {
        return Err("input.raw must contain an 8-byte width/height header".into());
    }
    let width = u32::from_le_bytes(bytes[0..4].try_into()?);
    let height = u32::from_le_bytes(bytes[4..8].try_into()?);
    let input = ImageBuffer::new(width, height, bytes[8..].to_vec())?;
    let params = DitherParams {
        algorithm: Algorithm::HalftoneDot,
        levels: 2,
        color_mode: ColorMode::Mono,
        alpha_mode: AlphaMode::Preserve,
        luminance_model: LuminanceModel::Bt601,
        halftone_config: Some(HalftoneConfig {
            halftone_type: HalftoneType::Dot,
            frequency: config.frequency,
            angle: config.angle,
            intensity: config.intensity,
            dot_shape: config.dot_shape,
            aspect_ratio: config.aspect_ratio,
            min_radius: config.min_radius,
            max_radius: config.max_radius,
            ..Default::default()
        }),
        ..Default::default()
    };

    let start = Instant::now();
    let output = dither(&input, &params)?;
    let elapsed_ms = start.elapsed().as_secs_f64() * 1000.0;
    fs::write(&args[3], output.data)?;
    println!("{elapsed_ms:.3}");
    Ok(())
}
