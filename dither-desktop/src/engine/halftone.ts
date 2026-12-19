import type {
  HalftoneConfig,
  AlphaConfig,
  LuminanceModel,
  ColorMode,
} from '../types';
import { calculateLuminance } from './dither-algorithms';
import {
  resolveDocumentDpi,
  resolveHalftoneCellSizePx,
} from './print-geometry';

export interface ProcessHalftoneOptions {
  width: number;
  height: number;
  preprocessed: Uint8Array;
  config: HalftoneConfig;
  colorMode: ColorMode;
  levels: number;
  palette?: [number, number, number][];
  alphaConfig: AlphaConfig;
  luminanceModel: LuminanceModel;
}

function applyColoredCoverage(
  r: number,
  g: number,
  b: number,
  coverage: number
): [number, number, number] {
  const background = 1 - coverage;
  return [
    Math.round(255 * background + r * coverage),
    Math.round(255 * background + g * coverage),
    Math.round(255 * background + b * coverage),
  ];
}

function quantizeGrayCoverage(coverage: number, levels: number): number {
  const value = (1 - coverage) * 255;
  const step = 255 / (levels - 1);
  return Math.max(0, Math.min(255, Math.round(Math.round(value / step) * step)));
}

function dotCellCoverage(radius: number): number {
  if (radius <= 0.5) {
    return Math.max(0, Math.min(1, Math.PI * radius * radius));
  }
  if (radius >= Math.SQRT1_2) return 1;

  const cornerX = Math.sqrt(radius * radius - 0.25);
  const primitive = (x: number) =>
    0.5 *
    (x * Math.sqrt(radius * radius - x * x) +
      radius * radius * Math.asin(x / radius));
  return Math.max(
    0,
    Math.min(1, 2 * cornerX + 4 * (primitive(0.5) - primitive(cornerX)))
  );
}

function radiusForDotCoverage(
  coverage: number,
  minRadius: number,
  maxRadius: number
): number {
  const minCoverage = dotCellCoverage(minRadius);
  const maxCoverage = dotCellCoverage(maxRadius);
  if (coverage <= minCoverage) return minRadius;
  if (coverage >= maxCoverage) return maxRadius;

  let low = minRadius;
  let high = maxRadius;
  for (let iteration = 0; iteration < 16; iteration++) {
    const mid = (low + high) * 0.5;
    if (dotCellCoverage(mid) < coverage) low = mid;
    else high = mid;
  }
  return (low + high) * 0.5;
}

function buildDotRadiusLut(minRadius: number, maxRadius: number): number[] {
  const minCoverage = dotCellCoverage(minRadius);
  const maxCoverage = dotCellCoverage(maxRadius);
  return Array.from({ length: 256 }, (_, index) => {
    const darkness = index / 255;
    const coverage = minCoverage + darkness * (maxCoverage - minCoverage);
    return radiusForDotCoverage(coverage, minRadius, maxRadius);
  });
}

function hashNoise(x: number, y: number, seed: number): number {
  let value = Math.imul(Math.floor(x) + seed * 1013, 0x45d9f3b);
  value ^= Math.imul(Math.floor(y) - seed * 1619, 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

function dotGainMultiplier(config: HalftoneConfig): number {
  const gain = Math.max(0, Math.min(100, config.dotGain ?? 0));
  return Math.sqrt(1 + gain / 100);
}

function pointRadiusPx(config: HalftoneConfig, cellSize: number, maxRadius: number): number {
  const geometricRadius = cellSize * maxRadius;
  const diameterMm = config.dotDiameterMm;
  if (typeof diameterMm !== 'number' || !Number.isFinite(diameterMm) || diameterMm <= 0) {
    return geometricRadius;
  }
  const physicalRadius = (diameterMm * resolveDocumentDpi(config)) / 25.4 / 2;
  return Math.min(geometricRadius, physicalRadius);
}

function cellJitter(
  cellX: number,
  cellY: number,
  cellSize: number,
  config: HalftoneConfig,
  axis: number
): number {
  const amount = Math.max(0, Math.min(50, config.jitter ?? 0)) / 100;
  if (amount === 0) return 0;
  const seed = config.seed ?? 0;
  return (hashNoise(cellX + axis * 37, cellY - axis * 71, seed) * 2 - 1) * cellSize * amount;
}

function paletteInkAndPaper(
  palette: [number, number, number][] | undefined,
  luminanceModel: LuminanceModel
<<<<<<< HEAD
): { ink: [number, number, number]; paper: [number, number, number] } {
  let ink: [number, number, number] = [0, 0, 0];
  let paper: [number, number, number] = [255, 255, 255];
  if (!palette?.length) return { ink, paper };

  let minLum = Infinity;
  let maxLum = -Infinity;
  for (const color of palette) {
    const luminance = calculateLuminance(color[0], color[1], color[2], luminanceModel);
    if (luminance < minLum) {
      minLum = luminance;
      ink = color;
    }
    if (luminance > maxLum) {
      maxLum = luminance;
      paper = color;
    }
  }
  return { ink, paper };
=======
): {
  ink: [number, number, number];
  paper: [number, number, number];
  sorted: [number, number, number][];
} {
  let ink: [number, number, number] = [0, 0, 0];
  let paper: [number, number, number] = [255, 255, 255];
  if (!palette?.length) return { ink, paper, sorted: [] };

  const sorted = [...palette].sort(
    (a, b) =>
      calculateLuminance(a[0], a[1], a[2], luminanceModel) -
      calculateLuminance(b[0], b[1], b[2], luminanceModel)
  );
  ink = sorted[0];
  paper = sorted[sorted.length - 1];
  return { ink, paper, sorted };
}

function resolveHalftonePaletteColor(
  r: number,
  g: number,
  b: number,
  coverage: number,
  palette: [number, number, number][],
  paletteColors: {
    ink: [number, number, number];
    paper: [number, number, number];
    sorted: [number, number, number][];
  },
  luminanceModel: LuminanceModel
): [number, number, number] {
  if (coverage < 0.5) return paletteColors.paper;
  if (palette.length <= 2) return paletteColors.ink;

  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  let chosen: [number, number, number];
  if (sat < 16) {
    const lum = calculateLuminance(r, g, b, luminanceModel) / 255;
    const inkCount = Math.max(1, paletteColors.sorted.length - 1);
    const idx = Math.min(inkCount - 1, Math.max(0, Math.round(lum * (inkCount - 1))));
    chosen = paletteColors.sorted[idx];
  } else {
    let bestDist = Infinity;
    chosen = paletteColors.ink;
    for (let i = 0; i < palette.length; i++) {
      const col = palette[i];
      if (
        col[0] === paletteColors.paper[0] &&
        col[1] === paletteColors.paper[1] &&
        col[2] === paletteColors.paper[2]
      ) {
        continue;
      }
      const dr = r - col[0];
      const dg = g - col[1];
      const db = b - col[2];
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        chosen = col;
      }
    }
  }
  return chosen;
>>>>>>> d1c9028 (Preparar release 0.1.2)
}

function writeCoverageColor(
  out: Uint8Array,
  index: number,
  coverage: number,
  source: Uint8Array,
  options: ProcessHalftoneOptions,
<<<<<<< HEAD
  paletteColors: { ink: [number, number, number]; paper: [number, number, number] }
): void {
  const { colorMode, palette, levels } = options;
=======
  paletteColors: {
    ink: [number, number, number];
    paper: [number, number, number];
    sorted: [number, number, number][];
  }
): void {
  const { colorMode, palette, levels, luminanceModel } = options;
>>>>>>> d1c9028 (Preparar release 0.1.2)
  const sourceR = source[index];
  const sourceG = source[index + 1];
  const sourceB = source[index + 2];
  const isPalette = colorMode === 'indexed' && palette && palette.length > 0;
  const isRgb = colorMode === 'rgb';
  const isMono = levels === 2 && !isRgb;

  if (isPalette) {
<<<<<<< HEAD
    const color = coverage >= 0.5 ? paletteColors.ink : paletteColors.paper;
=======
    const color = resolveHalftonePaletteColor(
      sourceR,
      sourceG,
      sourceB,
      coverage,
      palette,
      paletteColors,
      luminanceModel
    );
>>>>>>> d1c9028 (Preparar release 0.1.2)
    out[index] = color[0];
    out[index + 1] = color[1];
    out[index + 2] = color[2];
  } else if (isRgb) {
    [out[index], out[index + 1], out[index + 2]] = applyColoredCoverage(
      sourceR,
      sourceG,
      sourceB,
      coverage
    );
  } else if (isMono) {
    const value = coverage >= 0.5 ? 0 : 255;
    out[index] = value;
    out[index + 1] = value;
    out[index + 2] = value;
  } else {
    const gray = quantizeGrayCoverage(coverage, levels);
    out[index] = gray;
    out[index + 1] = gray;
    out[index + 2] = gray;
  }
  out[index + 3] = options.alphaConfig.mode === 'opaque' ? 255 : source[index + 3];
}

/**
 * Pure mathematical Dot Halftone engine.
 * Generates Euclidean circle and ellipse halftones with rotated screen grid,
 * stable cell-center luminance sampling, and normalized radius control.
 */
export function processDotHalftone(options: ProcessHalftoneOptions): Uint8Array {
  const {
    width,
    height,
    preprocessed,
    config,
    colorMode,
    palette,
    alphaConfig,
    luminanceModel,
  } = options;

  const totalPixels = width * height;
  const out = new Uint8Array(totalPixels * 4);

  // Cell frequency / spacing S (default 16 px, minimum 1 px)
  const S = Math.max(1, resolveHalftoneCellSizePx(config));

  // Screen rotation angle in radians
  const angleDeg = config.angle ?? 45;
  const angleRad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  // Normalized radius constraints relative to cell spacing S
  const rMinNorm = config.minRadius !== undefined ? Math.max(0, config.minRadius) : 0.0;
  const configuredMaxRadius = config.maxRadius !== undefined ? Math.max(0.01, config.maxRadius) : 0.7071;
  const rMaxNorm = Math.min(configuredMaxRadius, pointRadiusPx(config, S, configuredMaxRadius) / S);
  const minR = S * rMinNorm;
  const maxR = S * rMaxNorm;
  const dotRadiusLut =
    rMinNorm <= rMaxNorm && dotCellCoverage(rMinNorm) < dotCellCoverage(rMaxNorm)
      ? buildDotRadiusLut(rMinNorm, rMaxNorm)
      : undefined;

  const intensity = Math.max(0.01, config.intensity ?? 1.0) * dotGainMultiplier(config);
  const isEllipse = config.dotShape === 'ellipse';
  const aspectRatio = Math.max(0.1, Math.min(10, config.aspectRatio ?? 1.0));
  const sqrtAspect = Math.sqrt(aspectRatio);

  const isPalette = colorMode === 'indexed' && palette && palette.length > 0;
  const isRgb = colorMode === 'rgb';
  const isMono = options.levels === 2 && !isRgb;

<<<<<<< HEAD
  // Find darkest and lightest palette colors for binary halftone in palette mode
  let paletteDark: [number, number, number] = [0, 0, 0];
  let paletteLight: [number, number, number] = [255, 255, 255];
  if (isPalette) {
    let minLum = Infinity;
    let maxLum = -Infinity;
    for (const col of palette) {
      const lum = calculateLuminance(col[0], col[1], col[2], luminanceModel);
      if (lum < minLum) {
        minLum = lum;
        paletteDark = col;
      }
      if (lum > maxLum) {
        maxLum = lum;
        paletteLight = col;
      }
    }
  }
=======
  // Find darkest and lightest palette colors (and sorted list) for halftone in palette mode
  const clusteredPaletteColors = isPalette
    ? paletteInkAndPaper(palette, luminanceModel)
    : { ink: [0, 0, 0] as [number, number, number], paper: [255, 255, 255] as [number, number, number], sorted: [] };
>>>>>>> d1c9028 (Preparar release 0.1.2)

  // Alpha helpers
  const resolveAlpha = (origAlpha: number): number => {
    if (alphaConfig.mode === 'opaque') return 255;
    return origAlpha;
  };

  const isAlphaMasked = (origAlpha: number): boolean => {
    return alphaConfig.mode === 'mask' && origAlpha < alphaConfig.threshold;
  };

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      const idx = (rowOffset + x) * 4;
      const aIn = preprocessed[idx + 3];

      if (isAlphaMasked(aIn)) {
        out[idx] = 0;
        out[idx + 1] = 0;
        out[idx + 2] = 0;
        out[idx + 3] = aIn;
        continue;
      }

      // 1. Transform pixel to screen coordinate frame (u, v)
      const u = x * cosA + y * sinA;
      const v = -x * sinA + y * cosA;

      // 2. Identify cell indices and cell center in screen space
      const cellI = Math.floor(u / S);
      const cellJ = Math.floor(v / S);
      const uc = (cellI + 0.5) * S;
      const vc = (cellJ + 0.5) * S;

      // 3. Map cell center back to image space (xc, yc) for stable luminance sampling
      const xc = uc * cosA - vc * sinA;
      const yc = uc * sinA + vc * cosA;

      const clampXc = Math.max(0, Math.min(width - 1, Math.round(xc)));
      const clampYc = Math.max(0, Math.min(height - 1, Math.round(yc)));
      const centerIdx = (clampYc * width + clampXc) * 4;

      const cr = preprocessed[centerIdx];
      const cg = preprocessed[centerIdx + 1];
      const cb = preprocessed[centerIdx + 2];
      const cellLumNorm = calculateLuminance(cr, cg, cb, luminanceModel) / 255.0;

      // 4. Map tone to approximate ink area, not linearly to radius.
      const darkness = Math.max(0, Math.min(1, 1 - cellLumNorm));
      let targetR: number;
      if (dotRadiusLut) {
        const lutPosition = darkness * 255;
        const lower = Math.floor(lutPosition);
        const upper = Math.min(lower + 1, 255);
        const fraction = lutPosition - lower;
        const radiusNorm =
          dotRadiusLut[lower] +
          (dotRadiusLut[upper] - dotRadiusLut[lower]) * fraction;
        targetR = radiusNorm * S * intensity;
      } else {
        targetR = (minR + darkness * (maxR - minR)) * intensity;
      }

      // 5. Compute displacement from cell center
      const du = u - uc - cellJitter(cellI, cellJ, S, config, 0);
      const dv = v - vc - cellJitter(cellI, cellJ, S, config, 1);

      // 6. Geometric distance (Circle vs Ellipse)
      let dist: number;
      if (isEllipse) {
        dist = Math.sqrt(Math.pow(du / sqrtAspect, 2) + Math.pow(dv * sqrtAspect, 2));
      } else {
        dist = Math.sqrt(du * du + dv * dv);
      }

      // 7. Geometric antialiased coverage factor (transition width = 1.0 px)
      const coverage =
        targetR <= 1e-5
          ? 0.0
          : Math.max(0.0, Math.min(1.0, targetR - dist + 0.5));

      // 8. Output color assignment
      if (isPalette) {
<<<<<<< HEAD
        if (coverage >= 0.5) {
          out[idx] = paletteDark[0];
          out[idx + 1] = paletteDark[1];
          out[idx + 2] = paletteDark[2];
        } else {
          out[idx] = paletteLight[0];
          out[idx + 1] = paletteLight[1];
          out[idx + 2] = paletteLight[2];
        }
=======
        const color = resolveHalftonePaletteColor(
          cr,
          cg,
          cb,
          coverage,
          palette,
          clusteredPaletteColors,
          luminanceModel
        );
        out[idx] = color[0];
        out[idx + 1] = color[1];
        out[idx + 2] = color[2];
>>>>>>> d1c9028 (Preparar release 0.1.2)
      } else if (isRgb) {
        [out[idx], out[idx + 1], out[idx + 2]] = applyColoredCoverage(cr, cg, cb, coverage);
      } else if (isMono) {
        const val = coverage >= 0.5 ? 0 : 255; // Ink is black (0), substrate is white (255)
        out[idx] = val;
        out[idx + 1] = val;
        out[idx + 2] = val;
      } else {
        const grayVal = quantizeGrayCoverage(coverage, options.levels);
        out[idx] = grayVal;
        out[idx + 1] = grayVal;
        out[idx + 2] = grayVal;
      }

      out[idx + 3] = resolveAlpha(aIn);
    }
  }

  return out;
}

/**
 * Pure mathematical Line Halftone engine.
 * Generates parallel line screens with configurable screen angle,
 * frequency, phase offset, and luminance-modulated line thickness.
 */
export function processLineHalftone(options: ProcessHalftoneOptions): Uint8Array {
  const {
    width,
    height,
    preprocessed,
    config,
    colorMode,
    palette,
    alphaConfig,
    luminanceModel,
  } = options;

  const totalPixels = width * height;
  const out = new Uint8Array(totalPixels * 4);

  // Line pitch / period S (default 16 px, minimum 1 px)
  const S = Math.max(1, resolveHalftoneCellSizePx(config));

  // Screen rotation angle in radians (0 deg = horizontal lines, 90 deg = vertical, 45 deg = diagonal)
  const angleDeg = config.angle ?? 0;
  const angleRad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  const phase = config.phase ?? 0;

  // Normalized half-width constraints relative to line period S
  // rMaxNorm = 0.5 means full line width is S (100% black ink coverage)
  const rMinNorm = config.minRadius !== undefined ? Math.max(0, config.minRadius) : 0.0;
  const rMaxNorm = config.maxRadius !== undefined ? Math.max(0.01, config.maxRadius) : 0.5;
  const minW = S * rMinNorm;
  const maxW = pointRadiusPx(config, S, rMaxNorm);

  const intensity = Math.max(0.01, config.intensity ?? 1.0) * (1 + Math.max(0, config.dotGain ?? 0) / 100);

  const isPalette = colorMode === 'indexed' && palette && palette.length > 0;
  const isRgb = colorMode === 'rgb';
  const isMono = options.levels === 2 && !isRgb;

<<<<<<< HEAD
  // Find darkest and lightest palette colors for binary halftone in palette mode
  let paletteDark: [number, number, number] = [0, 0, 0];
  let paletteLight: [number, number, number] = [255, 255, 255];
  if (isPalette) {
    let minLum = Infinity;
    let maxLum = -Infinity;
    for (const col of palette) {
      const lum = calculateLuminance(col[0], col[1], col[2], luminanceModel);
      if (lum < minLum) {
        minLum = lum;
        paletteDark = col;
      }
      if (lum > maxLum) {
        maxLum = lum;
        paletteLight = col;
      }
    }
  }
=======
  // Find darkest and lightest palette colors (and sorted list) for halftone in palette mode
  const clusteredPaletteColors = isPalette
    ? paletteInkAndPaper(palette, luminanceModel)
    : { ink: [0, 0, 0] as [number, number, number], paper: [255, 255, 255] as [number, number, number], sorted: [] };
>>>>>>> d1c9028 (Preparar release 0.1.2)

  // Alpha helpers
  const resolveAlpha = (origAlpha: number): number => {
    if (alphaConfig.mode === 'opaque') return 255;
    return origAlpha;
  };

  const isAlphaMasked = (origAlpha: number): boolean => {
    return alphaConfig.mode === 'mask' && origAlpha < alphaConfig.threshold;
  };

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      const idx = (rowOffset + x) * 4;
      const aIn = preprocessed[idx + 3];

      if (isAlphaMasked(aIn)) {
        out[idx] = 0;
        out[idx + 1] = 0;
        out[idx + 2] = 0;
        out[idx + 3] = aIn;
        continue;
      }

      // 1. Orthogonal coordinate along the modulation axis
      const p = -x * sinA + y * cosA + phase;

      // 2. Distance from the centerline of the current line period
      const k = Math.floor(p / S);
      const pc = (k + 0.5) * S + cellJitter(k, 0, S, config, 0);
      const dp = Math.abs(p - pc);

      // 3. Local luminance at pixel
      const cr = preprocessed[idx];
      const cg = preprocessed[idx + 1];
      const cb = preprocessed[idx + 2];
      const lumNorm = calculateLuminance(cr, cg, cb, luminanceModel) / 255.0;

      // 4. Modulate line target half-width
      const targetHalfWidth = (minW + (1.0 - lumNorm) * (maxW - minW)) * intensity;

      // 5. Signed distance to stroke boundary and antialiased coverage
      const coverage =
        targetHalfWidth <= 1e-5
          ? 0.0
          : Math.max(0.0, Math.min(1.0, targetHalfWidth - dp + 0.5));

      // 6. Output color assignment
      if (isPalette) {
<<<<<<< HEAD
        if (coverage >= 0.5) {
          out[idx] = paletteDark[0];
          out[idx + 1] = paletteDark[1];
          out[idx + 2] = paletteDark[2];
        } else {
          out[idx] = paletteLight[0];
          out[idx + 1] = paletteLight[1];
          out[idx + 2] = paletteLight[2];
        }
=======
        const color = resolveHalftonePaletteColor(
          cr,
          cg,
          cb,
          coverage,
          palette,
          clusteredPaletteColors,
          luminanceModel
        );
        out[idx] = color[0];
        out[idx + 1] = color[1];
        out[idx + 2] = color[2];
>>>>>>> d1c9028 (Preparar release 0.1.2)
      } else if (isRgb) {
        [out[idx], out[idx + 1], out[idx + 2]] = applyColoredCoverage(cr, cg, cb, coverage);
      } else if (isMono) {
        const val = coverage >= 0.5 ? 0 : 255; // Ink is black (0), substrate is white (255)
        out[idx] = val;
        out[idx + 1] = val;
        out[idx + 2] = val;
      } else {
        // Tonal grayscale with geometric antialiasing
        const grayVal = quantizeGrayCoverage(coverage, options.levels);
        out[idx] = grayVal;
        out[idx + 1] = grayVal;
        out[idx + 2] = grayVal;
      }

      out[idx + 3] = resolveAlpha(aIn);
    }
  }

  return out;
}

export type PrintHalftoneStyle = 'cross-hatch' | 'stochastic' | 'xerox-grain' | 'rosette';

/**
 * Print-oriented screens that use document DPI, screen LPI, physical dot size,
 * dot gain, and deterministic registration jitter.
 */
export function processPrintHalftone(
  options: ProcessHalftoneOptions,
  style: PrintHalftoneStyle
): Uint8Array {
  const { width, height, preprocessed, config, alphaConfig, luminanceModel } = options;
  const out = new Uint8Array(width * height * 4);
  const cellSize = Math.max(1, resolveHalftoneCellSizePx(config));
  const angle = ((config.angle ?? 45) * Math.PI) / 180;
  const crossHatchScreens = [angle, angle + Math.PI / 2].map((screenAngle) => ({
    cos: Math.cos(screenAngle),
    sin: Math.sin(screenAngle),
  }));
  const rosetteScreens = [15, 75, 0, 45].map((offset) => {
    const screenAngle = angle + offset * Math.PI / 180;
    return { cos: Math.cos(screenAngle), sin: Math.sin(screenAngle) };
  });
  const dpi = resolveDocumentDpi(config);
  const inkPaper = paletteInkAndPaper(options.palette, luminanceModel);
  const gain = Math.max(0, Math.min(100, config.dotGain ?? 0)) / 100;
  const intensity = Math.max(0.01, config.intensity ?? 1);
  const maxRadius = pointRadiusPx(config, cellSize, config.maxRadius ?? 0.7071);
  const dotDiameterMm = config.dotDiameterMm;
  const hasPhysicalDotSize = typeof dotDiameterMm === 'number' &&
    Number.isFinite(dotDiameterMm) && dotDiameterMm > 0;
  const maxDotDiameterPx = hasPhysicalDotSize
    ? (dotDiameterMm * dpi) / 25.4
    : cellSize;
  const grainSize = Math.max(1, Math.min(cellSize, Math.round(maxDotDiameterPx * (style === 'xerox-grain' ? 0.65 : 1))));
  const masked = (alpha: number) => alphaConfig.mode === 'mask' && alpha < alphaConfig.threshold;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      const alpha = preprocessed[index + 3];
      if (masked(alpha)) {
        out[index] = 0;
        out[index + 1] = 0;
        out[index + 2] = 0;
        out[index + 3] = alpha;
        continue;
      }

      const luminance = calculateLuminance(
        preprocessed[index],
        preprocessed[index + 1],
        preprocessed[index + 2],
        luminanceModel
      );
      const darkness = Math.max(0, Math.min(1, 1 - luminance / 255));
      let coverage = 0;

      if (style === 'cross-hatch') {
        const maxHalfWidth = pointRadiusPx(config, cellSize, 0.5);
        const halfWidth = Math.min(
          maxHalfWidth,
          darkness * cellSize * 0.5 * intensity * (1 + gain)
        );
        const lineCoverage = (screenIndex: number) => {
          const { cos, sin } = crossHatchScreens[screenIndex];
          const p = -x * sin + y * cos + (config.phase ?? 0);
          const lineIndex = Math.floor(p / cellSize);
          const center = (lineIndex + 0.5) * cellSize +
            cellJitter(lineIndex, screenIndex, cellSize, config, screenIndex);
          const distance = Math.abs(p - center);
          return halfWidth <= 0
            ? 0
            : Math.max(0, Math.min(1, halfWidth - distance + 0.5));
        };
        const first = lineCoverage(0);
        const second = lineCoverage(1);
        coverage = 1 - (1 - first) * (1 - second);
      } else if (style === 'stochastic' || style === 'xerox-grain') {
        const gridX = Math.floor(x / grainSize);
        const gridY = Math.floor(y / grainSize);
        const jitterX = cellJitter(gridX, gridY, grainSize, config, 4);
        const jitterY = cellJitter(gridX, gridY, grainSize, config, 5);
        const jitteredX = Math.floor((x + jitterX) / grainSize);
        const jitteredY = Math.floor((y + jitterY) / grainSize);
        const seed = config.seed ?? 0;
        const random = hashNoise(jitteredX, jitteredY, seed);
        let target = Math.min(1, darkness * (1 + gain) * intensity);
        if (style === 'xerox-grain') {
          const clump = hashNoise(Math.floor(jitteredX / 3), Math.floor(jitteredY / 3), seed + 17);
          target = Math.max(0, Math.min(1, target + (clump - 0.5) * 0.18));
          coverage = random < target ? 1 : 0;
        } else {
          coverage = random < target ? 1 : 0;
        }
      } else {
        const screenDotCoverage = (screenIndex: number) => {
          const { cos, sin } = rosetteScreens[screenIndex];
          const u = x * cos + y * sin;
          const v = -x * sin + y * cos;
          const cellI = Math.floor(u / cellSize);
          const cellJ = Math.floor(v / cellSize);
          const centerU = (cellI + 0.5) * cellSize;
          const centerV = (cellJ + 0.5) * cellSize;
          const du = u - centerU - cellJitter(cellI, cellJ, cellSize, config, screenIndex * 2);
          const dv = v - centerV - cellJitter(cellI, cellJ, cellSize, config, screenIndex * 2 + 1);
          const radius = Math.min(
            maxRadius,
            Math.sqrt(darkness) * maxRadius * intensity * Math.sqrt(1 + gain)
          );
          return radius <= 1e-5 ? 0 : Math.max(0, Math.min(1, radius - Math.sqrt(du * du + dv * dv) + 0.5));
        };

        const cyan = screenDotCoverage(0);
        const magenta = screenDotCoverage(1);
        const yellow = screenDotCoverage(2);
        const black = screenDotCoverage(3);

        if (options.colorMode === 'rgb') {
          out[index] = Math.round(255 * (1 - Math.max(cyan, black)));
          out[index + 1] = Math.round(255 * (1 - Math.max(magenta, black)));
          out[index + 2] = Math.round(255 * (1 - Math.max(yellow, black)));
          out[index + 3] = alphaConfig.mode === 'opaque' ? 255 : alpha;
          continue;
        }
        coverage = 1 - (1 - cyan) * (1 - magenta) * (1 - yellow) * (1 - black);
      }

      writeCoverageColor(out, index, coverage, preprocessed, options, inkPaper);
      if (alphaConfig.mode === 'opaque') out[index + 3] = 255;
    }
  }

  return out;
}

/**
 * Pure mathematical Clustered Dot Halftone engine.
 * Implements continuous Holladay / PostScript Cosine spot threshold screening:
 *   T(u, v) = 0.5 * (1.0 + 0.5 * (cos(2π u) + cos(2π v)))
 * Dots grow progressively from the cell center as convex circular clusters,
 * form a continuous checkerboard pattern at 50% luminance (T = 0.5),
 * and invert into white holes on black ink background in deep shadows.
 */
export function processClusteredDotHalftone(options: ProcessHalftoneOptions): Uint8Array {
  const {
    width,
    height,
    preprocessed,
    config,
    colorMode,
    palette,
    alphaConfig,
    luminanceModel,
  } = options;

  const totalPixels = width * height;
  const out = new Uint8Array(totalPixels * 4);

  // Cell frequency / period S (default 16 px, minimum 1 px)
  const S = Math.max(1, resolveHalftoneCellSizePx(config));

  // Screen rotation angle in radians (standard graphic arts default: 45 deg)
  const angleDeg = config.angle ?? 45;
  const angleRad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  const intensity = Math.max(0.01, config.intensity ?? 1.0) * dotGainMultiplier(config);
  const maxRadiusNorm = Math.min(
    config.maxRadius ?? 0.7071,
    pointRadiusPx(config, S, config.maxRadius ?? 0.7071) / S
  );
  const maxDotCoverage = dotCellCoverage(maxRadiusNorm);
  const isPalette = colorMode === 'indexed' && palette && palette.length > 0;
  const isRgb = colorMode === 'rgb';
  const isMono = options.levels === 2 && !isRgb;

<<<<<<< HEAD
  // Find darkest and lightest palette colors for binary halftone in palette mode
  let paletteDark: [number, number, number] = [0, 0, 0];
  let paletteLight: [number, number, number] = [255, 255, 255];
  if (isPalette) {
    let minLum = Infinity;
    let maxLum = -Infinity;
    for (const col of palette) {
      const lum = calculateLuminance(col[0], col[1], col[2], luminanceModel);
      if (lum < minLum) {
        minLum = lum;
        paletteDark = col;
      }
      if (lum > maxLum) {
        maxLum = lum;
        paletteLight = col;
      }
    }
  }
=======
  // Find darkest and lightest palette colors (and sorted list) for halftone in palette mode
  const clusteredPaletteColors = isPalette
    ? paletteInkAndPaper(palette, luminanceModel)
    : { ink: [0, 0, 0] as [number, number, number], paper: [255, 255, 255] as [number, number, number], sorted: [] };
>>>>>>> d1c9028 (Preparar release 0.1.2)

  // Alpha helpers
  const resolveAlpha = (origAlpha: number): number => {
    if (alphaConfig.mode === 'opaque') return 255;
    return origAlpha;
  };

  const isAlphaMasked = (origAlpha: number): boolean => {
    return alphaConfig.mode === 'mask' && origAlpha < alphaConfig.threshold;
  };

  const twoPi = 2 * Math.PI;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      const idx = (rowOffset + x) * 4;
      const aIn = preprocessed[idx + 3];

      if (isAlphaMasked(aIn)) {
        out[idx] = 0;
        out[idx + 1] = 0;
        out[idx + 2] = 0;
        out[idx + 3] = aIn;
        continue;
      }

      // 1. Transform coordinates to screen space (sampled at pixel center)
      const px = x + 0.5;
      const py = y + 0.5;
      const u = px * cosA + py * sinA;
      const v = -px * sinA + py * cosA;

      // 2. Identify cell center in image space for stable luminance sampling
      const cellI = Math.floor(u / S);
      const cellJ = Math.floor(v / S);
      const uc = (cellI + 0.5) * S;
      const vc = (cellJ + 0.5) * S;

      const xc = uc * cosA - vc * sinA;
      const yc = uc * sinA + vc * cosA;
      const clampXc = Math.max(0, Math.min(width - 1, Math.round(xc)));
      const clampYc = Math.max(0, Math.min(height - 1, Math.round(yc)));
      const centerIdx = (clampYc * width + clampXc) * 4;

      const cr = preprocessed[centerIdx];
      const cg = preprocessed[centerIdx + 1];
      const cb = preprocessed[centerIdx + 2];
      const lumNorm = calculateLuminance(cr, cg, cb, luminanceModel) / 255.0;

      // 3. Normalized cell coordinates in [0.0, 1.0)
      const jitterU = cellJitter(cellI, cellJ, S, config, 0);
      const jitterV = cellJitter(cellI, cellJ, S, config, 1);
      const uNorm = ((((u - jitterU) % S) + S) % S) / S;
      const vNorm = ((((v - jitterV) % S) + S) % S) / S;

      // 4. Documented Holladay / PostScript Cosine threshold function T(u, v) in [0.0, 1.0]
      // Center (0.5, 0.5) => T = 0.0 (first ink point)
      // Corners (0, 0), (1, 1) => T = 1.0 (last ink point)
      // Boundaries (0.5, 0), (0, 0.5) => T = 0.5 (checkerboard touch)
      const thresholdT = 0.5 * (1.0 + 0.5 * (Math.cos(twoPi * uNorm) + Math.cos(twoPi * vNorm)));

      // 5. Target ink requirement
      const targetInk = Math.max(0.0, Math.min(1.0, (1.0 - lumNorm) * maxDotCoverage * intensity));

      // 6. Subpixel antialiased coverage
      let coverage: number;
      if (targetInk <= 1e-5) {
        coverage = 0.0;
      } else if (targetInk >= 0.99999) {
        coverage = 1.0;
      } else {
        const diff = (targetInk - thresholdT) * S;
        coverage = Math.max(0.0, Math.min(1.0, diff + 0.5));
      }

      // 7. Output color assignment
      if (isPalette) {
<<<<<<< HEAD
        if (coverage >= 0.5) {
          out[idx] = paletteDark[0];
          out[idx + 1] = paletteDark[1];
          out[idx + 2] = paletteDark[2];
        } else {
          out[idx] = paletteLight[0];
          out[idx + 1] = paletteLight[1];
          out[idx + 2] = paletteLight[2];
        }
=======
        const color = resolveHalftonePaletteColor(
          cr,
          cg,
          cb,
          coverage,
          palette,
          clusteredPaletteColors,
          luminanceModel
        );
        out[idx] = color[0];
        out[idx + 1] = color[1];
        out[idx + 2] = color[2];
>>>>>>> d1c9028 (Preparar release 0.1.2)
      } else if (isRgb) {
        [out[idx], out[idx + 1], out[idx + 2]] = applyColoredCoverage(cr, cg, cb, coverage);
      } else if (isMono) {
        const val = coverage >= 0.5 ? 0 : 255; // Ink is black (0), substrate is white (255)
        out[idx] = val;
        out[idx + 1] = val;
        out[idx + 2] = val;
      } else {
        // Tonal grayscale with geometric antialiasing
        const grayVal = quantizeGrayCoverage(coverage, options.levels);
        out[idx] = grayVal;
        out[idx + 1] = grayVal;
        out[idx + 2] = grayVal;
      }

      out[idx + 3] = resolveAlpha(aIn);
    }
  }

  return out;
}
