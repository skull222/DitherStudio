/**
 * Perceptual colorimetry utilities: IEC 61966-2-1 sRGB <-> Linear RGB
 * and OKLab perceptual color space for accurate blending, palette matching,
 * and tonal/chromatic adjustments.
 */

export type OklabColor = [number, number, number];

// Precomputed 8-bit sRGB [0..255] -> Linear RGB [0..1] LUT
const SRGB_TO_LINEAR_LUT = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_TO_LINEAR_LUT[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Convert an 8-bit sRGB channel [0..255] to linear light [0..1]. */
export function srgbToLinear(channel8: number): number {
  const idx = channel8 <= 0 ? 0 : channel8 >= 255 ? 255 : channel8 | 0;
  if (idx === channel8) return SRGB_TO_LINEAR_LUT[idx];
  const c = Math.max(0, Math.min(1, channel8 / 255));
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Convert a linear light channel [0..1] to 8-bit sRGB [0..255]. */
export function linearToSrgb(linear: number): number {
  const c = linear <= 0 ? 0 : linear >= 1 ? 1 : linear;
  const srgb = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(srgb * 255)));
}

/** Convert 8-bit sRGB [0..255] to OKLab (L in [0..1], a, b). */
export function rgbToOklab(r: number, g: number, b: number): OklabColor {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
  const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
  const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;

  const l_ = Math.cbrt(Math.max(0, l));
  const m_ = Math.cbrt(Math.max(0, m));
  const s_ = Math.cbrt(Math.max(0, s));

  return [
    0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  ];
}

/** Squared Euclidean distance in OKLab space (perceptually uniform). */
export function oklabDistanceSq(a: OklabColor, b: OklabColor): number {
  const dL = a[0] - b[0];
  const da = a[1] - b[1];
  const db = a[2] - b[2];
  return dL * dL + da * da + db * db;
}

/** Precompute OKLab coordinates for a palette to avoid redundant conversions per pixel. */
export function buildPaletteOklab(palette: [number, number, number][]): OklabColor[] {
  return palette.map(([r, g, b]) => rgbToOklab(r, g, b));
}

/** Find the perceptually nearest palette color using OKLab distance. */
export function findNearestPaletteColorOklab(
  r: number,
  g: number,
  b: number,
  palette: [number, number, number][],
  paletteLab?: OklabColor[]
): [number, number, number] {
  if (palette.length === 0) return [0, 0, 0];
  const targetLab = rgbToOklab(r, g, b);
  let bestDist = Infinity;
  let bestColor = palette[0];

  for (let i = 0; i < palette.length; i++) {
    const colLab = paletteLab ? paletteLab[i] : rgbToOklab(palette[i][0], palette[i][1], palette[i][2]);
    const dist = oklabDistanceSq(targetLab, colLab);
    if (dist < bestDist) {
      bestDist = dist;
      bestColor = palette[i];
      if (dist === 0) break;
    }
  }

  return bestColor;
}

/**
 * Blend two sRGB colors in linear light space: (1 - t) * colorA + t * colorB.
 * Avoids gamma-space darkening and hue shifts on anti-aliased halftone edges.
 */
export function blendLinearRgb(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
  t: number
): [number, number, number] {
  const clamped = t <= 0 ? 0 : t >= 1 ? 1 : t;
  const inv = 1 - clamped;
  const r = srgbToLinear(r1) * inv + srgbToLinear(r2) * clamped;
  const g = srgbToLinear(g1) * inv + srgbToLinear(g2) * clamped;
  const b = srgbToLinear(b1) * inv + srgbToLinear(b2) * clamped;
  return [linearToSrgb(r), linearToSrgb(g), linearToSrgb(b)];
}

/**
 * Subtractive halftone coverage blending in linear light.
 * Computes an ink color whose spatial average with white paper at `coverage`
 * reproduces the input pixel's linear color & chromaticity without washing out
 * bright saturated colors or muddying midtones.
 */
export function applyLinearColoredCoverage(
  r: number,
  g: number,
  b: number,
  coverage: number
): [number, number, number] {
  const cov = coverage <= 0 ? 0 : coverage >= 1 ? 1 : coverage;
  if (cov === 0) return [255, 255, 255];
  if (cov === 1) return [r, g, b];

  const bg = 1 - cov;
  return [
    linearToSrgb(bg + srgbToLinear(r) * cov),
    linearToSrgb(bg + srgbToLinear(g) * cov),
    linearToSrgb(bg + srgbToLinear(b) * cov),
  ];
}

/**
 * Luminance-preserving warm/cool color temperature shift in linear light.
 * `temperature` is in [-100, 100].
 */
export function adjustTemperatureLinear(
  r: number,
  g: number,
  b: number,
  temperature: number
): [number, number, number] {
  if (temperature === 0) return [r, g, b];
  const t = Math.max(-100, Math.min(100, temperature)) / 100;
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  // Warm (+t) boosts red, gently nudges green, attenuates blue; Cool (-t) does the opposite.
  // Weights keep BT.709 linear luminance nearly invariant.
  const rGain = 1 + t * 0.28;
  const gGain = 1 + t * 0.02;
  const bGain = 1 - t * 0.34;

  const origLuma = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  const nr = Math.max(0, lr * rGain);
  const ng = Math.max(0, lg * gGain);
  const nb = Math.max(0, lb * bGain);
  const newLuma = 0.2126 * nr + 0.7152 * ng + 0.0722 * nb;
  const lumaScale = newLuma > 1e-6 ? origLuma / newLuma : 1;

  return [
    linearToSrgb(nr * lumaScale),
    linearToSrgb(ng * lumaScale),
    linearToSrgb(nb * lumaScale),
  ];
}

/**
 * Linear-light saturation adjustment preserving perceived BT.709 luminance.
 * `saturation` is in [-100, 100].
 */
export function adjustSaturationLinear(
  r: number,
  g: number,
  b: number,
  saturation: number
): [number, number, number] {
  if (saturation === 0) return [r, g, b];
  const satFactor = Math.max(0, 1 + saturation / 100);
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);
  const luma = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;

  return [
    linearToSrgb(luma + (lr - luma) * satFactor),
    linearToSrgb(luma + (lg - luma) * satFactor),
    linearToSrgb(luma + (lb - luma) * satFactor),
  ];
}
