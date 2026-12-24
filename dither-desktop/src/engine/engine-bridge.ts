import type { DitherConfig, EngineStats } from '../types';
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

/**
 * Run the same JavaScript renderer in browsers and the desktop WebView.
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

  // The worker is also used in Tauri so preview and export share the browser renderer.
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
