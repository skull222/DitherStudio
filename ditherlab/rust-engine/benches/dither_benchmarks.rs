use dither_engine::{
    dither, Algorithm, ColorMode, DitherParams, ImageBuffer, Palette,
};
use std::time::Instant;

fn generate_test_image(width: u32, height: u32) -> ImageBuffer {
    let mut data = Vec::with_capacity((width * height * 4) as usize);
    for y in 0..height {
        for x in 0..width {
            let r = ((x as f32 / width as f32) * 255.0) as u8;
            let g = ((y as f32 / height as f32) * 255.0) as u8;
            let b = (((x + y) as f32 / (width + height) as f32) * 255.0) as u8;
            data.push(r);
            data.push(g);
            data.push(b);
            data.push(255);
        }
    }
    ImageBuffer::new(width, height, data).unwrap()
}

fn benchmark_scenario(
    name: &str,
    width: u32,
    height: u32,
    algo: Algorithm,
    palette: Option<Vec<[u8; 3]>>,
    color_mode: ColorMode,
    iterations: u32,
) {
    let img = generate_test_image(width, height);
    let params = DitherParams {
        algorithm: algo,
        levels: 2,
        palette,
        color_mode,
        ..Default::default()
    };

    // Warm up
    let _ = dither(&img, &params).unwrap();

    let start = Instant::now();
    for _ in 0..iterations {
        let _ = dither(&img, &params).unwrap();
    }
    let elapsed = start.elapsed();
    let avg_ms = (elapsed.as_secs_f64() * 1000.0) / (iterations as f64);
    let megapixels = (width as f64 * height as f64) / 1_000_000.0;
    let throughput_mp_s = megapixels / (avg_ms / 1000.0);

    println!(
        "| {:<18} | {:>9} | {:>9.3} ms | {:>8.2} MP/s |",
        format!("{} ({})", name, algo_name(algo)),
        format!("{}x{}", width, height),
        avg_ms,
        throughput_mp_s
    );
}

fn algo_name(algo: Algorithm) -> &'static str {
    match algo {
        Algorithm::FloydSteinberg => "FS",
        Algorithm::Atkinson => "Atkinson",
        Algorithm::Bayer8x8 => "Bayer8x8",
        Algorithm::Bayer4x4 => "Bayer4x4",
        Algorithm::Bayer2x2 => "Bayer2x2",
        Algorithm::Bayer16x16 => "Bayer16x16",
        Algorithm::Threshold => "Threshold",
        Algorithm::HalftoneDot => "HalftoneDot",
        Algorithm::HalftoneLine => "HalftoneLine",
        Algorithm::HalftoneClustered => "HalftoneClustered",
        Algorithm::HighDensityMono => "HighDensityMono",
        Algorithm::GoldenTonal => "GoldenTonal",
    }
}

fn main() {
    println!("\n==========================================================================");
    println!(" DitherLab Rust Core — Performance Benchmark Report");
    println!("==========================================================================");
    println!("| Scenario           | Resolution|    Latency | Throughput |");
    println!("|--------------------|-----------|------------|------------|");

    let resolutions = [
        (64, 64, 50),
        (256, 256, 20),
        (1024, 1024, 5),
        (1920, 1080, 3),
    ];

    for (w, h, iters) in resolutions {
        benchmark_scenario("Bayer Ordered", w, h, Algorithm::Bayer8x8, None, ColorMode::Mono, iters);
        benchmark_scenario("Floyd-Steinberg", w, h, Algorithm::FloydSteinberg, None, ColorMode::Mono, iters);
        benchmark_scenario("Atkinson", w, h, Algorithm::Atkinson, None, ColorMode::Mono, iters);
        benchmark_scenario(
            "GameBoy Palette",
            w,
            h,
            Algorithm::FloydSteinberg,
            Some(Palette::gameboy()),
            ColorMode::Indexed,
            iters,
        );
    }
    println!("==========================================================================\n");
}
