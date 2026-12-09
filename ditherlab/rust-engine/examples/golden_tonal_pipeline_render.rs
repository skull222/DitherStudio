use dither_engine::{dither, Algorithm, AlphaMode, ColorMode, DitherParams, ImageBuffer, LuminanceModel};
use serde::Deserialize;
use std::env;
use std::fs;
use std::time::Instant;

#[derive(Deserialize)]
struct RenderConfig {
    quantization_levels: u8,
    golden_tonal_config: dither_engine::GoldenTonalConfig,
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = env::args().collect();
    if args.len() != 4 {
        return Err(
            "usage: golden_tonal_pipeline_render <config.json> <input.raw> <output.raw>".into(),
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
        algorithm: Algorithm::GoldenTonal,
        levels: config.quantization_levels,
        color_mode: ColorMode::Tonal,
        alpha_mode: AlphaMode::Preserve,
        luminance_model: LuminanceModel::Bt601,
        pattern_scale: 1,
        golden_tonal_config: Some(config.golden_tonal_config),
        ..DitherParams::default()
    };

    let start = Instant::now();
    let output = dither(&input, &params)?;
    let elapsed_ms = start.elapsed().as_secs_f64() * 1000.0;
    fs::write(&args[3], output.data)?;
    println!("{elapsed_ms:.3}");
    Ok(())
}
