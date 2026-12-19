import type {
  DitherAlgorithm,
  ColorMode,
  AlphaConfig,
  LuminanceModel,
  PreprocessingAdjustments,
  HalftoneConfig,
<<<<<<< HEAD
=======
  BitmapBarsConfig,
>>>>>>> d1c9028 (Preparar release 0.1.2)
  GoldenTonalConfig,
  TonalMapping,
  AsciiConfig,
} from '../types';
import { processGoldenTonal } from './golden-tonal';
import { DEFAULT_ASCII_CONFIG } from './ascii-config';
import {
  processDotHalftone,
  processLineHalftone,
  processClusteredDotHalftone,
  processPrintHalftone,
} from './halftone';
import type { PrintHalftoneStyle } from './halftone';

export interface ProcessImageOptions {
  width: number;
  height: number;
  rgba: Uint8ClampedArray | Uint8Array;
  algorithm: DitherAlgorithm;
  levels: number;
  colorMode: ColorMode;
  palette?: [number, number, number][];
  alphaConfig: AlphaConfig;
  luminanceModel: LuminanceModel;
  adjustments?: PreprocessingAdjustments;
  patternScale?: number;
  asciiConfig?: AsciiConfig;
  halftoneConfig?: HalftoneConfig;
<<<<<<< HEAD
=======
  bitmapBarsConfig?: BitmapBarsConfig;
>>>>>>> d1c9028 (Preparar release 0.1.2)
  goldenTonalConfig?: GoldenTonalConfig;
  tonalMapping?: TonalMapping;
  diffusionStrength?: number;
  serpentine?: boolean;
  seed?: number;
}

type DiffusionTap = readonly [dx: number, dy: number, weight: number];

/** Standard error-diffusion kernels. We keep the weights integer so the
 * implementation is deterministic and easy to cross-check against Rust. */
function getDiffusionKernel(algorithm: DitherAlgorithm): { taps: DiffusionTap[]; divisor: number } {
  switch (algorithm) {
    case 'jarvis-judice-ninke':
      return { divisor: 48, taps: [[1,0,7],[2,0,5],[-2,1,3],[-1,1,5],[0,1,7],[1,1,5],[2,1,3],[-2,2,1],[-1,2,3],[0,2,5],[1,2,3],[2,2,1]] };
    case 'atkinson':
      return { divisor: 8, taps: [[1, 0, 1], [2, 0, 1], [-1, 1, 1], [0, 1, 1], [1, 1, 1], [0, 2, 1]] };
    case 'burkes':
      return { divisor: 32, taps: [[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2]] };
    case 'stucki':
      return { divisor: 42, taps: [[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2], [-2, 2, 1], [-1, 2, 2], [0, 2, 4], [1, 2, 2], [2, 2, 1]] };
    case 'sierra':
      return { divisor: 32, taps: [[1, 0, 5], [2, 0, 3], [-2, 1, 2], [-1, 1, 4], [0, 1, 5], [1, 1, 4], [2, 1, 2], [-1, 2, 2], [0, 2, 3], [1, 2, 2]] };
    case 'sierra-lite':
      return { divisor: 4, taps: [[1, 0, 2], [-1, 1, 1], [0, 1, 1]] };
    case 'sierra-2':
      return { divisor: 16, taps: [[1,0,4],[2,0,3],[-2,1,1],[-1,1,2],[0,1,3],[1,1,2],[2,1,1]] };
    case 'stevenson-arce':
      return { divisor: 200, taps: [[2,0,32],[3,0,42],[-2,1,12],[-1,1,26],[0,1,30],[1,1,26],[2,1,12],[-3,2,5],[-2,2,12],[-1,2,16],[0,2,12],[1,2,16],[2,2,12],[3,2,5]] };
    default:
      return { divisor: 16, taps: [[1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1]] };
  }
}

function outputColor(value: number, palette?: [number, number, number][]): [number, number, number] {
  if (palette?.length) return findNearestPaletteColor(value, value, value, palette);
  return [value, value, value];
}

const ASCII_FONT: Record<string, readonly string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '10000', '11110', '00001', '00001', '11110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '.': ['00000', '00000', '00000', '00000', '00000', '00110', '00110'],
  ':': ['00000', '00110', '00110', '00000', '00110', '00110', '00000'],
  ',': ['00000', '00000', '00000', '00000', '00110', '00100', '01000'],
  ';': ['00000', '00110', '00110', '00000', '00110', '00100', '01000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '=': ['00000', '11111', '00000', '11111', '00000', '00000', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '*': ['00000', '10101', '01110', '11111', '01110', '10101', '00000'],
  '#': ['01010', '01010', '11111', '01010', '11111', '01010', '01010'],
  '@': ['01110', '10001', '10111', '10101', '10111', '10000', '01110'],
  '%': ['11001', '11010', '00100', '01000', '10110', '00110', '00000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '\\': ['10000', '01000', '01000', '00100', '00010', '00010', '00001'],
  '|': ['00100', '00100', '00100', '00100', '00100', '00100', '00100'],
  '<': ['00010', '00100', '01000', '10000', '01000', '00100', '00010'],
  '>': ['01000', '00100', '00010', '00001', '00010', '00100', '01000'],
  '[': ['01110', '01000', '01000', '01000', '01000', '01000', '01110'],
  ']': ['01110', '00010', '00010', '00010', '00010', '00010', '01110'],
<<<<<<< HEAD
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
=======
  '{': ['00110', '01000', '01000', '10000', '01000', '01000', '00110'],
  '}': ['01100', '00010', '00010', '00001', '00010', '00010', '01100'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '$': ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  '~': ['00000', '00000', '01001', '10110', '00000', '00000', '00000'],
  '^': ['00100', '01010', '10001', '00000', '00000', '00000', '00000'],
  '"': ['01010', '01010', '00000', '00000', '00000', '00000', '00000'],
  "'": ['00100', '00100', '00000', '00000', '00000', '00000', '00000'],
  '`': ['01000', '00100', '00000', '00000', '00000', '00000', '00000'],
>>>>>>> d1c9028 (Preparar release 0.1.2)
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function asciiGlyphPixel(glyph: string, x: number, y: number): boolean {
  if (glyph === '█') return true;
<<<<<<< HEAD
=======
  if (glyph === '▀') return y < 4;
  if (glyph === '▄') return y >= 3;
  if (glyph === '▌') return x < 3;
  if (glyph === '▐') return x >= 2;
  if (glyph === '■') return x >= 1 && x <= 3 && y >= 1 && y <= 5;
  if (glyph === '▪') return x >= 1 && x <= 3 && y >= 2 && y <= 4;
  if (glyph === '●') {
    const dx = x - 2;
    const dy = (y - 3) * 0.75;
    return dx * dx + dy * dy <= 4.5;
  }
  if (glyph === '○') {
    const dx = x - 2;
    const dy = (y - 3) * 0.75;
    const d = dx * dx + dy * dy;
    return d >= 2.2 && d <= 4.8;
  }
  if (glyph === '◆') return Math.abs(x - 2) + Math.abs(y - 3) <= 2;
  if (glyph === '▲') return y >= 1 && y <= 5 && Math.abs(x - 2) <= Math.floor((y - 1) / 2);
  if (glyph === '▼') return y >= 1 && y <= 5 && Math.abs(x - 2) <= Math.floor((5 - y) / 2);
>>>>>>> d1c9028 (Preparar release 0.1.2)
  if (glyph === '░' || glyph === '▒' || glyph === '▓') {
    const threshold = glyph === '░' ? 0.25 : glyph === '▒' ? 0.5 : 0.75;
    return ((x * 3 + y * 5) % 16) / 16 < threshold;
  }
  const rows = ASCII_FONT[glyph.toUpperCase()];
  if (rows) return rows[y]?.[x] === '1';

  const code = glyph.codePointAt(0) ?? 0;
  return x === 0 || x === 4 || y === 0 || y === 6 || (x + y + code) % 5 === 0;
}

function parseAsciiColor(value: string, fallback: [number, number, number]): [number, number, number] {
  const match = /^#?([0-9a-f]{6})$/i.exec(value);
  if (!match) return fallback;
  const hex = match[1];
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ];
}

<<<<<<< HEAD
=======
function pickDirectionalEdgeGlyph(gx: number, gy: number): string {
  // Edge tangent is perpendicular to gradient (gx, gy).
  const angle = ((Math.atan2(gy, gx) * 180) / Math.PI + 180) % 180;
  if (angle < 22.5 || angle >= 157.5) return '|';
  if (angle < 67.5) return '/';
  if (angle < 112.5) return '-';
  return '\\';
}

function sortPaletteByLuminance(
  palette: [number, number, number][],
  luminanceModel: LuminanceModel,
): [number, number, number][] {
  return [...palette].sort(
    (a, b) =>
      calculateLuminance(a[0], a[1], a[2], luminanceModel) -
      calculateLuminance(b[0], b[1], b[2], luminanceModel),
  );
}

>>>>>>> d1c9028 (Preparar release 0.1.2)
function processAscii(
  data: Uint8Array,
  width: number,
  height: number,
  levels: number,
  config: AsciiConfig,
  alphaConfig: AlphaConfig,
  luminanceModel: LuminanceModel,
<<<<<<< HEAD
=======
  colorMode: ColorMode,
  palette?: [number, number, number][],
>>>>>>> d1c9028 (Preparar release 0.1.2)
): Uint8Array {
  const ramps: Record<AsciiConfig['style'], string> = {
    classic: ' .:-=+*#%@',
    edge: ' .,:;irsXA253hMHGS#9B&@',
    blocks: ' ░▒▓█',
    digits: ' 1234567890',
    symbols: ' .,:;!|/\\()[]{}<>?@#$%&*+',
    custom: config.customText,
  };
  const ramp = Array.from(ramps[config.style] || '').filter((glyph) => glyph !== '\n' && glyph !== '\r');
  const glyphs = ramp.length > 0 ? ramp : [' '];
<<<<<<< HEAD
  const inkColor = parseAsciiColor(config.inkColor, [0, 0, 0]);
  const backgroundColor = parseAsciiColor(config.backgroundColor, [255, 255, 255]);
=======
  const defaultInk = parseAsciiColor(config.inkColor, [0, 0, 0]);
  const defaultBg = parseAsciiColor(config.backgroundColor, [255, 255, 255]);
  const isPalette = colorMode === 'indexed' && palette && palette.length > 0;
  const sortedPalette = isPalette ? sortPaletteByLuminance(palette, luminanceModel) : undefined;
  const paletteBg: [number, number, number] | undefined = sortedPalette
    ? (config.invert ? sortedPalette[0] : sortedPalette[sortedPalette.length - 1])
    : undefined;
  const backgroundColor = paletteBg ?? defaultBg;

>>>>>>> d1c9028 (Preparar release 0.1.2)
  const out = new Uint8Array(data.length);
  const cellSize = Math.max(1, Math.min(16, Math.round(
    Number.isFinite(config.cellSize) ? config.cellSize : DEFAULT_ASCII_CONFIG.cellSize
  )));
  const weight = Number.isFinite(config.weight)
    ? Math.max(0.25, Math.min(2, config.weight))
    : DEFAULT_ASCII_CONFIG.weight;
  const glyphWidth = cellSize * 5;
  const glyphHeight = cellSize * 7;
  const effectiveLevels = Math.max(2, Math.min(64, Math.floor(levels)));
<<<<<<< HEAD

  for (let cellY = 0; cellY < height; cellY += glyphHeight) {
    for (let cellX = 0; cellX < width; cellX += glyphWidth) {
      const endX = Math.min(width, cellX + glyphWidth);
      const endY = Math.min(height, cellY + glyphHeight);
      let luminanceSum = 0;
      let edgeSum = 0;
=======
  const cols = Math.ceil(width / glyphWidth);
  const rows = Math.ceil(height / glyphHeight);
  const densityGrid = new Float32Array(cols * rows);
  const edgeStrengthGrid = new Float32Array(cols * rows);
  const edgeGxGrid = new Float32Array(cols * rows);
  const edgeGyGrid = new Float32Array(cols * rows);
  const cellRGrid = new Float32Array(cols * rows);
  const cellGGrid = new Float32Array(cols * rows);
  const cellBGrid = new Float32Array(cols * rows);

  for (let row = 0; row < rows; row++) {
    const cellY = row * glyphHeight;
    const endY = Math.min(height, cellY + glyphHeight);
    for (let col = 0; col < cols; col++) {
      const cellX = col * glyphWidth;
      const endX = Math.min(width, cellX + glyphWidth);
      let luminanceSum = 0;
      let edgeSum = 0;
      let gxSignedSum = 0;
      let gySignedSum = 0;
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
>>>>>>> d1c9028 (Preparar release 0.1.2)
      let samples = 0;

      for (let y = cellY; y < endY; y++) {
        for (let x = cellX; x < endX; x++) {
          const i = (y * width + x) * 4;
<<<<<<< HEAD
          luminanceSum += calculateLuminance(data[i], data[i + 1], data[i + 2], luminanceModel);
=======
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          rSum += r;
          gSum += g;
          bSum += b;
          luminanceSum += calculateLuminance(r, g, b, luminanceModel);

>>>>>>> d1c9028 (Preparar release 0.1.2)
          const left = (y * width + Math.max(0, x - 1)) * 4;
          const right = (y * width + Math.min(width - 1, x + 1)) * 4;
          const above = (Math.max(0, y - 1) * width + x) * 4;
          const below = (Math.min(height - 1, y + 1) * width + x) * 4;
<<<<<<< HEAD
          const gx = Math.abs(
            calculateLuminance(data[right], data[right + 1], data[right + 2], luminanceModel) -
            calculateLuminance(data[left], data[left + 1], data[left + 2], luminanceModel)
          );
          const gy = Math.abs(
            calculateLuminance(data[below], data[below + 1], data[below + 2], luminanceModel) -
            calculateLuminance(data[above], data[above + 1], data[above + 2], luminanceModel)
          );
          edgeSum += Math.min(255, gx + gy);
=======
          const gx =
            calculateLuminance(data[right], data[right + 1], data[right + 2], luminanceModel) -
            calculateLuminance(data[left], data[left + 1], data[left + 2], luminanceModel);
          const gy =
            calculateLuminance(data[below], data[below + 1], data[below + 2], luminanceModel) -
            calculateLuminance(data[above], data[above + 1], data[above + 2], luminanceModel);
          gxSignedSum += gx;
          gySignedSum += gy;
          edgeSum += Math.min(255, Math.abs(gx) + Math.abs(gy));
>>>>>>> d1c9028 (Preparar release 0.1.2)
          samples++;
        }
      }

<<<<<<< HEAD
      let density = 1 - luminanceSum / Math.max(1, samples) / 255;
      if (config.invert) density = 1 - density;
      if (config.edges || config.style === 'edge') {
        const edgeWeight = config.style === 'edge' ? 1.5 : 0.65;
        density = Math.max(density * (config.style === 'edge' ? 0.12 : 0.35), edgeSum / Math.max(1, samples) / 255 * edgeWeight);
      }
      density = Math.max(0, Math.min(1, (density - 0.5) * weight + 0.5));
      density = Math.round(density * (effectiveLevels - 1)) / (effectiveLevels - 1);
      const glyphIndex = Math.min(glyphs.length - 1, Math.round(density * (glyphs.length - 1)));
      const glyph = glyphs[glyphIndex];
=======
      const idx = row * cols + col;
      const invSamples = 1 / Math.max(1, samples);
      cellRGrid[idx] = rSum * invSamples;
      cellGGrid[idx] = gSum * invSamples;
      cellBGrid[idx] = bSum * invSamples;

      const avgEdge = edgeSum * invSamples / 255;
      edgeStrengthGrid[idx] = avgEdge;
      edgeGxGrid[idx] = gxSignedSum * invSamples;
      edgeGyGrid[idx] = gySignedSum * invSamples;

      let density = 1 - (luminanceSum * invSamples) / 255;
      if (config.invert) density = 1 - density;
      if (config.edges || config.style === 'edge') {
        const edgeWeight = config.style === 'edge' ? 1.5 : 0.65;
        density = Math.max(density * (config.style === 'edge' ? 0.12 : 0.35), avgEdge * edgeWeight);
      }
      densityGrid[idx] = Math.max(0, Math.min(1, (density - 0.5) * weight + 0.5));
    }
  }

  for (let row = 0; row < rows; row++) {
    const cellY = row * glyphHeight;
    const endY = Math.min(height, cellY + glyphHeight);
    for (let col = 0; col < cols; col++) {
      const cellX = col * glyphWidth;
      const endX = Math.min(width, cellX + glyphWidth);
      const cellIdx = row * cols + col;
      const rawDensity = Math.max(0, Math.min(1, densityGrid[cellIdx]));
      const quantizedDensity = Math.round(rawDensity * (effectiveLevels - 1)) / (effectiveLevels - 1);

      if (config.dither) {
        const err = rawDensity - quantizedDensity;
        if (col + 1 < cols) densityGrid[cellIdx + 1] += err * (7 / 16);
        if (row + 1 < rows) {
          if (col > 0) densityGrid[(row + 1) * cols + col - 1] += err * (3 / 16);
          densityGrid[(row + 1) * cols + col] += err * (5 / 16);
          if (col + 1 < cols) densityGrid[(row + 1) * cols + col + 1] += err * (1 / 16);
        }
      }

      const glyphIndex = Math.min(glyphs.length - 1, Math.round(quantizedDensity * (glyphs.length - 1)));
      let glyph = glyphs[glyphIndex];
      if (
        config.style === 'edge' &&
        edgeStrengthGrid[cellIdx] > 0.22 &&
        glyph !== ' '
      ) {
        glyph = pickDirectionalEdgeGlyph(edgeGxGrid[cellIdx], edgeGyGrid[cellIdx]);
      }

      const cr = cellRGrid[cellIdx];
      const cg = cellGGrid[cellIdx];
      const cb = cellBGrid[cellIdx];

      let inkColor: [number, number, number] = defaultInk;
      if (isPalette && sortedPalette) {
        const saturation = Math.max(cr, cg, cb) - Math.min(cr, cg, cb);
        if (saturation < 16) {
          // Map grayscale/low-saturation cells smoothly across the sorted palette/gradient
          const cellLum = calculateLuminance(cr, cg, cb, luminanceModel) / 255;
          const palIdx = Math.min(
            sortedPalette.length - 1,
            Math.max(0, Math.round(cellLum * (sortedPalette.length - 1))),
          );
          inkColor = sortedPalette[palIdx];
        } else {
          inkColor = findNearestPaletteColor(cr, cg, cb, palette!);
        }
        // Ensure glyph remains visible against palette background when palette has >= 2 colors
        if (
          sortedPalette.length >= 2 &&
          inkColor[0] === backgroundColor[0] &&
          inkColor[1] === backgroundColor[1] &&
          inkColor[2] === backgroundColor[2]
        ) {
          inkColor = config.invert ? sortedPalette[sortedPalette.length - 1] : sortedPalette[0];
        }
      } else if (colorMode === 'rgb') {
        inkColor = [Math.round(cr), Math.round(cg), Math.round(cb)];
      } else if (colorMode === 'tonal') {
        const qLum = Math.round(
          (calculateLuminance(cr, cg, cb, luminanceModel) / 255) * (effectiveLevels - 1),
        ) * (255 / (effectiveLevels - 1));
        const q = Math.max(0, Math.min(255, Math.round(qLum)));
        inkColor = [q, q, q];
      }
>>>>>>> d1c9028 (Preparar release 0.1.2)

      for (let y = cellY; y < endY; y++) {
        const glyphY = Math.min(6, Math.floor((y - cellY) / cellSize));
        for (let x = cellX; x < endX; x++) {
<<<<<<< HEAD
          const glyphX = Math.min(4, Math.floor((x - cellX) / cellSize));
          const ink = asciiGlyphPixel(glyph, glyphX, glyphY);
          const i = (y * width + x) * 4;
=======
          const i = (y * width + x) * 4;
          const aIn = data[i + 3];
          if (alphaConfig.mode === 'mask' && aIn < alphaConfig.threshold) {
            out[i] = 0;
            out[i + 1] = 0;
            out[i + 2] = 0;
            out[i + 3] = aIn;
            continue;
          }
          const glyphX = Math.min(4, Math.floor((x - cellX) / cellSize));
          const ink = asciiGlyphPixel(glyph, glyphX, glyphY);
>>>>>>> d1c9028 (Preparar release 0.1.2)
          const color = ink ? inkColor : backgroundColor;
          out[i] = color[0];
          out[i + 1] = color[1];
          out[i + 2] = color[2];
<<<<<<< HEAD
          out[i + 3] = alphaConfig.mode === 'opaque' ? 255 : data[i + 3];
=======
          out[i + 3] = alphaConfig.mode === 'opaque' ? 255 : aIn;
>>>>>>> d1c9028 (Preparar release 0.1.2)
        }
      }
    }
  }
  return out;
}

function processArtisticEffect(
  data: Uint8Array,
  width: number,
  height: number,
  algorithm: DitherAlgorithm,
  patternScale: number,
<<<<<<< HEAD
=======
  colorMode: ColorMode,
>>>>>>> d1c9028 (Preparar release 0.1.2)
  palette: [number, number, number][] | undefined,
  alphaConfig: AlphaConfig,
  levels: number,
  asciiConfig: AsciiConfig,
  luminanceModel: LuminanceModel,
): Uint8Array {
  if (algorithm === 'ascii') {
<<<<<<< HEAD
    return processAscii(data, width, height, levels, asciiConfig, alphaConfig, luminanceModel);
  }
  const out = new Uint8Array(data.length);
  const cell = Math.max(1, Math.round(patternScale || 2));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const lum = calculateLuminance(data[i], data[i + 1], data[i + 2]);
      let value = lum;
      if (algorithm === 'crt-scanline') {
        const scan = y % Math.max(2, cell * 2) < cell ? 1 : 0.58;
        const glow = 1 + 0.12 * Math.sin((x / Math.max(1, cell)) * Math.PI);
        value = Math.max(0, Math.min(255, lum * scan * glow));
      } else if (algorithm === 'fm-contour') {
        const left = calculateLuminance(data[Math.max(0, i - 4)], data[Math.max(0, i - 3)], data[Math.max(0, i - 2)]);
        const aboveIndex = Math.max(0, i - width * 4);
        const above = calculateLuminance(data[aboveIndex], data[aboveIndex + 1], data[aboveIndex + 2]);
        const gradient = Math.abs(lum - left) + Math.abs(lum - above);
        value = lum + Math.sin((x + y) / Math.max(1, cell) + gradient / 32) * Math.min(42, gradient);
        value = value >= 128 ? 255 : 0;
=======
    return processAscii(
      data,
      width,
      height,
      levels,
      asciiConfig,
      alphaConfig,
      luminanceModel,
      colorMode,
      palette,
    );
  }
  const out = new Uint8Array(data.length);
  const cell = Math.max(1, Math.round(patternScale || 2));
  const isPalette = colorMode === 'indexed' && palette && palette.length > 0;
  const sortedPalette = isPalette ? sortPaletteByLuminance(palette, luminanceModel) : undefined;
  const isRgb = colorMode === 'rgb';
  const effectiveLevels = Math.max(2, Math.min(64, Math.floor(levels || 2)));

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const aIn = data[i + 3];
      if (alphaConfig.mode === 'mask' && aIn < alphaConfig.threshold) {
        out[i] = 0;
        out[i + 1] = 0;
        out[i + 2] = 0;
        out[i + 3] = aIn;
        continue;
      }

      const srcR = data[i];
      const srcG = data[i + 1];
      const srcB = data[i + 2];
      const lum = calculateLuminance(srcR, srcG, srcB, luminanceModel);
      let value = lum;
      let continuousValue = lum;

      if (algorithm === 'crt-scanline') {
        const scan = y % Math.max(2, cell * 2) < cell ? 1 : 0.58;
        const glow = 1 + 0.12 * Math.sin((x / Math.max(1, cell)) * Math.PI);
        const factor = scan * glow;
        continuousValue = Math.max(0, Math.min(255, lum * factor));
        value = continuousValue;

        if (isPalette && palette && sortedPalette) {
          const mr = Math.max(0, Math.min(255, srcR * factor));
          const mg = Math.max(0, Math.min(255, srcG * factor));
          const mb = Math.max(0, Math.min(255, srcB * factor));
          const sat = Math.max(srcR, srcG, srcB) - Math.min(srcR, srcG, srcB);
          const [r, g, b] = sat < 16
            ? sortedPalette[Math.min(sortedPalette.length - 1, Math.max(0, Math.round((continuousValue / 255) * (sortedPalette.length - 1))))]
            : findNearestPaletteColor(mr, mg, mb, palette);
          out[i] = r; out[i + 1] = g; out[i + 2] = b;
          out[i + 3] = alphaConfig.mode === 'opaque' ? 255 : aIn;
          continue;
        }
        if (isRgb) {
          out[i] = Math.max(0, Math.min(255, Math.round(srcR * factor)));
          out[i + 1] = Math.max(0, Math.min(255, Math.round(srcG * factor)));
          out[i + 2] = Math.max(0, Math.min(255, Math.round(srcB * factor)));
          out[i + 3] = alphaConfig.mode === 'opaque' ? 255 : aIn;
          continue;
        }
      } else if (algorithm === 'fm-contour') {
        const left = calculateLuminance(data[Math.max(0, i - 4)], data[Math.max(0, i - 3)], data[Math.max(0, i - 2)], luminanceModel);
        const aboveIndex = Math.max(0, i - width * 4);
        const above = calculateLuminance(data[aboveIndex], data[aboveIndex + 1], data[aboveIndex + 2], luminanceModel);
        const gradient = Math.abs(lum - left) + Math.abs(lum - above);
        continuousValue = Math.max(
          0,
          Math.min(255, lum + Math.sin((x + y) / Math.max(1, cell) + gradient / 32) * Math.min(42, gradient)),
        );
        value = continuousValue >= 128 ? 255 : 0;
>>>>>>> d1c9028 (Preparar release 0.1.2)
      } else if (algorithm === 'print-ink') {
        let sum = 0;
        let count = 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const nx = Math.max(0, Math.min(width - 1, x + ox * cell));
          const ny = Math.max(0, Math.min(height - 1, y + oy * cell));
          const ni = (ny * width + nx) * 4;
<<<<<<< HEAD
          sum += calculateLuminance(data[ni], data[ni + 1], data[ni + 2]);
          count++;
        }
        value = (lum * 0.7 + (sum / count) * 0.3) >= 128 ? 255 : 0;
      }
      const [r, g, b] = outputColor(Math.max(0, Math.min(255, Math.round(value))), palette);
      out[i] = r; out[i + 1] = g; out[i + 2] = b;
      out[i + 3] = alphaConfig.mode === 'opaque' ? 255 : data[i + 3];
=======
          sum += calculateLuminance(data[ni], data[ni + 1], data[ni + 2], luminanceModel);
          count++;
        }
        continuousValue = Math.max(0, Math.min(255, lum * 0.7 + (sum / count) * 0.3));
        value = continuousValue >= 128 ? 255 : 0;
      }

      if (isPalette && sortedPalette) {
        const palIdx = Math.min(
          sortedPalette.length - 1,
          Math.max(0, Math.round((continuousValue / 255) * (sortedPalette.length - 1))),
        );
        const [r, g, b] = sortedPalette[palIdx];
        out[i] = r; out[i + 1] = g; out[i + 2] = b;
      } else if (isRgb) {
        const scale = lum > 1e-3 ? continuousValue / lum : 0;
        const step = 255 / (effectiveLevels - 1);
        const quant = (v: number) => Math.max(0, Math.min(255, Math.round(Math.round(v / step) * step)));
        out[i] = quant(srcR * scale);
        out[i + 1] = quant(srcG * scale);
        out[i + 2] = quant(srcB * scale);
      } else {
        const [r, g, b] = outputColor(Math.max(0, Math.min(255, Math.round(value))), undefined);
        out[i] = r; out[i + 1] = g; out[i + 2] = b;
      }
      out[i + 3] = alphaConfig.mode === 'opaque' ? 255 : aIn;
>>>>>>> d1c9028 (Preparar release 0.1.2)
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Bayer Matrix Generation
// ---------------------------------------------------------------------------
function generateBayerMatrix(size: number): number[][] {
  if (size === 2) {
    return [
      [0, 2],
      [3, 1],
    ];
  }
  const halfSize = size / 2;
  const smaller = generateBayerMatrix(halfSize);
  const matrix: number[][] = Array.from({ length: size }, () => new Array(size));

  for (let y = 0; y < halfSize; y++) {
    for (let x = 0; x < halfSize; x++) {
      const val = 4 * smaller[y][x];
      matrix[y][x] = val;
      matrix[y][x + halfSize] = val + 2;
      matrix[y + halfSize][x] = val + 3;
      matrix[y + halfSize][x + halfSize] = val + 1;
    }
  }

  return matrix;
}

const BAYER_MATRICES: Record<number, number[][]> = {
  2: generateBayerMatrix(2),
  4: generateBayerMatrix(4),
  8: generateBayerMatrix(8),
  16: generateBayerMatrix(16),
};

// ---------------------------------------------------------------------------
// Luminance Calculation
// ---------------------------------------------------------------------------
export function calculateLuminance(
  r: number,
  g: number,
  b: number,
  model: LuminanceModel = 'bt601'
): number {
  if (model === 'bt709') {
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  // ITU-R BT.601
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

// ---------------------------------------------------------------------------
// Nearest Palette Match
// ---------------------------------------------------------------------------
function findNearestPaletteColor(
  r: number,
  g: number,
  b: number,
  palette: [number, number, number][]
): [number, number, number] {
  let bestDist = Infinity;
  let bestColor: [number, number, number] = palette[0] || [0, 0, 0];

  for (let i = 0; i < palette.length; i++) {
    const col = palette[i];
    const dr = r - col[0];
    const dg = g - col[1];
    const db = b - col[2];
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      bestColor = col;
      if (dist === 0) break;
    }
  }

  return bestColor;
}

// ---------------------------------------------------------------------------
// DPI / Resampling Helpers (DOM-free, pure typed arrays)
// ---------------------------------------------------------------------------
const REFERENCE_DPI = 150;

/** Nearest-neighbor resample – pure typed array, no DOM */
function resampleNearest(
  src: Uint8Array,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Uint8Array {
  const dst = new Uint8Array(dstW * dstH * 4);
  const xRatio = srcW / dstW;
  const yRatio = srcH / dstH;
  for (let y = 0; y < dstH; y++) {
    const sy = Math.min(Math.floor(y * yRatio), srcH - 1);
    for (let x = 0; x < dstW; x++) {
      const sx = Math.min(Math.floor(x * xRatio), srcW - 1);
      const si = (sy * srcW + sx) * 4;
      const di = (y * dstW + x) * 4;
      dst[di] = src[si];
      dst[di + 1] = src[si + 1];
      dst[di + 2] = src[si + 2];
      dst[di + 3] = src[si + 3];
    }
  }
  return dst;
}

/** Bilinear resample – pure typed array, no DOM */
function resampleBilinear(
  src: Uint8Array,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Uint8Array {
  const dst = new Uint8Array(dstW * dstH * 4);
  const xRatio = srcW / dstW;
  const yRatio = srcH / dstH;

  for (let y = 0; y < dstH; y++) {
    const fy = y * yRatio;
    const y0 = Math.floor(fy);
    const y1 = Math.min(y0 + 1, srcH - 1);
    const ty = fy - y0;

    for (let x = 0; x < dstW; x++) {
      const fx = x * xRatio;
      const x0 = Math.floor(fx);
      const x1 = Math.min(x0 + 1, srcW - 1);
      const tx = fx - x0;

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = (y0 * srcW + x1) * 4;
      const i01 = (y1 * srcW + x0) * 4;
      const i11 = (y1 * srcW + x1) * 4;

      const di = (y * dstW + x) * 4;
      for (let c = 0; c < 4; c++) {
        const top = src[i00 + c] + (src[i10 + c] - src[i00 + c]) * tx;
        const bot = src[i01 + c] + (src[i11 + c] - src[i01 + c]) * tx;
        dst[di + c] = Math.round(top + (bot - top) * ty);
      }
    }
  }
  return dst;
}

/** Box blur (separable) applied in place on a Uint8Array RGBA buffer */
function boxBlurChannel(
  data: Float32Array,
  width: number,
  height: number,
  radius: number
): Float32Array {
  const out = new Float32Array(data.length);
  const r = Math.max(1, Math.round(radius));
  const kSize = 2 * r + 1;

  // Horizontal pass
  const temp = new Float32Array(data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) {
        const nx = Math.max(0, Math.min(width - 1, x + k));
        sum += data[y * width + nx];
      }
      temp[y * width + x] = sum / kSize;
    }
  }
  // Vertical pass
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) {
        const ny = Math.max(0, Math.min(height - 1, y + k));
        sum += temp[ny * width + x];
      }
      out[y * width + x] = sum / kSize;
    }
  }
  return out;
}

/** Apply separable box blur to RGBA image (skips alpha) */
function applyBoxBlur(data: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  const totalPixels = width * height;
  const rCh = new Float32Array(totalPixels);
  const gCh = new Float32Array(totalPixels);
  const bCh = new Float32Array(totalPixels);

  for (let i = 0; i < totalPixels; i++) {
    rCh[i] = data[i * 4];
    gCh[i] = data[i * 4 + 1];
    bCh[i] = data[i * 4 + 2];
  }

  const rBlur = boxBlurChannel(rCh, width, height, radius);
  const gBlur = boxBlurChannel(gCh, width, height, radius);
  const bBlur = boxBlurChannel(bCh, width, height, radius);

  const out = new Uint8Array(data.length);
  for (let i = 0; i < totalPixels; i++) {
    out[i * 4] = Math.max(0, Math.min(255, Math.round(rBlur[i])));
    out[i * 4 + 1] = Math.max(0, Math.min(255, Math.round(gBlur[i])));
    out[i * 4 + 2] = Math.max(0, Math.min(255, Math.round(bBlur[i])));
    out[i * 4 + 3] = data[i * 4 + 3];
  }
  return out;
}

/** Preserve-details resample: bilinear + mild unsharp mask for downscaling */
function resamplePreserveDetails(
  src: Uint8Array,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Uint8Array {
  const bilinear = resampleBilinear(src, srcW, srcH, dstW, dstH);
  // Apply light sharpening (strength ~30) after downscale to recover detail
  if (dstW < srcW || dstH < srcH) {
    const blurred = applyBoxBlur(bilinear, dstW, dstH, 1);
    const strength = 0.3;
    const out = new Uint8Array(bilinear.length);
    for (let i = 0; i < bilinear.length; i++) {
      if ((i % 4) === 3) {
        out[i] = bilinear[i]; // alpha unchanged
      } else {
        out[i] = Math.max(0, Math.min(255, Math.round(bilinear[i] + strength * (bilinear[i] - blurred[i]))));
      }
    }
    return out;
  }
  return bilinear;
}

// ---------------------------------------------------------------------------
// Preprocessing Adjustments (Brightness, Contrast, Gamma, Invert)
// + Phase 2: Blur, Denoise, Sharpen, Noise
// ---------------------------------------------------------------------------
export function applyAdjustments(
  data: Uint8Array | Uint8ClampedArray,
  adjustments?: PreprocessingAdjustments
): Uint8Array {
  const len = data.length;
  const out = new Uint8Array(len);

  if (!adjustments) {
    out.set(data);
    return out;
  }

  const { brightness, contrast, gamma, invert } = adjustments;
<<<<<<< HEAD
=======
  const exposure = adjustments.exposure ?? 0;
  const shadows = adjustments.shadows ?? 0;
  const highlights = adjustments.highlights ?? 0;
  const saturation = adjustments.saturation ?? 0;
  const temperature = adjustments.temperature ?? 0;
  const posterize = adjustments.posterize ?? 0;

>>>>>>> d1c9028 (Preparar release 0.1.2)
  // Phase 2 fields with safe defaults (backward compatible)
  const sharpenStrength = adjustments.sharpenStrength ?? 0;
  const noise = adjustments.noise ?? 0;
  const denoise = adjustments.denoise ?? 0;
  const blur = adjustments.blur ?? 0;

  const hasBasicAdjustments =
<<<<<<< HEAD
    brightness !== 0 || contrast !== 0 || gamma !== 1.0 || invert;
=======
    brightness !== 0 ||
    contrast !== 0 ||
    gamma !== 1.0 ||
    invert ||
    exposure !== 0 ||
    shadows !== 0 ||
    highlights !== 0 ||
    saturation !== 0 ||
    temperature !== 0 ||
    posterize >= 2;
>>>>>>> d1c9028 (Preparar release 0.1.2)
  const hasEffects =
    sharpenStrength > 0 || noise > 0 || denoise > 0 || blur > 0;

  if (!hasBasicAdjustments && !hasEffects) {
    out.set(data);
    return out;
  }

<<<<<<< HEAD
  // Step 1: Build LUT for: invert → brightness → contrast → gamma
=======
  // Step 1: Build LUT for: invert → exposure → brightness → contrast → shadows/highlights → gamma → posterize
>>>>>>> d1c9028 (Preparar release 0.1.2)
  const lut = new Uint8Array(256);
  // Contrast factor: contrast is -100 to 100
  const cFactor = (259 * (contrast + 255)) / (255 * (259 - contrast));
  const invGamma = 1 / Math.max(0.01, gamma);
<<<<<<< HEAD
=======
  const expFactor = exposure !== 0 ? Math.pow(2, exposure) : 1;
>>>>>>> d1c9028 (Preparar release 0.1.2)

  for (let i = 0; i < 256; i++) {
    let v = i;

    // Invert
    if (invert) {
      v = 255 - v;
    }

<<<<<<< HEAD
=======
    // Exposure (-2.0 to +2.0 EV)
    if (exposure !== 0) {
      v = v * expFactor;
    }

>>>>>>> d1c9028 (Preparar release 0.1.2)
    // Brightness (-100 to 100)
    v = v + (brightness * 255) / 100;

    // Contrast
    v = cFactor * (v - 128) + 128;

<<<<<<< HEAD
    // Clamp before gamma
    v = Math.max(0, Math.min(255, v));

=======
    // Clamp before tonal curve & gamma
    v = Math.max(0, Math.min(255, v));

    // Shadows & Highlights tonal recovery/boost
    if (shadows !== 0 || highlights !== 0) {
      const t = v / 255;
      const wShadow = (1 - t) * (1 - t);
      const wHighlight = t * t;
      v += (shadows / 100) * 64 * wShadow + (highlights / 100) * 64 * wHighlight;
      v = Math.max(0, Math.min(255, v));
    }

>>>>>>> d1c9028 (Preparar release 0.1.2)
    // Gamma correction
    if (gamma !== 1.0) {
      v = 255 * Math.pow(v / 255, invGamma);
    }

<<<<<<< HEAD
    lut[i] = Math.max(0, Math.min(255, Math.round(v)));
  }

  for (let i = 0; i < len; i += 4) {
    out[i] = lut[data[i]];
    out[i + 1] = lut[data[i + 1]];
    out[i + 2] = lut[data[i + 2]];
    out[i + 3] = data[i + 3]; // Preserve alpha for alpha pipeline
=======
    // Pre-quantization posterize (2..16 levels)
    if (posterize >= 2) {
      const levelsMinusOne = posterize - 1;
      v = Math.round((Math.round((v / 255) * levelsMinusOne) / levelsMinusOne) * 255);
    }

    lut[i] = Math.max(0, Math.min(255, Math.round(v)));
  }

  const hasColorAdjust = saturation !== 0 || temperature !== 0;
  if (!hasColorAdjust) {
    for (let i = 0; i < len; i += 4) {
      out[i] = lut[data[i]];
      out[i + 1] = lut[data[i + 1]];
      out[i + 2] = lut[data[i + 2]];
      out[i + 3] = data[i + 3]; // Preserve alpha for alpha pipeline
    }
  } else {
    const tempShift = (temperature / 100) * 40;
    const satFactor = 1 + saturation / 100;
    for (let i = 0; i < len; i += 4) {
      let r = lut[data[i]];
      let g = lut[data[i + 1]];
      let b = lut[data[i + 2]];

      if (temperature !== 0) {
        r = Math.max(0, Math.min(255, r + tempShift));
        b = Math.max(0, Math.min(255, b - tempShift));
      }

      if (saturation !== 0) {
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = Math.max(0, Math.min(255, Math.round(luma + (r - luma) * satFactor)));
        g = Math.max(0, Math.min(255, Math.round(luma + (g - luma) * satFactor)));
        b = Math.max(0, Math.min(255, Math.round(luma + (b - luma) * satFactor)));
      }

      out[i] = r;
      out[i + 1] = g;
      out[i + 2] = b;
      out[i + 3] = data[i + 3]; // Preserve alpha for alpha pipeline
    }
>>>>>>> d1c9028 (Preparar release 0.1.2)
  }

  if (!hasEffects) {
    return out;
  }

  // NOTE: width/height are not available here — effects that need them are applied
  // at the processDither level (see applyEffectsWithDimensions below).
  return out;
}

/**
 * Apply spatial image effects (blur, denoise, sharpen, noise) given explicit dimensions.
 * This is called inside processDither after the basic LUT adjustments.
 * Application order: blur → denoise → sharpen → noise
 */
export function applyEffectsWithDimensions(
  data: Uint8Array,
  width: number,
  height: number,
  adjustments: PreprocessingAdjustments
): Uint8Array {
  const sharpenStrength = adjustments.sharpenStrength ?? 0;
  const sharpenRadius = adjustments.sharpenRadius ?? 1.0;
  const noise = adjustments.noise ?? 0;
  const denoise = adjustments.denoise ?? 0;
  const blur = adjustments.blur ?? 0;

  const hasEffects = sharpenStrength > 0 || noise > 0 || denoise > 0 || blur > 0;
  if (!hasEffects) return data;

  let current = new Uint8Array(data.length);
  current.set(data);

  // 1. Blur (gaussian approximated by box blur)
  if (blur > 0) {
    const blurred = applyBoxBlur(current, width, height, blur);
    current = new Uint8Array(blurred.length);
    current.set(blurred);
  }

  // 2. Denoise (3x3 box blur blend)
  if (denoise > 0) {
    const strength = denoise / 100;
    const blurred = applyBoxBlur(current, width, height, 1);
    const next = new Uint8Array(current.length);
    for (let i = 0; i < current.length; i++) {
      if ((i % 4) === 3) {
        next[i] = current[i];
      } else {
        next[i] = Math.max(0, Math.min(255, Math.round(current[i] * (1 - strength) + blurred[i] * strength)));
      }
    }
    current = next;
  }

  // 3. Sharpen (unsharp mask): out = clamp(pixel + strength/100 * (pixel - blurred))
  if (sharpenStrength > 0) {
    const radius = Math.max(0.5, sharpenRadius);
    const blurred = applyBoxBlur(current, width, height, radius);
    const s = sharpenStrength / 100;
    const next = new Uint8Array(current.length);
    for (let i = 0; i < current.length; i++) {
      if ((i % 4) === 3) {
        next[i] = current[i];
      } else {
        next[i] = Math.max(0, Math.min(255, Math.round(current[i] + s * (current[i] - blurred[i]))));
      }
    }
    current = next;
  }

  // 4. Noise (uniform random noise per channel)
  if (noise > 0) {
    const amplitude = noise * 1.28;
    const next = new Uint8Array(current.length);
    for (let i = 0; i < current.length; i++) {
      if ((i % 4) === 3) {
        next[i] = current[i];
      } else {
        const delta = (Math.random() * 2 - 1) * amplitude;
        next[i] = Math.max(0, Math.min(255, Math.round(current[i] + delta)));
      }
    }
    current = next;
  }

  return current;
}

// ---------------------------------------------------------------------------
// Phase 3 — Tonal Mapping (post-processing after dithering)
// ---------------------------------------------------------------------------

/** Parse a hex color string like '#rrggbb' or '#rgb' to [r, g, b] */
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  if (h.length === 3) {
    const r = parseInt(h[0] + h[0], 16);
    const g = parseInt(h[1] + h[1], 16);
    const b = parseInt(h[2] + h[2], 16);
    return [r, g, b];
  }
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return [r, g, b];
}

/**
 * Apply tonal mapping as a post-processing step after dithering.
 * Not applied to indexed palettes or RGB-preserving output.
 */
export function applyTonalMapping(
  ditheredRgba: Uint8Array,
  mapping: TonalMapping,
  colorMode: ColorMode
): Uint8Array {
  // Never remap indexed palette or original RGB colors.
  if (colorMode === 'indexed' || colorMode === 'rgb') return ditheredRgba;
  if (!mapping.enabled) return ditheredRgba;

  const out = new Uint8Array(ditheredRgba.length);
  const len = ditheredRgba.length;

  const [inkR, inkG, inkB] = hexToRgb(mapping.inkColor);
  const [bgR, bgG, bgB] = hexToRgb(mapping.bgColor);
  const [hlR, hlG, hlB] = hexToRgb(mapping.highlights);
  const [midR, midG, midB] = hexToRgb(mapping.midtones);
  const [shR, shG, shB] = hexToRgb(mapping.shadows);

  const hiThresh = mapping.highlightThreshold;
  const shThresh = mapping.shadowThreshold;

  // 1-color mode: use inkColor for ink pixels, bgColor for background
  const _isOneColorMode = (mapping.inkColor !== '#000000' || mapping.bgColor !== '#ffffff')
    && mapping.inkColor !== mapping.highlights; // detect mode from UI toggle via sentinel values
  void _isOneColorMode;

  for (let i = 0; i < len; i += 4) {
    const r = ditheredRgba[i];
    const g = ditheredRgba[i + 1];
    const b = ditheredRgba[i + 2];
    const a = ditheredRgba[i + 3];

    // Compute luminance of dithered pixel
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    let nr: number, ng: number, nb: number;

    if (colorMode === 'mono' || colorMode === 'one-color') {
      // Background: "ink-off" pixels (lum >= 200 in mono output)
      const isBackground = lum >= 200;
      if (isBackground) {
        nr = bgR; ng = bgG; nb = bgB;
      } else {
        nr = inkR; ng = inkG; nb = inkB;
      }
    } else {
      // tonal / rgb: map via threshold zones
      if (lum >= hiThresh) {
        nr = hlR; ng = hlG; nb = hlB;
      } else if (lum >= shThresh) {
        nr = midR; ng = midG; nb = midB;
      } else {
        nr = shR; ng = shG; nb = shB;
      }
    }

    out[i] = nr;
    out[i + 1] = ng;
    out[i + 2] = nb;
    out[i + 3] = a; // keep alpha unchanged
  }

  return out;
}

// ---------------------------------------------------------------------------
// Main Processor Function
// ---------------------------------------------------------------------------
export function processDither(options: ProcessImageOptions): Uint8Array {
  const {
    width,
    height,
    rgba,
    algorithm,
    levels: rawLevels,
    colorMode,
    palette,
    alphaConfig,
    luminanceModel,
    adjustments,
    tonalMapping,
    diffusionStrength = 1,
    serpentine = false,
  } = options;

  // ── Phase 1: DPI-driven resampling ─────────────────────────────────────
  const inputDpi = adjustments?.inputDpi ?? REFERENCE_DPI;
  const resampleMethod = adjustments?.resampleMethod ?? 'nearest';
  const dpiScale = REFERENCE_DPI / inputDpi;
  const shouldResample = Math.abs(dpiScale - 1.0) > 0.001;

  if (shouldResample) {
    const scaledW = Math.max(1, Math.round(width * dpiScale));
    const scaledH = Math.max(1, Math.round(height * dpiScale));

    // Downsample (or upsample) to scaled dimensions
    const srcArr = rgba instanceof Uint8Array ? rgba : new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength);
    let scaledRgba: Uint8Array;
    if (resampleMethod === 'bilinear') {
      scaledRgba = resampleBilinear(srcArr, width, height, scaledW, scaledH);
    } else if (resampleMethod === 'preserve-details') {
      scaledRgba = resamplePreserveDetails(srcArr, width, height, scaledW, scaledH);
    } else {
      // nearest (default)
      scaledRgba = resampleNearest(srcArr, width, height, scaledW, scaledH);
    }

    // Process dither on scaled image (stripping DPI field to avoid recursion)
    const scaledAdjustments = adjustments
      ? { ...adjustments, inputDpi: REFERENCE_DPI }
      : undefined;
    const scaledHalftoneConfig = options.halftoneConfig?.documentDpi && options.halftoneConfig.screenLpi
      ? {
          ...options.halftoneConfig,
          documentDpi: options.halftoneConfig.documentDpi * dpiScale,
        }
      : options.halftoneConfig;

    const ditheredScaled = processDither({
      ...options,
      width: scaledW,
      height: scaledH,
      rgba: scaledRgba,
      adjustments: scaledAdjustments,
      halftoneConfig: scaledHalftoneConfig,
    });

    // Upscale back to original dimensions using nearest-neighbor (crisp pixels)
    return resampleNearest(ditheredScaled, scaledW, scaledH, width, height);
  }

  // ── Phase 2: Apply basic adjustments (invert, brightness, contrast, gamma) ─
  const levels = Math.max(2, Math.min(256, rawLevels || 2));
  const totalPixels = width * height;
  const afterBasicAdj = applyAdjustments(rgba, adjustments);

  // Apply spatial effects (blur, denoise, sharpen, noise) with known dimensions
  const preprocessed = adjustments
    ? applyEffectsWithDimensions(afterBasicAdj, width, height, adjustments)
    : afterBasicAdj;

  // Standalone creative modes. They operate on the already-adjusted pixels
  // and intentionally bypass scalar quantization below.
  if (algorithm === 'ascii' || algorithm === 'crt-scanline' || algorithm === 'fm-contour' || algorithm === 'print-ink') {
<<<<<<< HEAD
    return processArtisticEffect(
=======
    const artisticOut = processArtisticEffect(
>>>>>>> d1c9028 (Preparar release 0.1.2)
      preprocessed,
      width,
      height,
      algorithm,
      options.patternScale || 2,
<<<<<<< HEAD
=======
      colorMode,
>>>>>>> d1c9028 (Preparar release 0.1.2)
      colorMode === 'indexed' ? palette : undefined,
      alphaConfig,
      levels,
      { ...DEFAULT_ASCII_CONFIG, ...options.asciiConfig },
      luminanceModel,
    );
<<<<<<< HEAD
=======
    if (tonalMapping?.enabled && colorMode !== 'indexed' && !(algorithm === 'ascii' && colorMode === 'mono')) {
      return applyTonalMapping(artisticOut, tonalMapping, colorMode);
    }
    return artisticOut;
>>>>>>> d1c9028 (Preparar release 0.1.2)
  }

  const patternScale = Math.max(1, Math.floor(options.patternScale || 1));
  if (patternScale > 1) {
    const subW = Math.ceil(width / patternScale);
    const subH = Math.ceil(height / patternScale);
    const subRgba = new Uint8Array(subW * subH * 4);

    for (let sy = 0; sy < subH; sy++) {
      const y0 = sy * patternScale;
      const y1 = Math.min((sy + 1) * patternScale, height);
      for (let sx = 0; sx < subW; sx++) {
        const x0 = sx * patternScale;
        const x1 = Math.min((sx + 1) * patternScale, width);

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let aSum = 0;
        let count = 0;

        for (let y = y0; y < y1; y++) {
          const rowStart = y * width;
          for (let x = x0; x < x1; x++) {
            const idx = (rowStart + x) * 4;
            rSum += preprocessed[idx];
            gSum += preprocessed[idx + 1];
            bSum += preprocessed[idx + 2];
            aSum += preprocessed[idx + 3];
            count++;
          }
        }

        const subIdx = (sy * subW + sx) * 4;
        subRgba[subIdx] = Math.round(rSum / count);
        subRgba[subIdx + 1] = Math.round(gSum / count);
        subRgba[subIdx + 2] = Math.round(bSum / count);
        subRgba[subIdx + 3] = Math.round(aSum / count);
      }
    }

    // Process low-res dither without re-applying adjustments
    const ditheredSub = processDither({
      ...options,
      width: subW,
      height: subH,
      rgba: subRgba,
      patternScale: 1,
      adjustments: undefined,
      tonalMapping: undefined, // apply tonal mapping at full-res level
    });

    // Crisp Nearest-Neighbor Upscale back to exact (width x height)
    const out = new Uint8Array(totalPixels * 4);
    for (let y = 0; y < height; y++) {
      const sy = Math.min(Math.floor(y / patternScale), subH - 1);
      const subRow = sy * subW;
      const rowStart = y * width;
      for (let x = 0; x < width; x++) {
        const sx = Math.min(Math.floor(x / patternScale), subW - 1);
        const subIdx = (subRow + sx) * 4;
        const outIdx = (rowStart + x) * 4;

        out[outIdx] = ditheredSub[subIdx];
        out[outIdx + 1] = ditheredSub[subIdx + 1];
        out[outIdx + 2] = ditheredSub[subIdx + 2];
        out[outIdx + 3] = ditheredSub[subIdx + 3];
      }
    }
    // ── Phase 4: Apply tonal mapping (post-dither) ──────────────────────────
    if (tonalMapping?.enabled && colorMode !== 'indexed') {
      return applyTonalMapping(out, tonalMapping, colorMode);
    }
    return out;
  }

  if (algorithm === 'golden-tonal') {
<<<<<<< HEAD
    return processGoldenTonal(preprocessed, options.goldenTonalConfig, alphaConfig);
=======
    const goldenOut = processGoldenTonal(
      preprocessed,
      options.goldenTonalConfig,
      alphaConfig,
      colorMode,
      colorMode === 'indexed' ? palette : undefined,
      luminanceModel,
    );
    if (tonalMapping?.enabled && colorMode !== 'indexed') {
      return applyTonalMapping(goldenOut, tonalMapping, colorMode);
    }
    return goldenOut;
>>>>>>> d1c9028 (Preparar release 0.1.2)
  }

  const out = new Uint8Array(totalPixels * 4);

  const isPalette = colorMode === 'indexed' && palette && palette.length > 0;
  const isRgb = colorMode === 'rgb';
  const isMono = colorMode === 'mono' || colorMode === 'one-color' || (levels === 2 && !isRgb);

  // Helper for alpha output
  const resolveAlpha = (origAlpha: number): number => {
    if (alphaConfig.mode === 'opaque') return 255;
    return origAlpha;
  };

  // Check if mask threshold skips pixel
  const isAlphaMasked = (origAlpha: number): boolean => {
    return alphaConfig.mode === 'mask' && origAlpha < alphaConfig.threshold;
  };

  // Step for grayscale quantization
  const step = 255 / (levels - 1);
  const quantizeScalar = (val: number): number => {
    return Math.max(0, Math.min(255, Math.round(Math.round(val / step) * step)));
  };

  // Halftone Dot
  if (algorithm === 'halftone-dot') {
    const htConfig: HalftoneConfig = options.halftoneConfig || {
      type: 'dot',
      frequency: 16,
      angle: 45,
      intensity: 1.0,
      dotShape: 'circle',
      minRadius: 0.0,
      maxRadius: 0.7071,
    };
    const htResult = processDotHalftone({
      width,
      height,
      preprocessed,
      config: htConfig,
      colorMode,
      levels,
      palette,
      alphaConfig,
      luminanceModel,
    });
    if (tonalMapping?.enabled && colorMode !== 'indexed') {
      return applyTonalMapping(htResult, tonalMapping, colorMode);
    }
    return htResult;
  }

  // Halftone Line
  if (algorithm === 'halftone-line') {
    const htConfig: HalftoneConfig = options.halftoneConfig || {
      type: 'line',
      frequency: 16,
      angle: 0,
      intensity: 1.0,
      minRadius: 0.0,
      maxRadius: 0.5,
      phase: 0,
    };
    const htResult = processLineHalftone({
      width,
      height,
      preprocessed,
      config: htConfig,
      colorMode,
      levels,
      palette,
      alphaConfig,
      luminanceModel,
    });
    if (tonalMapping?.enabled && colorMode !== 'indexed') {
      return applyTonalMapping(htResult, tonalMapping, colorMode);
    }
    return htResult;
  }

  // Halftone Clustered Dot
  if (algorithm === 'halftone-clustered') {
    const htConfig: HalftoneConfig = options.halftoneConfig || {
      type: 'clustered-dot',
      frequency: 16,
      angle: 45,
      intensity: 1.0,
    };
    const htResult = processClusteredDotHalftone({
      width,
      height,
      preprocessed,
      config: htConfig,
      colorMode,
      levels,
      palette,
      alphaConfig,
      luminanceModel,
    });
    if (tonalMapping?.enabled && colorMode !== 'indexed') {
      return applyTonalMapping(htResult, tonalMapping, colorMode);
    }
    return htResult;
  }

<<<<<<< HEAD
=======
  if (algorithm === 'bitmap-bars') {
    const config: BitmapBarsConfig = {
      spacing: 8,
      thickness: 0.12,
      angle: 0,
      contrast: 1,
      threshold: 128,
      style: 'parallel',
      invert: false,
      ...options.bitmapBarsConfig,
    };
    const result = new Uint8Array(totalPixels * 4);
    const radians = (config.angle * Math.PI) / 180;
    const crossRadians = radians + Math.PI / 2;
    const spacing = Math.max(2, config.spacing);
    const thickness = Math.max(0, Math.min(0.8, config.thickness));
    const contrast = Math.max(0.1, config.contrast);
    const threshold = Math.max(0, Math.min(255, config.threshold));
    const background = isPalette
      ? findNearestPaletteColor(255, 255, 255, palette!)
      : [255, 255, 255] as [number, number, number];

    const coversBar = (x: number, y: number, angle: number, coverage: number) => {
      const coordinate = -x * Math.sin(angle) + y * Math.cos(angle);
      const phase = ((coordinate + spacing / 2) % spacing + spacing) % spacing;
      const distance = Math.abs((phase / spacing) - 0.5) * 2;
      return distance <= coverage;
    };

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const alpha = preprocessed[idx + 3];
        if (isAlphaMasked(alpha)) {
          result[idx + 3] = alpha;
          continue;
        }

        const red = preprocessed[idx];
        const green = preprocessed[idx + 1];
        const blue = preprocessed[idx + 2];
        const luminance = calculateLuminance(red, green, blue, luminanceModel);
        const tone = Math.max(-1, Math.min(1, (luminance - threshold) / 128));
        let darkness = Math.max(0, Math.min(1, 0.5 - (tone * contrast) / 2));
        if (config.invert) darkness = 1 - darkness;
        const coverage = thickness + darkness * (1 - thickness);
        const inBar = coversBar(x, y, radians, coverage)
          || (config.style === 'cross' && coversBar(x, y, crossRadians, coverage));

        let ink: [number, number, number];
        if (isPalette) {
          ink = findNearestPaletteColor(red, green, blue, palette!);
        } else if (isRgb) {
          ink = [
            quantizeScalar(red),
            quantizeScalar(green),
            quantizeScalar(blue),
          ];
        } else if (isMono) {
          ink = [0, 0, 0];
        } else {
          const value = quantizeScalar(luminance);
          ink = [value, value, value];
        }

        const color = inBar ? ink : background;
        result[idx] = color[0];
        result[idx + 1] = color[1];
        result[idx + 2] = color[2];
        result[idx + 3] = resolveAlpha(alpha);
      }
    }

    if (tonalMapping?.enabled && colorMode !== 'indexed') {
      return applyTonalMapping(result, tonalMapping, colorMode);
    }
    return result;
  }

>>>>>>> d1c9028 (Preparar release 0.1.2)
  const printHalftoneStyles: Partial<Record<DitherAlgorithm, PrintHalftoneStyle>> = {
    'halftone-cross-hatch': 'cross-hatch',
    'halftone-stochastic': 'stochastic',
    'halftone-xerox-grain': 'xerox-grain',
    'halftone-rosette': 'rosette',
  };
  const printStyle = printHalftoneStyles[algorithm];
  if (printStyle) {
    const htConfig: HalftoneConfig = options.halftoneConfig ?? {
      type: printStyle,
      frequency: 5,
      angle: 45,
      intensity: 1,
      documentDpi: 300,
      screenLpi: 60,
      dotDiameterMm: 0.6,
      dotGain: 0,
      jitter: 0,
      seed: 0,
      maxRadius: 0.7071,
    };
    const htResult = processPrintHalftone({
      width,
      height,
      preprocessed,
      config: htConfig,
      colorMode,
      levels,
      palette,
      alphaConfig,
      luminanceModel,
    }, printStyle);
    if (tonalMapping?.enabled && colorMode !== 'indexed') {
      return applyTonalMapping(htResult, tonalMapping, colorMode);
    }
    return htResult;
  }

  // 1. Threshold
  if (algorithm === 'threshold') {
    for (let y = 0; y < height; y++) {
      const reverse = serpentine && (y % 2 === 1);
      for (let step = 0; step < width; step++) {
        const x = reverse ? width - 1 - step : step;
        const idx = (y * width + x) * 4;
        const aIn = preprocessed[idx + 3];

        if (isAlphaMasked(aIn)) {
          out[idx] = 0;
          out[idx + 1] = 0;
          out[idx + 2] = 0;
          out[idx + 3] = aIn;
          continue;
        }

        const r = preprocessed[idx];
        const g = preprocessed[idx + 1];
        const b = preprocessed[idx + 2];

        if (isPalette) {
          const [qr, qg, qb] = findNearestPaletteColor(r, g, b, palette!);
          out[idx] = qr;
          out[idx + 1] = qg;
          out[idx + 2] = qb;
<<<<<<< HEAD
=======
        } else if (isRgb) {
          out[idx] = quantizeScalar(r);
          out[idx + 1] = quantizeScalar(g);
          out[idx + 2] = quantizeScalar(b);
>>>>>>> d1c9028 (Preparar release 0.1.2)
        } else {
          const lum = calculateLuminance(r, g, b, luminanceModel);
          const q = quantizeScalar(lum);
          out[idx] = q;
          out[idx + 1] = q;
          out[idx + 2] = q;
        }

        out[idx + 3] = resolveAlpha(aIn);
      }
    }
    if (tonalMapping?.enabled && colorMode !== 'indexed') {
      return applyTonalMapping(out, tonalMapping, colorMode);
    }
    return out;
  }

  // 2. Ordered Bayer Dithering
  if (algorithm.startsWith('bayer-')) {
    const size = parseInt(algorithm.replace('bayer-', '').split('x')[0], 10) || 8;
    const matrix = BAYER_MATRICES[size] || BAYER_MATRICES[8];
    const matrixTotal = size * size;

    for (let y = 0; y < height; y++) {
      const matRow = matrix[y % size];
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const aIn = preprocessed[idx + 3];

        if (isAlphaMasked(aIn)) {
          out[idx] = 0;
          out[idx + 1] = 0;
          out[idx + 2] = 0;
          out[idx + 3] = aIn;
          continue;
        }

        const r = preprocessed[idx];
        const g = preprocessed[idx + 1];
        const b = preprocessed[idx + 2];
        const mVal = matRow[x % size];
        // Normalized threshold in [-0.5, 0.5]
        const normalizedThreshold = (mVal + 0.5) / matrixTotal - 0.5;

        if (isPalette) {
          // Ordered color palette dithering
          const spread = 255 / Math.sqrt(palette!.length);
          const bias = normalizedThreshold * spread;
          const qr = Math.max(0, Math.min(255, r + bias));
          const qg = Math.max(0, Math.min(255, g + bias));
          const qb = Math.max(0, Math.min(255, b + bias));
          const [fr, fg, fb] = findNearestPaletteColor(qr, qg, qb, palette!);
          out[idx] = fr;
          out[idx + 1] = fg;
          out[idx + 2] = fb;
        } else if (isRgb) {
          const bias = normalizedThreshold * step;
          out[idx] = quantizeScalar(Math.max(0, Math.min(255, r + bias)));
          out[idx + 1] = quantizeScalar(Math.max(0, Math.min(255, g + bias)));
          out[idx + 2] = quantizeScalar(Math.max(0, Math.min(255, b + bias)));
        } else if (isMono) {
          const lum = calculateLuminance(r, g, b, luminanceModel);
          const threshold = ((mVal + 0.5) / matrixTotal) * 255;
          const val = lum >= threshold ? 255 : 0;
          out[idx] = val;
          out[idx + 1] = val;
          out[idx + 2] = val;
        } else {
          // Multilevel grayscale
          const lum = calculateLuminance(r, g, b, luminanceModel);
          const bias = normalizedThreshold * step;
          const biasedLum = Math.max(0, Math.min(255, lum + bias));
          const q = quantizeScalar(biasedLum);
          out[idx] = q;
          out[idx + 1] = q;
          out[idx + 2] = q;
        }

        out[idx + 3] = resolveAlpha(aIn);
      }
    }
    if (tonalMapping?.enabled && colorMode !== 'indexed') {
      return applyTonalMapping(out, tonalMapping, colorMode);
    }
    return out;
  }

  // 3. Error Diffusion
  const diffusionKernel = getDiffusionKernel(algorithm);

  if (isPalette || isRgb) {
    // RGB error diffusion buffers
    const errR = new Float32Array(totalPixels);
    const errG = new Float32Array(totalPixels);
    const errB = new Float32Array(totalPixels);

    for (let i = 0; i < totalPixels; i++) {
      const pIdx = i * 4;
      errR[i] = preprocessed[pIdx];
      errG[i] = preprocessed[pIdx + 1];
      errB[i] = preprocessed[pIdx + 2];
    }

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pIdx = y * width + x;
        const oIdx = pIdx * 4;
        const aIn = preprocessed[oIdx + 3];

        if (isAlphaMasked(aIn)) {
          out[oIdx] = 0;
          out[oIdx + 1] = 0;
          out[oIdx + 2] = 0;
          out[oIdx + 3] = aIn;
          continue;
        }

        const cr = Math.max(0, Math.min(255, errR[pIdx]));
        const cg = Math.max(0, Math.min(255, errG[pIdx]));
        const cb = Math.max(0, Math.min(255, errB[pIdx]));

        const [qr, qg, qb] = isPalette
          ? findNearestPaletteColor(cr, cg, cb, palette!)
          : [quantizeScalar(cr), quantizeScalar(cg), quantizeScalar(cb)];

        out[oIdx] = qr;
        out[oIdx + 1] = qg;
        out[oIdx + 2] = qb;
        out[oIdx + 3] = resolveAlpha(aIn);

        const er = cr - qr;
        const eg = cg - qg;
        const eb = cb - qb;

        for (const [dx, dy, weight] of diffusionKernel.taps) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
            const ni = ny * width + nx;
            const share = (weight / diffusionKernel.divisor) * Math.max(0, Math.min(1, diffusionStrength));
            errR[ni] += er * share;
            errG[ni] += eg * share;
            errB[ni] += eb * share;
          }
        }
      }
    }
    if (tonalMapping?.enabled && colorMode !== 'indexed') {
      return applyTonalMapping(out, tonalMapping, colorMode);
    }
    return out;
  }

  // Grayscale / Mono error diffusion buffer
  const errorBuf = new Float32Array(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    const pIdx = i * 4;
    errorBuf[i] = calculateLuminance(
      preprocessed[pIdx],
      preprocessed[pIdx + 1],
      preprocessed[pIdx + 2],
      luminanceModel
    );
  }

  for (let y = 0; y < height; y++) {
    const reverse = serpentine && (y % 2 === 1);
    for (let step = 0; step < width; step++) {
      const x = reverse ? width - 1 - step : step;
      const pIdx = y * width + x;
      const oIdx = pIdx * 4;
      const aIn = preprocessed[oIdx + 3];

      if (isAlphaMasked(aIn)) {
        out[oIdx] = 0;
        out[oIdx + 1] = 0;
        out[oIdx + 2] = 0;
        out[oIdx + 3] = aIn;
        continue;
      }

      const currentVal = Math.max(0, Math.min(255, errorBuf[pIdx]));
      const quantizedVal = isMono
        ? currentVal >= 128 ? 255 : 0
        : quantizeScalar(currentVal);

      out[oIdx] = quantizedVal;
      out[oIdx + 1] = quantizedVal;
      out[oIdx + 2] = quantizedVal;
      out[oIdx + 3] = resolveAlpha(aIn);

      const err = currentVal - quantizedVal;

      for (const [dx, dy, weight] of diffusionKernel.taps) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          errorBuf[ny * width + nx] += (err * weight / diffusionKernel.divisor) * Math.max(0, Math.min(1, diffusionStrength));
        }
      }
    }
  }

  if (tonalMapping?.enabled && colorMode !== 'indexed') {
    return applyTonalMapping(out, tonalMapping, colorMode);
  }

  return out;
}
