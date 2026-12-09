import { processDither, type ProcessImageOptions } from './dither-algorithms';

export interface WorkerRequest {
  id: number;
  options: ProcessImageOptions;
}

export interface WorkerResponse {
  id: number;
  rgba: Uint8Array;
  durationMs: number;
  error?: string;
}

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const { id, options } = e.data;
  const start = performance.now();

  try {
    const result = processDither(options);
    const durationMs = performance.now() - start;

    const response: WorkerResponse = {
      id,
      rgba: result,
      durationMs,
    };

    // Transfer buffer for maximum zero-copy throughput
    (self as any).postMessage(response, [result.buffer]);
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    (self as any).postMessage({
      id,
      rgba: new Uint8Array(0),
      durationMs: performance.now() - start,
      error: errorMsg,
    });
  }
};
