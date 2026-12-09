/**
 * RustBridge — Integration Interface for Rust Dithering Engine
 *
 * This module defines the contract and bridge for executing dithering
 * algorithms. Unification plan: Migrate all logic to Rust core and 
 * interface via WASM (Web/Preview) or NAPI-RS (Tauri Native).
 */
import type { ImageBuffer } from '../corpus/types';

// TODO: Phase out stub implementations once Rust core is fully integrated via WASM.
// Logic remains in ./rust-engine/ for now as the single source of truth.


export type DitherAlgorithm =
  | 'floyd-steinberg'
  | 'atkinson'
  | 'burkes'
  | 'jarvis-judice-ninke'
  | 'stucki'
  | 'sierra-3'
  | 'sierra-2'
  | 'sierra-lite'
  | 'bayer-2x2'
  | 'bayer-4x4'
  | 'bayer-8x8'
  | 'bayer-16x16'
  | 'threshold'
  | 'halftone-dot'
  | 'halftone-line'
  | 'random-noise';

export interface DitherConfig {
  algorithm: DitherAlgorithm;
  levels?: number;
  colorMode?: 'mono' | 'tonal' | 'indexed' | 'rgb';
  palette?: number[][]; // e.g. [[0,0,0], [255,255,255]]
  preprocessing?: {
    blur?: number;
    sharpen?: number;
    brightness?: number;
    contrast?: number;
  };
  postprocessing?: {
    inkBleed?: number;
    rounding?: number;
    pixelDispersion?: number;
  };
}

export interface EngineStatus {
  available: boolean;
  backend: 'stub' | 'napi' | 'wasm' | 'ffi' | 'subprocess';
  version: string;
  capabilities: DitherAlgorithm[];
  rustEnginePath?: string;
}

export interface EngineResult {
  output: ImageBuffer;
  durationMs: number;
  algorithm: string;
  engineBackend: string;
}

const SUPPORTED_ALGORITHMS: DitherAlgorithm[] = [
  'threshold',
  'bayer-2x2',
  'bayer-4x4',
  'bayer-8x8',
  'bayer-16x16',
  'floyd-steinberg',
  'atkinson',
];

/** Return current engine status */
export function getEngineStatus(): EngineStatus {
  // Can check for pre-compiled native .node or wasm file in dist/native
  return {
    available: true,
    backend: 'stub',
    version: '0.1.0-ts-reference',
    capabilities: SUPPORTED_ALGORITHMS,
  };
}

// ---------------------------------------------------------------------------
// Bayer Matrix Generation (Kronecker product)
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

// ---------------------------------------------------------------------------
// Pure TS Reference Implementations
// ---------------------------------------------------------------------------

/** Simple thresholding to black / white */
export function stubThresholdDither(input: ImageBuffer, levels: number = 2): ImageBuffer {
  const total = input.width * input.height;
  const out = new Uint8Array(total * 4);
  const step = 255 / (levels - 1);

  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    // Luminance formula (ITU-R BT.601)
    const lum = 0.299 * input.data[idx] + 0.587 * input.data[idx + 1] + 0.114 * input.data[idx + 2];
    const quantized = Math.min(255, Math.round(Math.round(lum / step) * step));

    out[idx] = quantized;
    out[idx + 1] = quantized;
    out[idx + 2] = quantized;
    out[idx + 3] = input.data[idx + 3];
  }

  return {
    width: input.width,
    height: input.height,
    data: out,
    channels: 4,
  };
}

/** Ordered Bayer Dithering */
export function stubBayerDither(input: ImageBuffer, matrixSize: number = 8): ImageBuffer {
  const matrix = generateBayerMatrix(matrixSize);
  const scale = matrixSize * matrixSize;
  const total = input.width * input.height;
  const out = new Uint8Array(total * 4);

  for (let y = 0; y < input.height; y++) {
    for (let x = 0; x < input.width; x++) {
      const idx = (y * input.width + x) * 4;
      const lum = 0.299 * input.data[idx] + 0.587 * input.data[idx + 1] + 0.114 * input.data[idx + 2];
      const threshold = ((matrix[y % matrixSize][x % matrixSize] + 0.5) / scale) * 255;
      const val = lum >= threshold ? 255 : 0;

      out[idx] = val;
      out[idx + 1] = val;
      out[idx + 2] = val;
      out[idx + 3] = input.data[idx + 3];
    }
  }

  return {
    width: input.width,
    height: input.height,
    data: out,
    channels: 4,
  };
}

/** Floyd-Steinberg Error Diffusion */
export function stubFloydSteinberg(input: ImageBuffer): ImageBuffer {
  const { width, height } = input;
  // Use floating point error buffer for luminance
  const errorBuf = new Float32Array(width * height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      errorBuf[y * width + x] =
        0.299 * input.data[idx] + 0.587 * input.data[idx + 1] + 0.114 * input.data[idx + 2];
    }
  }

  const out = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pIdx = y * width + x;
      const oldVal = errorBuf[pIdx];
      const newVal = oldVal >= 128 ? 255 : 0;
      const err = oldVal - newVal;

      const oIdx = pIdx * 4;
      out[oIdx] = newVal;
      out[oIdx + 1] = newVal;
      out[oIdx + 2] = newVal;
      out[oIdx + 3] = 255;

      // Distribute error: [- X 7; 3 5 1] / 16
      if (x + 1 < width) {
        errorBuf[y * width + (x + 1)] += (err * 7) / 16;
      }
      if (y + 1 < height) {
        if (x - 1 >= 0) {
          errorBuf[(y + 1) * width + (x - 1)] += (err * 3) / 16;
        }
        errorBuf[(y + 1) * width + x] += (err * 5) / 16;
        if (x + 1 < width) {
          errorBuf[(y + 1) * width + (x + 1)] += (err * 1) / 16;
        }
      }
    }
  }

  return {
    width,
    height,
    data: out,
    channels: 4,
  };
}

/** Atkinson Error Diffusion (6/8 of error distributed) */
export function stubAtkinson(input: ImageBuffer): ImageBuffer {
  const { width, height } = input;
  const errorBuf = new Float32Array(width * height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      errorBuf[y * width + x] =
        0.299 * input.data[idx] + 0.587 * input.data[idx + 1] + 0.114 * input.data[idx + 2];
    }
  }

  const out = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pIdx = y * width + x;
      const oldVal = errorBuf[pIdx];
      const newVal = oldVal >= 128 ? 255 : 0;
      const err = oldVal - newVal;

      const oIdx = pIdx * 4;
      out[oIdx] = newVal;
      out[oIdx + 1] = newVal;
      out[oIdx + 2] = newVal;
      out[oIdx + 3] = 255;

      const part = err / 8;
      // Atkinson kernel:
      // [  *  1  1 ]
      // [  1  1  1 ] (y+1)
      // [  0  1  0 ] (y+2)
      if (x + 1 < width) errorBuf[y * width + (x + 1)] += part;
      if (x + 2 < width) errorBuf[y * width + (x + 2)] += part;
      if (y + 1 < height) {
        if (x - 1 >= 0) errorBuf[(y + 1) * width + (x - 1)] += part;
        errorBuf[(y + 1) * width + x] += part;
        if (x + 1 < width) errorBuf[(y + 1) * width + (x + 1)] += part;
      }
      if (y + 2 < height) {
        errorBuf[(y + 2) * width + x] += part;
      }
    }
  }

  return {
    width,
    height,
    data: out,
    channels: 4,
  };
}

/**
 * Main entry point to apply dithering.
 * Measures execution time and delegates to selected backend.
 */
export function applyDither(input: ImageBuffer, config: DitherConfig): EngineResult {
  const start = performance.now();
  let output: ImageBuffer;

  switch (config.algorithm) {
    case 'threshold':
      output = stubThresholdDither(input, config.levels ?? 2);
      break;
    case 'bayer-2x2':
      output = stubBayerDither(input, 2);
      break;
    case 'bayer-4x4':
      output = stubBayerDither(input, 4);
      break;
    case 'bayer-8x8':
      output = stubBayerDither(input, 8);
      break;
    case 'bayer-16x16':
      output = stubBayerDither(input, 16);
      break;
    case 'floyd-steinberg':
      output = stubFloydSteinberg(input);
      break;
    case 'atkinson':
      output = stubAtkinson(input);
      break;
    default:
      // Fallback
      output = stubFloydSteinberg(input);
      break;
  }

  const durationMs = performance.now() - start;

  return {
    output,
    durationMs: Math.max(0.01, durationMs),
    algorithm: config.algorithm,
    engineBackend: 'stub',
  };
}
