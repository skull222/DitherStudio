use dither_engine::{apply_golden_tonal, AlphaMode, GoldenTonalConfig, ImageBuffer};
use std::env;
use std::fs;
use std::time::Instant;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = env::args().collect();
    if args.len() != 4 {
        return Err("usage: golden_tonal_render <config.json> <input.raw> <output.raw>".into());
    }

    let config: GoldenTonalConfig = serde_json::from_slice(&fs::read(&args[1])?)?;
    let bytes = fs::read(&args[2])?;
    if bytes.len() < 8 {
        return Err("input.raw must contain an 8-byte width/height header".into());
    }
    let width = u32::from_le_bytes(bytes[0..4].try_into()?);
    let height = u32::from_le_bytes(bytes[4..8].try_into()?);
    let input = ImageBuffer::new(width, height, bytes[8..].to_vec())?;
    let start = Instant::now();
    let output = apply_golden_tonal(&input, &config, AlphaMode::Preserve)?;
    let elapsed_ms = start.elapsed().as_secs_f64() * 1000.0;
    fs::write(&args[3], output.data)?;
    println!("{elapsed_ms:.3}");
    Ok(())
}
