/**
 * DitherLab Synthetic Image Corpus Generator
 *
 * Generates deterministic synthetic test images for visual evaluation of
 * dithering algorithms. Every image is reproducible — no randomness is used.
 * All images are raw RGBA buffers saved as PNGs via pngjs.
 *
 * Usage (direct execution with tsx):
 *   npx tsx ditherlab/src/corpus/generator.ts
 *
 * @module corpus/generator
 */
import type { ImageBuffer, CorpusEntry } from './types';
/** 1. Linear gradient from black (left) to white (right), grayscale. */
export declare function generateHorizontalGradient(): ImageBuffer;
/** 2. Linear gradient from black (top) to white (bottom), grayscale. */
export declare function generateVerticalGradient(): ImageBuffer;
/** 3. Radial gradient from white centre to black edges. */
export declare function generateRadialGradient(): ImageBuffer;
/** 4. 8×8 pixel checkerboard pattern (black/white). */
export declare function generateCheckerboard8(): ImageBuffer;
/** 5. 1×1 pixel checkerboard (maximum frequency pattern). */
export declare function generateCheckerboard1(): ImageBuffer;
/** 6. Sharp diagonal edge: top-left triangle black, bottom-right white. */
export declare function generateDiagonalEdge(): ImageBuffer;
/** 7. Gradient along the diagonal (top-left dark, bottom-right bright). */
export declare function generateDiagonalGradient(): ImageBuffer;
/** 8. White circle (r=100) centred on a black background. */
export declare function generateCircle(): ImageBuffer;
/** 9. Concentric rings alternating black/white, 8px width. */
export declare function generateConcentricRings(): ImageBuffer;
/** 10. Vertical colour bars: R, G, B, C, M, Y, W, K — 32px each. */
export declare function generateColorBars(): ImageBuffer;
/** 11. 4×4 grid of distinct flat colours (64×64 each patch). */
export declare function generateColorPatches4x4(): ImageBuffer;
/** 12. Solid black (edge case). */
export declare function generateSolidBlack(): ImageBuffer;
/** 13. Solid white (edge case). */
export declare function generateSolidWhite(): ImageBuffer;
/** 14. Solid 50% gray (128,128,128). */
export declare function generateSolidMidGray(): ImageBuffer;
/** 15. 16 horizontal bands from 0 to 255 in equal steps. */
export declare function generateStepWedge(): ImageBuffer;
/** 16. Sinusoidal intensity pattern (horizontal), period = 32px. */
export declare function generateSineWave(): ImageBuffer;
/** 17. Three horizontal bands: R gradient, G gradient, B gradient. */
export declare function generateRGBGradient(): ImageBuffer;
/**
 * Generate the full synthetic test corpus into `outputDir`.
 *
 * For every registered generator this will produce:
 *  - `<id>.png`        — the image
 *  - `<id>.meta.json`  — metadata sidecar
 *
 * The output directory is created recursively if it does not exist.
 */
export declare function generateCorpus(outputDir: string): CorpusEntry[];
//# sourceMappingURL=generator.d.ts.map