/**
 * Image I/O utilities using pngjs.
 * Synchronous read/write of PNG files into ImageBuffer.
 */
import type { ImageBuffer } from '../corpus/types';
/** Load a PNG file into an ImageBuffer synchronously */
export declare function loadPNG(filePath: string): ImageBuffer;
/** Save an ImageBuffer as a PNG file synchronously */
export declare function savePNG(img: ImageBuffer, filePath: string): void;
//# sourceMappingURL=io.d.ts.map