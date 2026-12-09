use crate::buffer::ImageBuffer;
use crate::color::{AlphaMode, LuminanceModel};
use crate::error::DitherError;
use crate::quantize::{find_nearest_palette_color, quantize_scalar, ColorMode, QuantizeMode};
use serde::{Deserialize, Serialize};

/// Error diffusion algorithm selection.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ErrorDiffusionKind {
    FloydSteinberg,
    Atkinson,
    JarvisJudiceNinke,
    Sierra2,
    StevensonArce,
    SierraLite,
    Burkes,
    Stucki,
}

/// Configuration for error diffusion dithering.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ErrorDiffusionConfig {
    pub kind: ErrorDiffusionKind,
    pub quantize: QuantizeMode,
    pub color_mode: ColorMode,
    pub alpha_mode: AlphaMode,
    pub luminance_model: LuminanceModel,
    #[serde(default = "default_dither_strength")]
    pub dither_strength: f32,
    #[serde(default)]
    pub serpentine: bool,
}

fn default_dither_strength() -> f32 {
    1.0
}

impl Default for ErrorDiffusionConfig {
    fn default() -> Self {
        Self {
            kind: ErrorDiffusionKind::FloydSteinberg,
            quantize: QuantizeMode::Grayscale { levels: 2 },
            color_mode: ColorMode::Mono,
            alpha_mode: AlphaMode::Preserve,
            luminance_model: LuminanceModel::Bt601,
            dither_strength: 1.0,
            serpentine: false,
        }
    }
}

/// Apply Floyd-Steinberg or Atkinson error diffusion to an ImageBuffer.
pub fn apply_error_diffusion(
    input: &ImageBuffer,
    config: &ErrorDiffusionConfig,
) -> Result<ImageBuffer, DitherError> {
    input.validate()?;
    crate::quantize::validate_quantize(&config.quantize)?;

    let w = input.width as usize;
    let h = input.height as usize;
    let mut out = vec![0u8; w * h * 4];

    match (&config.quantize, config.color_mode) {
        // --- Grayscale / Mono error diffusion ---
        (QuantizeMode::Grayscale { levels }, ColorMode::Mono | ColorMode::Tonal | ColorMode::Indexed) => {
            // Pre-allocate single luminance error buffer (allocated ONCE)
            let mut err_buf = vec![0.0f32; w * h];
            for y in 0..h {
                for step in 0..w {
                    let x = if config.serpentine && y % 2 == 1 { w - 1 - step } else { step };
                    let idx = (y * w + x) * 4;
                    let r = input.data[idx] as f32;
                    let g = input.data[idx + 1] as f32;
                    let b = input.data[idx + 2] as f32;
                    err_buf[y * w + x] = config.luminance_model.calculate_f32(r, g, b);
                }
            }

            for y in 0..h {
                for step in 0..w {
                    let x = if config.serpentine && y % 2 == 1 { w - 1 - step } else { step };
                    let p_idx = y * w + x;
                    let o_idx = p_idx * 4;
                    let a_in = input.data[o_idx + 3];

                    // Handle transparency mask
                    if let AlphaMode::Mask { threshold } = config.alpha_mode {
                        if a_in < threshold {
                            out[o_idx] = 0;
                            out[o_idx + 1] = 0;
                            out[o_idx + 2] = 0;
                            out[o_idx + 3] = a_in;
                            continue;
                        }
                    }

                    let old_val = err_buf[p_idx];
                    let new_val = quantize_scalar(old_val, *levels);
                    let err = old_val - (new_val as f32);

                    out[o_idx] = new_val;
                    out[o_idx + 1] = new_val;
                    out[o_idx + 2] = new_val;
                    out[o_idx + 3] = match config.alpha_mode {
                        AlphaMode::Preserve => a_in,
                        AlphaMode::Mask { .. } => a_in,
                        AlphaMode::Opaque => 255,
                    };

                    let str = config.dither_strength.clamp(0.0, 1.0);
                    distribute_error(&mut err_buf, x, y, w, h, err, config.kind, str);
                }
            }
        }

        // --- Per-channel RGB error diffusion ---
        (QuantizeMode::Grayscale { levels }, ColorMode::Rgb) => {
            let mut err_r = vec![0.0f32; w * h];
            let mut err_g = vec![0.0f32; w * h];
            let mut err_b = vec![0.0f32; w * h];

            for y in 0..h {
                for step in 0..w {
                    let x = if config.serpentine && y % 2 == 1 { w - 1 - step } else { step };
                    let idx = (y * w + x) * 4;
                    err_r[y * w + x] = input.data[idx] as f32;
                    err_g[y * w + x] = input.data[idx + 1] as f32;
                    err_b[y * w + x] = input.data[idx + 2] as f32;
                }
            }

            for y in 0..h {
                for x in 0..w {
                    let p_idx = y * w + x;
                    let o_idx = p_idx * 4;
                    let a_in = input.data[o_idx + 3];

                    if let AlphaMode::Mask { threshold } = config.alpha_mode {
                        if a_in < threshold {
                            out[o_idx] = 0;
                            out[o_idx + 1] = 0;
                            out[o_idx + 2] = 0;
                            out[o_idx + 3] = a_in;
                            continue;
                        }
                    }

                    let qr = quantize_scalar(err_r[p_idx], *levels);
                    let qg = quantize_scalar(err_g[p_idx], *levels);
                    let qb = quantize_scalar(err_b[p_idx], *levels);

                    let er = err_r[p_idx] - (qr as f32);
                    let eg = err_g[p_idx] - (qg as f32);
                    let eb = err_b[p_idx] - (qb as f32);

                    out[o_idx] = qr;
                    out[o_idx + 1] = qg;
                    out[o_idx + 2] = qb;
                    out[o_idx + 3] = match config.alpha_mode {
                        AlphaMode::Preserve => a_in,
                        AlphaMode::Mask { .. } => a_in,
                        AlphaMode::Opaque => 255,
                    };

                    let str = config.dither_strength.clamp(0.0, 1.0);
                    distribute_error(&mut err_r, x, y, w, h, er, config.kind, str);
                    distribute_error(&mut err_g, x, y, w, h, eg, config.kind, str);
                    distribute_error(&mut err_b, x, y, w, h, eb, config.kind, str);
                }
            }
        }

        // --- Palette error diffusion ---
        (QuantizeMode::Palette { colors }, _) => {
            let mut err_r = vec![0.0f32; w * h];
            let mut err_g = vec![0.0f32; w * h];
            let mut err_b = vec![0.0f32; w * h];

            for y in 0..h {
                for x in 0..w {
                    let idx = (y * w + x) * 4;
                    err_r[y * w + x] = input.data[idx] as f32;
                    err_g[y * w + x] = input.data[idx + 1] as f32;
                    err_b[y * w + x] = input.data[idx + 2] as f32;
                }
            }

            for y in 0..h {
                for x in 0..w {
                    let p_idx = y * w + x;
                    let o_idx = p_idx * 4;
                    let a_in = input.data[o_idx + 3];

                    if let AlphaMode::Mask { threshold } = config.alpha_mode {
                        if a_in < threshold {
                            out[o_idx] = 0;
                            out[o_idx + 1] = 0;
                            out[o_idx + 2] = 0;
                            out[o_idx + 3] = a_in;
                            continue;
                        }
                    }

                    let cur_r = err_r[p_idx];
                    let cur_g = err_g[p_idx];
                    let cur_b = err_b[p_idx];

                    let [qr, qg, qb] = find_nearest_palette_color(cur_r, cur_g, cur_b, colors);

                    let er = cur_r - (qr as f32);
                    let eg = cur_g - (qg as f32);
                    let eb = cur_b - (qb as f32);

                    out[o_idx] = qr;
                    out[o_idx + 1] = qg;
                    out[o_idx + 2] = qb;
                    out[o_idx + 3] = match config.alpha_mode {
                        AlphaMode::Preserve => a_in,
                        AlphaMode::Mask { .. } => a_in,
                        AlphaMode::Opaque => 255,
                    };

                    let str = config.dither_strength.clamp(0.0, 1.0);
                    distribute_error(&mut err_r, x, y, w, h, er, config.kind, str);
                    distribute_error(&mut err_g, x, y, w, h, eg, config.kind, str);
                    distribute_error(&mut err_b, x, y, w, h, eb, config.kind, str);
                }
            }
        }
    }

    Ok(ImageBuffer {
        width: input.width,
        height: input.height,
        data: out,
    })
}

#[inline(always)]
fn distribute_error(
    buf: &mut [f32],
    x: usize,
    y: usize,
    w: usize,
    h: usize,
    err: f32,
    kind: ErrorDiffusionKind,
    strength: f32,
) {
    let effective_err = err * strength;
    match kind {
        ErrorDiffusionKind::FloydSteinberg => {
            // Kernel: [- * 7; 3 5 1] / 16
            let factor = effective_err / 16.0;
            if x + 1 < w {
                buf[y * w + (x + 1)] += factor * 7.0;
            }
            if y + 1 < h {
                let next_row = (y + 1) * w;
                if x > 0 {
                    buf[next_row + (x - 1)] += factor * 3.0;
                }
                buf[next_row + x] += factor * 5.0;
                if x + 1 < w {
                    buf[next_row + (x + 1)] += factor * 1.0;
                }
            }
        }
        ErrorDiffusionKind::Atkinson => {
            let part = effective_err / 8.0;
            if x + 1 < w {
                buf[y * w + (x + 1)] += part;
            }
            if x + 2 < w {
                buf[y * w + (x + 2)] += part;
            }
            if y + 1 < h {
                let r1 = (y + 1) * w;
                if x > 0 {
                    buf[r1 + (x - 1)] += part;
                }
                buf[r1 + x] += part;
                if x + 1 < w {
                    buf[r1 + (x + 1)] += part;
                }
            }
            if y + 2 < h {
                buf[(y + 2) * w + x] += part;
            }
        }
        ErrorDiffusionKind::JarvisJudiceNinke => distribute_kernel(buf,x,y,w,h,effective_err,&[(1,0,7),(2,0,5),(-2,1,3),(-1,1,5),(0,1,7),(1,1,5),(2,1,3),(-2,2,1),(-1,2,3),(0,2,5),(1,2,3),(2,2,1)],48.0),
        ErrorDiffusionKind::Sierra2 => distribute_kernel(buf,x,y,w,h,effective_err,&[(1,0,4),(2,0,3),(-2,1,1),(-1,1,2),(0,1,3),(1,1,2),(2,1,1)],16.0),
        ErrorDiffusionKind::SierraLite => distribute_kernel(buf,x,y,w,h,effective_err,&[(1,0,2),(-1,1,1),(0,1,1)],4.0),
        ErrorDiffusionKind::Burkes => distribute_kernel(buf,x,y,w,h,effective_err,&[(1,0,8),(2,0,4),(-2,1,2),(-1,1,4),(0,1,8),(1,1,4),(2,1,2)],32.0),
        ErrorDiffusionKind::Stucki => distribute_kernel(buf,x,y,w,h,effective_err,&[(1,0,8),(2,0,4),(-2,1,2),(-1,1,4),(0,1,8),(1,1,4),(2,1,2),(-2,2,1),(-1,2,2),(0,2,4),(1,2,2),(2,2,1)],42.0),
        ErrorDiffusionKind::StevensonArce => distribute_kernel(buf,x,y,w,h,effective_err,&[(2,0,32),(3,0,42),(-2,1,12),(-1,1,26),(0,1,30),(1,1,26),(2,1,12),(-3,2,5),(-2,2,12),(-1,2,16),(0,2,12),(1,2,16),(2,2,12),(3,2,5)],200.0),
    }
}

fn distribute_kernel(buf: &mut [f32], x: usize, y: usize, w: usize, h: usize, err: f32, taps: &[(i32,i32,i32)], divisor: f32) {
    for &(dx,dy,weight) in taps {
        let nx=x as i32+dx; let ny=y as i32+dy;
        if nx>=0 && ny>=0 && (nx as usize)<w && (ny as usize)<h { buf[ny as usize*w+nx as usize] += err*(weight as f32)/divisor; }
    }
}
