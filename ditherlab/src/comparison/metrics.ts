/**
 * DitherLab Image Comparison Metrics
 *
 * Provides aligned pixel-level comparison metrics:
 * - MAE (Mean Absolute Error) per channel and overall
 * - RMSE (Root Mean Square Error) per channel and overall
 * - Histogram computation (256 bins) and Chi-squared distance
 * - Channel difference statistics (min, max, mean, stddev)
 * - Amplified difference image generation
 */

import type { ImageBuffer } from '../corpus/types';

export interface MAEResult {
  overall: number;
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface RMSEResult {
  overall: number;
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface HistogramResult {
  r: number[];  // 256 bins
  g: number[];
  b: number[];
  a: number[];
}

export interface HistogramDiffResult {
  r: number[];  // 256 bins, signed difference (a - b)
  g: number[];
  b: number[];
  chiSquaredR: number;
  chiSquaredG: number;
  chiSquaredB: number;
}

export interface ChannelStats {
  min: number;
  max: number;
  mean: number;
  stddev: number;
}

export interface ChannelStatsResult {
  r: ChannelStats;
  g: ChannelStats;
  b: ChannelStats;
}

export interface ComparisonReport {
  mae: MAEResult;
  rmse: RMSEResult;
  histogramA: HistogramResult;
  histogramB: HistogramResult;
  histogramDiff: HistogramDiffResult;
  channelStats: ChannelStatsResult;
  identicalPixels: number;
  totalPixels: number;
  identicalRatio: number;
}

function assertMatchingDimensions(a: ImageBuffer, b: ImageBuffer): void {
  if (a.width !== b.width || a.height !== b.height) {
    throw new Error(
      `Image dimensions do not match: (${a.width}x${a.height}) vs (${b.width}x${b.height})`
    );
  }
}

/** Mean Absolute Error per channel and overall (average of RGB) */
export function computeMAE(a: ImageBuffer, b: ImageBuffer): MAEResult {
  assertMatchingDimensions(a, b);
  const totalPixels = a.width * a.height;
  let sumR = 0, sumG = 0, sumB = 0, sumA = 0;

  for (let i = 0; i < totalPixels; i++) {
    const idx = i * 4;
    sumR += Math.abs(a.data[idx] - b.data[idx]);
    sumG += Math.abs(a.data[idx + 1] - b.data[idx + 1]);
    sumB += Math.abs(a.data[idx + 2] - b.data[idx + 2]);
    sumA += Math.abs(a.data[idx + 3] - b.data[idx + 3]);
  }

  const r = sumR / totalPixels;
  const g = sumG / totalPixels;
  const bVal = sumB / totalPixels;
  const aVal = sumA / totalPixels;
  const overall = (r + g + bVal) / 3;

  return { overall, r, g, b: bVal, a: aVal };
}

/** Root Mean Square Error per channel and overall (average of RGB) */
export function computeRMSE(a: ImageBuffer, b: ImageBuffer): RMSEResult {
  assertMatchingDimensions(a, b);
  const totalPixels = a.width * a.height;
  let sqR = 0, sqG = 0, sqB = 0, sqA = 0;

  for (let i = 0; i < totalPixels; i++) {
    const idx = i * 4;
    const diffR = a.data[idx] - b.data[idx];
    const diffG = a.data[idx + 1] - b.data[idx + 1];
    const diffB = a.data[idx + 2] - b.data[idx + 2];
    const diffA = a.data[idx + 3] - b.data[idx + 3];

    sqR += diffR * diffR;
    sqG += diffG * diffG;
    sqB += diffB * diffB;
    sqA += diffA * diffA;
  }

  const r = Math.sqrt(sqR / totalPixels);
  const g = Math.sqrt(sqG / totalPixels);
  const bVal = Math.sqrt(sqB / totalPixels);
  const aVal = Math.sqrt(sqA / totalPixels);
  const overall = (r + g + bVal) / 3;

  return { overall, r, g, b: bVal, a: aVal };
}

/** Per-channel histogram (256 bins) */
export function computeHistogram(img: ImageBuffer): HistogramResult {
  const r = new Array<number>(256).fill(0);
  const g = new Array<number>(256).fill(0);
  const b = new Array<number>(256).fill(0);
  const a = new Array<number>(256).fill(0);

  const totalPixels = img.width * img.height;
  for (let i = 0; i < totalPixels; i++) {
    const idx = i * 4;
    r[img.data[idx]]++;
    g[img.data[idx + 1]]++;
    b[img.data[idx + 2]]++;
    a[img.data[idx + 3]]++;
  }

  return { r, g, b, a };
}

/** Histogram difference and Chi-squared distance */
export function computeHistogramDiff(a: ImageBuffer, b: ImageBuffer): HistogramDiffResult {
  assertMatchingDimensions(a, b);
  const histA = computeHistogram(a);
  const histB = computeHistogram(b);

  const diffR = new Array<number>(256).fill(0);
  const diffG = new Array<number>(256).fill(0);
  const diffB = new Array<number>(256).fill(0);

  let chiR = 0;
  let chiG = 0;
  let chiB = 0;
  const eps = 1e-7;

  for (let i = 0; i < 256; i++) {
    diffR[i] = histA.r[i] - histB.r[i];
    diffG[i] = histA.g[i] - histB.g[i];
    diffB[i] = histA.b[i] - histB.b[i];

    const sumR = histA.r[i] + histB.r[i];
    if (sumR > 0) {
      chiR += (diffR[i] * diffR[i]) / (sumR + eps);
    }
    const sumG = histA.g[i] + histB.g[i];
    if (sumG > 0) {
      chiG += (diffG[i] * diffG[i]) / (sumG + eps);
    }
    const sumB = histA.b[i] + histB.b[i];
    if (sumB > 0) {
      chiB += (diffB[i] * diffB[i]) / (sumB + eps);
    }
  }

  return {
    r: diffR,
    g: diffG,
    b: diffB,
    chiSquaredR: chiR * 0.5,
    chiSquaredG: chiG * 0.5,
    chiSquaredB: chiB * 0.5,
  };
}

/** Generate an amplified absolute difference image */
export function computeDiffImage(a: ImageBuffer, b: ImageBuffer, amplification: number = 5): ImageBuffer {
  assertMatchingDimensions(a, b);
  const totalPixels = a.width * a.height;
  const outData = new Uint8Array(totalPixels * 4);

  for (let i = 0; i < totalPixels; i++) {
    const idx = i * 4;
    const diffR = Math.abs(a.data[idx] - b.data[idx]) * amplification;
    const diffG = Math.abs(a.data[idx + 1] - b.data[idx + 1]) * amplification;
    const diffB = Math.abs(a.data[idx + 2] - b.data[idx + 2]) * amplification;

    outData[idx] = Math.min(255, Math.round(diffR));
    outData[idx + 1] = Math.min(255, Math.round(diffG));
    outData[idx + 2] = Math.min(255, Math.round(diffB));
    outData[idx + 3] = 255; // Full opacity
  }

  return {
    width: a.width,
    height: a.height,
    data: outData,
    channels: 4,
  };
}

/** Per-channel difference statistics */
export function computeChannelStats(a: ImageBuffer, b: ImageBuffer): ChannelStatsResult {
  assertMatchingDimensions(a, b);
  const totalPixels = a.width * a.height;

  function calcStats(channelOffset: number): ChannelStats {
    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    const diffs = new Float64Array(totalPixels);

    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4 + channelOffset;
      const d = Math.abs(a.data[idx] - b.data[idx]);
      diffs[i] = d;
      if (d < min) min = d;
      if (d > max) max = d;
      sum += d;
    }

    const mean = sum / totalPixels;
    let varianceSum = 0;
    for (let i = 0; i < totalPixels; i++) {
      const diffMean = diffs[i] - mean;
      varianceSum += diffMean * diffMean;
    }
    const stddev = Math.sqrt(varianceSum / totalPixels);

    return { min, max, mean, stddev };
  }

  return {
    r: calcStats(0),
    g: calcStats(1),
    b: calcStats(2),
  };
}

/** Complete comparison report */
export function compareImages(a: ImageBuffer, b: ImageBuffer): ComparisonReport {
  assertMatchingDimensions(a, b);
  const totalPixels = a.width * a.height;
  let identicalPixels = 0;

  for (let i = 0; i < totalPixels; i++) {
    const idx = i * 4;
    if (
      a.data[idx] === b.data[idx] &&
      a.data[idx + 1] === b.data[idx + 1] &&
      a.data[idx + 2] === b.data[idx + 2] &&
      a.data[idx + 3] === b.data[idx + 3]
    ) {
      identicalPixels++;
    }
  }

  return {
    mae: computeMAE(a, b),
    rmse: computeRMSE(a, b),
    histogramA: computeHistogram(a),
    histogramB: computeHistogram(b),
    histogramDiff: computeHistogramDiff(a, b),
    channelStats: computeChannelStats(a, b),
    identicalPixels,
    totalPixels,
    identicalRatio: identicalPixels / totalPixels,
  };
}
