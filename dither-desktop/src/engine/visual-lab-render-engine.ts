/**
 * DitherStudio — Visual Lab Render Engine
 *
 * Responsibilities:
 * - Orchestrates the non-blocking execution of parameter variants.
 * - Directly leverages the existing pipeline (`processDither` / `resolveEffectivePalette`).
 * - Manages concurrent/queued tasks with fine-grained cancellation (`AbortController`).
 * - Emits progress updates (current index, total, elapsed time, current variant).
 * - Generates ImageDatas and browser DataURLs without freezing the main thread.
 * - Does NOT duplicate any dithering algorithm.
 */

import { processDither, type ProcessImageOptions } from './dither-algorithms';
import { resolveEffectivePalette } from './palettes';
import type { LabVariantSpec } from './visual-lab-parameter-engine';
import { computeComprehensiveMetrics, type ComprehensiveMetrics } from './visual-lab-metrics-engine';

export interface RenderedVariantResult {
  variantId: string;
  name: string;
  description: string;
  changedParams: Record<string, any>;
  outputRgba: Uint8Array;
  dataUrl: string;
  durationMs: number;
  width: number;
  height: number;
  metrics: ComprehensiveMetrics;
  backend: 'worker-pipeline' | 'rust-native';
}

export interface RenderProgressUpdate {
  currentIndex: number;
  totalVariants: number;
  currentVariantName: string;
  percent: number;
  elapsedMs: number;
  estimatedRemainingMs: number;
}

export interface LabBatchExecutionOptions {
  originalImage: ImageData;
  variants: LabVariantSpec[];
  onProgress?: (progress: RenderProgressUpdate) => void;
  onVariantCompleted?: (result: RenderedVariantResult) => void;
  abortSignal?: AbortSignal;
  maxDimension?: number; // Optional downscale proxy for lightning-fast sweep exploration
}

/**
 * Convert raw RGBA buffer to browser Data URL via offscreen canvas
 */
export function rgbaToDataURL(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const clamped = new Uint8ClampedArray(width * height * 4);
  clamped.set(rgba);
  const imgData = new ImageData(clamped, width, height);
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL();
}

/**
 * Execute a single variant synchronously or asynchronously on given buffer
 */
export function renderSingleVariant(
  originalData: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  variant: LabVariantSpec
): { outputRgba: Uint8Array; durationMs: number; metrics: ComprehensiveMetrics } {
  const start = performance.now();
  const palette = resolveEffectivePalette(variant.config);

  const opts: ProcessImageOptions = {
    width,
    height,
    rgba: originalData,
    algorithm: variant.config.algorithm,
    levels: variant.config.levels,
    colorMode: variant.config.colorMode,
    palette,
    alphaConfig: variant.config.alphaConfig,
    luminanceModel: variant.config.luminanceModel,
    adjustments: variant.config.adjustments,
    patternScale: variant.config.patternScale,
    asciiConfig: variant.config.asciiConfig,
    halftoneConfig: variant.config.halftoneConfig,
<<<<<<< HEAD
=======
    bitmapBarsConfig: variant.config.bitmapBarsConfig,
>>>>>>> d1c9028 (Preparar release 0.1.2)
    tonalMapping: variant.config.tonalMapping,
  };

  const output = processDither(opts);
  const durationMs = performance.now() - start;

  // Calculate metrics against original
  const metrics = computeComprehensiveMetrics(originalData, output, width, height);

  return { outputRgba: output, durationMs, metrics };
}

/**
 * Run a batch of variants asynchronously in chunks, yielding control between each
 * to prevent UI freezes and allowing instant cancellation.
 */
export async function executeLabBatch(
  options: LabBatchExecutionOptions
): Promise<RenderedVariantResult[]> {
  const { originalImage, variants, onProgress, onVariantCompleted, abortSignal, maxDimension } = options;

  let workWidth = originalImage.width;
  let workHeight = originalImage.height;
  let sourceRgba = new Uint8Array(originalImage.data.buffer, originalImage.data.byteOffset, originalImage.data.byteLength);

  // If a downscale proxy is requested for rapid exploration
  if (maxDimension && (workWidth > maxDimension || workHeight > maxDimension)) {
    const scale = Math.min(maxDimension / workWidth, maxDimension / workHeight);
    workWidth = Math.max(16, Math.round(workWidth * scale));
    workHeight = Math.max(16, Math.round(workHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = workWidth;
    canvas.height = workHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = originalImage.width;
      srcCanvas.height = originalImage.height;
      const srcCtx = srcCanvas.getContext('2d');
      if (srcCtx) {
        srcCtx.putImageData(originalImage, 0, 0);
        ctx.drawImage(srcCanvas, 0, 0, workWidth, workHeight);
        const scaledImgData = ctx.getImageData(0, 0, workWidth, workHeight);
        sourceRgba = new Uint8Array(scaledImgData.data.buffer, scaledImgData.data.byteOffset, scaledImgData.data.byteLength);
      }
    }
  }

  const results: RenderedVariantResult[] = [];
  const total = variants.length;
  const batchStartTime = performance.now();

  for (let i = 0; i < total; i++) {
    // Check cancellation
    if (abortSignal?.aborted) {
      throw new DOMException('Visual Lab batch execution was canceled by the user', 'AbortError');
    }

    const variant = variants[i];

    // Micro-delay to yield thread to React UI and browser repaint
    await new Promise((resolve) => setTimeout(resolve, 4));

    if (abortSignal?.aborted) {
      throw new DOMException('Visual Lab batch execution was canceled by the user', 'AbortError');
    }

    const { outputRgba, durationMs, metrics } = renderSingleVariant(
      sourceRgba,
      workWidth,
      workHeight,
      variant
    );

    const dataUrl = rgbaToDataURL(outputRgba, workWidth, workHeight);

    const variantResult: RenderedVariantResult = {
      variantId: variant.id,
      name: variant.name,
      description: variant.description,
      changedParams: variant.changedParams,
      outputRgba,
      dataUrl,
      durationMs: Math.round(durationMs * 10) / 10,
      width: workWidth,
      height: workHeight,
      metrics,
      backend: 'worker-pipeline',
    };

    results.push(variantResult);
    onVariantCompleted?.(variantResult);

    // Report progress
    const elapsedMs = performance.now() - batchStartTime;
    const avgTimePerItem = elapsedMs / (i + 1);
    const estimatedRemainingMs = Math.round(avgTimePerItem * (total - (i + 1)));

    onProgress?.({
      currentIndex: i + 1,
      totalVariants: total,
      currentVariantName: variant.name,
      percent: Math.round(((i + 1) / total) * 100),
      elapsedMs: Math.round(elapsedMs),
      estimatedRemainingMs,
    });
  }

  return results;
}
