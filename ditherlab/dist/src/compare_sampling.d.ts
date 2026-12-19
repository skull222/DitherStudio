import { ProcessHalftoneOptions } from '../../dither-desktop/src/engine/halftone';
import type { LuminanceModel } from '../../dither-desktop/src/types';
/**
 * Experimental Regional Average Sampling Method (Method B)
 * Computes average luminance over the cell window using a 3x3 stratified grid in image space.
 */
export declare function sampleRegionalLuminance(xc: number, yc: number, S: number, cosA: number, sinA: number, preprocessed: Uint8Array, width: number, height: number, luminanceModel: LuminanceModel): number;
/**
 * Custom Dot processor that allows switching between Method A (center) and Method B (regional average).
 */
export declare function processDotHalftoneWithSampling(options: ProcessHalftoneOptions, method: 'center' | 'regional'): Uint8Array;
export declare function runSamplingComparison(): {
    name: string;
    tCenter: string;
    tRegional: string;
    diffPixels: number;
    percentDiff: string;
    mae: string;
}[];
//# sourceMappingURL=compare_sampling.d.ts.map