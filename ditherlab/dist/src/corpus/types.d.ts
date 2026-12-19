/**
 * Shared types for the DitherLab synthetic image corpus.
 */
/** Raw RGBA image buffer. */
export interface ImageBuffer {
    width: number;
    height: number;
    data: Uint8Array;
    channels: 4;
}
/** Metadata sidecar for a corpus image. */
export interface CorpusEntry {
    id: string;
    filename: string;
    width: number;
    height: number;
    channels: number;
    description: string;
    generator: string;
    deterministic: boolean;
    createdAt: string;
}
//# sourceMappingURL=types.d.ts.map