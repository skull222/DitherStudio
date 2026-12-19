/**
 * Image I/O utilities using pngjs.
 * Synchronous read/write of PNG files into ImageBuffer.
 */
import { PNG } from 'pngjs';
import * as fs from 'node:fs';
/** Load a PNG file into an ImageBuffer synchronously */
export function loadPNG(filePath) {
    const fileBuffer = fs.readFileSync(filePath);
    const png = PNG.sync.read(fileBuffer);
    const data = new Uint8Array(png.width * png.height * 4);
    for (let i = 0; i < png.data.length; i++) {
        data[i] = png.data[i];
    }
    return {
        width: png.width,
        height: png.height,
        data,
        channels: 4,
    };
}
/** Save an ImageBuffer as a PNG file synchronously */
export function savePNG(img, filePath) {
    const png = new PNG({ width: img.width, height: img.height });
    for (let i = 0; i < img.data.length; i++) {
        png.data[i] = img.data[i];
    }
    const buffer = PNG.sync.write(png);
    fs.writeFileSync(filePath, buffer);
}
//# sourceMappingURL=io.js.map