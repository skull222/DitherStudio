import type { DitherAlgorithm, DitherConfig, EngineStats } from '../types';
import { resolveEffectivePalette } from './palettes';
import type { WorkerRequest, WorkerResponse } from './worker';

// Vite worker instantiation
let workerInstance: Worker | null = null;

function getWorker(): Worker {
  if (!workerInstance) {
    workerInstance = new Worker(new URL('./worker.ts', import.meta.url), {
      type: 'module',
    });
  }
  return workerInstance;
}

export interface EngineExecutionResult {
  outputRgba: Uint8Array;
  stats: EngineStats;
}

interface TauriDitherResponse {
  width: number;
  height: number;
  rgba_data: number[];
  duration_ms: number;
  algorithm: string;
  status: string;
}

const RUST_SUPPORTED_ALGORITHMS = new Set<DitherAlgorithm>([
  'floyd-steinberg',
  'atkinson',
  'jarvis-judice-ninke',
  'sierra-2',
  'stevenson-arce',
  'bayer-2x2',
  'bayer-4x4',
  'bayer-8x8',
  'bayer-16x16',
  'threshold',
  'halftone-dot',
  'halftone-line',
  'halftone-clustered',
  'golden-tonal',
]);

// Request ID counter for canceling obsolete jobs
let sequenceCounter = 0;
let latestActiveRequestId = 0;

export function cancelPendingJobs(): void {
  // Bumping sequence invalidates any inflight response
  latestActiveRequestId = ++sequenceCounter;
}

/** Check if running inside Tauri 2 webview */
export function isTauriEnvironment(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function canUseRustNative(config: DitherConfig): boolean {
  if (!isTauriEnvironment()) return false;
  if (!RUST_SUPPORTED_ALGORITHMS.has(config.algorithm)) return false;
  if (config.colorMode === 'one-color') return false;
  if (config.tonalMapping?.enabled) return false;

  const adj = config.adjustments;
  if (
    adj.exposure ||
    adj.shadows ||
    adj.highlights ||
    adj.saturation ||
    adj.temperature ||
    adj.posterize ||
    adj.sharpenStrength ||
    adj.noise ||
    adj.denoise ||
    adj.blur ||
    (adj.inputDpi !== undefined && adj.inputDpi !== 150)
  ) {
    return false;
  }

  if (
    config.algorithm.startsWith('halftone-') &&
    (config.halftoneConfig?.jitter || config.halftoneConfig?.dotGain)
  ) {
    return false;
  }

  return true;
}

function buildTauriDitherRequest(
  width: number,
  height: number,
  rgba: Uint8Array | Uint8ClampedArray,
  config: DitherConfig,
  palette: [number, number, number][] | undefined
) {
  const alphaMode =
    config.alphaConfig.mode === 'mask'
      ? { mask: { threshold: config.alphaConfig.threshold } }
      : config.alphaConfig.mode;

  const ht = config.halftoneConfig;
  const gt = config.goldenTonalConfig;

  return {
    width,
    height,
    rgba_data: Array.from(rgba),
    algorithm: config.algorithm,
    levels: Math.max(2, Math.min(256, Math.round(config.levels))),
    palette: palette ?? null,
    color_mode: config.colorMode,
    alpha_mode: alphaMode,
    luminance_model: config.luminanceModel,
    adjustments: {
      brightness: config.adjustments.brightness,
      contrast: config.adjustments.contrast,
      gamma: config.adjustments.gamma,
      invert: config.adjustments.invert,
    },
    pattern_scale: Math.max(1, Math.round(config.patternScale || 1)),
    halftone_config: ht
      ? {
          type: ht.type === 'clustered-dot' ? 'clustered-dot' : ht.type === 'line' ? 'line' : 'dot',
          frequency: ht.frequency,
          angle: ht.angle,
          intensity: ht.intensity,
          dotShape: ht.dotShape ?? 'circle',
          aspectRatio: ht.aspectRatio ?? 1.0,
          minRadius: ht.minRadius ?? 0.0,
          maxRadius: ht.maxRadius ?? Math.SQRT1_2,
          phase: ht.phase ?? 0,
        }
      : null,
    golden_tonal_config: gt
      ? {
          mode: gt.mode,
          gamma: gt.gamma,
          contrast: gt.contrast,
          ink_density: gt.inkDensity,
          shadow_depth: gt.shadowDepth,
          highlight_intensity: gt.highlightIntensity,
          metallic_response: gt.metallicResponse,
          transition_width: gt.transitionWidth,
        }
      : null,
    dither_strength: config.diffusionStrength ?? 1,
    serpentine: config.serpentine ?? false,
    seed: config.seed ?? null,
  };
}

/**
 * Run the native Rust engine in Tauri when supported, falling back to the Web Worker renderer.
 */
export async function executeDither(
  width: number,
  height: number,
  rgba: Uint8Array | Uint8ClampedArray,
  config: DitherConfig,
  onObsolete?: () => void
): Promise<EngineExecutionResult> {
  const currentRequestId = ++sequenceCounter;
  latestActiveRequestId = currentRequestId;

  // Resolve palette centrally
  const palette = resolveEffectivePalette(config);

  if (canUseRustNative(config)) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const response = await invoke<TauriDitherResponse>('dither_image', {
        request: buildTauriDitherRequest(width, height, rgba, config, palette),
      });

      if (currentRequestId !== latestActiveRequestId) {
        onObsolete?.();
        throw new Error('Canceled obsolete preview job');
      }

      if (response && Array.isArray(response.rgba_data)) {
        return {
          outputRgba: new Uint8Array(response.rgba_data),
          stats: {
            durationMs: Math.round(response.duration_ms * 10) / 10,
            backend: 'rust-native',
            width: response.width,
            height: response.height,
            algorithm: config.algorithm,
          },
        };
      }
    } catch (err) {
      if (err instanceof Error && err.message === 'Canceled obsolete preview job') {
        throw err;
      }
      console.warn('Rust native engine unavailable, falling back to Web Worker:', err);
    }
  }

  // Fallback / browser path: Web Worker renderer
  const worker = getWorker();

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      worker.removeEventListener('message', handler);
      worker.removeEventListener('error', errorHandler);
    };

    const errorHandler = (err: ErrorEvent) => {
      cleanup();
      reject(new Error(err.message || 'Web Worker execution failed'));
    };

    const handler = (event: MessageEvent<WorkerResponse>) => {
      if (event.data.id !== currentRequestId) {
        // Discard responses from older jobs
        return;
      }

      cleanup();

      if (currentRequestId !== latestActiveRequestId) {
        onObsolete?.();
        reject(new Error('Canceled obsolete preview job'));
        return;
      }

      if (event.data.error) {
        reject(new Error(event.data.error));
        return;
      }

      resolve({
        outputRgba: event.data.rgba,
        stats: {
          durationMs: Math.round(event.data.durationMs * 10) / 10,
          backend: 'web-worker',
          width,
          height,
          algorithm: config.algorithm,
        },
      });
    };

    worker.addEventListener('message', handler);
    worker.addEventListener('error', errorHandler);

    // Copy array for worker transfer
    const workerRgba = new Uint8Array(rgba);

    const message: WorkerRequest = {
      id: currentRequestId,
      options: {
        width,
        height,
        rgba: workerRgba,
        algorithm: config.algorithm,
        levels: config.levels,
        colorMode: config.colorMode,
        palette,
        alphaConfig: config.alphaConfig,
        luminanceModel: config.luminanceModel,
        adjustments: config.adjustments,
        patternScale: config.patternScale || 1,
        asciiConfig: config.asciiConfig,
        halftoneConfig: config.halftoneConfig,
        bitmapBarsConfig: config.bitmapBarsConfig,
        goldenTonalConfig: config.goldenTonalConfig,
        tonalMapping: config.tonalMapping,
        diffusionStrength: config.diffusionStrength ?? 1,
        serpentine: config.serpentine ?? false,
        seed: config.seed ?? 0,
      },
    };

    worker.postMessage(message, [workerRgba.buffer]);
  });
}
