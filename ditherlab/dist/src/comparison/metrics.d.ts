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
    r: number[];
    g: number[];
    b: number[];
    a: number[];
}
export interface HistogramDiffResult {
    r: number[];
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
/** Mean Absolute Error per channel and overall (average of RGB) */
export declare function computeMAE(a: ImageBuffer, b: ImageBuffer): MAEResult;
/** Root Mean Square Error per channel and overall (average of RGB) */
export declare function computeRMSE(a: ImageBuffer, b: ImageBuffer): RMSEResult;
/** Per-channel histogram (256 bins) */
export declare function computeHistogram(img: ImageBuffer): HistogramResult;
/** Histogram difference and Chi-squared distance */
export declare function computeHistogramDiff(a: ImageBuffer, b: ImageBuffer): HistogramDiffResult;
/** Generate an amplified absolute difference image */
export declare function computeDiffImage(a: ImageBuffer, b: ImageBuffer, amplification?: number): ImageBuffer;
/** Per-channel difference statistics */
export declare function computeChannelStats(a: ImageBuffer, b: ImageBuffer): ChannelStatsResult;
/** Complete comparison report */
export declare function compareImages(a: ImageBuffer, b: ImageBuffer): ComparisonReport;
//# sourceMappingURL=metrics.d.ts.map