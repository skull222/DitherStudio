/**
 * RustBridge — Integration Interface for Rust Dithering Engine
 *
 * This module defines the contract and bridge for executing dithering
 * algorithms. Unification plan: Migrate all logic to Rust core and
 * interface via WASM (Web/Preview) or NAPI-RS (Tauri Native).
 */
import type { ImageBuffer } from '../corpus/types';
export type DitherAlgorithm = 'floyd-steinberg' | 'atkinson' | 'burkes' | 'jarvis-judice-ninke' | 'stucki' | 'sierra-3' | 'sierra-2' | 'sierra-lite' | 'bayer-2x2' | 'bayer-4x4' | 'bayer-8x8' | 'bayer-16x16' | 'threshold' | 'halftone-dot' | 'halftone-line' | 'random-noise';
export interface DitherConfig {
    algorithm: DitherAlgorithm;
    levels?: number;
    colorMode?: 'mono' | 'tonal' | 'indexed' | 'rgb';
    palette?: number[][];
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
/** Return current engine status */
export declare function getEngineStatus(): EngineStatus;
/** Simple thresholding to black / white */
export declare function stubThresholdDither(input: ImageBuffer, levels?: number): ImageBuffer;
/** Ordered Bayer Dithering */
export declare function stubBayerDither(input: ImageBuffer, matrixSize?: number): ImageBuffer;
/** Floyd-Steinberg Error Diffusion */
export declare function stubFloydSteinberg(input: ImageBuffer): ImageBuffer;
/** Atkinson Error Diffusion (6/8 of error distributed) */
export declare function stubAtkinson(input: ImageBuffer): ImageBuffer;
/**
 * Main entry point to apply dithering.
 * Measures execution time and delegates to selected backend.
 */
export declare function applyDither(input: ImageBuffer, config: DitherConfig): EngineResult;
//# sourceMappingURL=rust-bridge.d.ts.map