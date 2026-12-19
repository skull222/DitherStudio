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
import { PNG } from 'pngjs';
import * as fs from 'node:fs';
import * as path from 'node:path';
// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
/** Create a blank RGBA ImageBuffer of the given dimensions. */
function createImageBuffer(width, height) {
    return {
        width,
        height,
        data: new Uint8Array(width * height * 4),
        channels: 4,
    };
}
/** Set a pixel in the buffer. All values are clamped to [0, 255]. */
function setPixel(buf, x, y, r, g, b, a = 255) {
    const idx = (y * buf.width + x) * 4;
    buf.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
    buf.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
    buf.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
    buf.data[idx + 3] = Math.max(0, Math.min(255, Math.round(a)));
}
/** Fill the entire buffer with a single colour. */
function fill(buf, r, g, b, a = 255) {
    for (let y = 0; y < buf.height; y++) {
        for (let x = 0; x < buf.width; x++) {
            setPixel(buf, x, y, r, g, b, a);
        }
    }
}
/** Encode an ImageBuffer to a PNG Buffer using pngjs. */
function encodePNG(buf) {
    const png = new PNG({ width: buf.width, height: buf.height });
    // pngjs uses a Node Buffer internally; copy our Uint8Array into it.
    for (let i = 0; i < buf.data.length; i++) {
        png.data[i] = buf.data[i];
    }
    return PNG.sync.write(png);
}
// ---------------------------------------------------------------------------
// Individual generator functions (all exported)
// ---------------------------------------------------------------------------
/** 1. Linear gradient from black (left) to white (right), grayscale. */
export function generateHorizontalGradient() {
    const buf = createImageBuffer(256, 256);
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            setPixel(buf, x, y, x, x, x);
        }
    }
    return buf;
}
/** 2. Linear gradient from black (top) to white (bottom), grayscale. */
export function generateVerticalGradient() {
    const buf = createImageBuffer(256, 256);
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            setPixel(buf, x, y, y, y, y);
        }
    }
    return buf;
}
/** 3. Radial gradient from white centre to black edges. */
export function generateRadialGradient() {
    const buf = createImageBuffer(256, 256);
    const cx = 127.5;
    const cy = 127.5;
    const maxDist = Math.sqrt(cx * cx + cy * cy);
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            const dx = x - cx;
            const dy = y - cy;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const v = Math.max(0, Math.min(255, Math.round(255 * (1 - dist / maxDist))));
            setPixel(buf, x, y, v, v, v);
        }
    }
    return buf;
}
/** 4. 8×8 pixel checkerboard pattern (black/white). */
export function generateCheckerboard8() {
    const buf = createImageBuffer(256, 256);
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            const v = ((Math.floor(x / 8) + Math.floor(y / 8)) % 2 === 0) ? 0 : 255;
            setPixel(buf, x, y, v, v, v);
        }
    }
    return buf;
}
/** 5. 1×1 pixel checkerboard (maximum frequency pattern). */
export function generateCheckerboard1() {
    const buf = createImageBuffer(256, 256);
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            const v = ((x + y) % 2 === 0) ? 0 : 255;
            setPixel(buf, x, y, v, v, v);
        }
    }
    return buf;
}
/** 6. Sharp diagonal edge: top-left triangle black, bottom-right white. */
export function generateDiagonalEdge() {
    const buf = createImageBuffer(256, 256);
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            const v = (x >= y) ? 255 : 0;
            setPixel(buf, x, y, v, v, v);
        }
    }
    return buf;
}
/** 7. Gradient along the diagonal (top-left dark, bottom-right bright). */
export function generateDiagonalGradient() {
    const buf = createImageBuffer(256, 256);
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            const v = Math.round(((x + y) / 510) * 255);
            setPixel(buf, x, y, v, v, v);
        }
    }
    return buf;
}
/** 8. White circle (r=100) centred on a black background. */
export function generateCircle() {
    const buf = createImageBuffer(256, 256);
    const cx = 127.5;
    const cy = 127.5;
    const r = 100;
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            const dx = x - cx;
            const dy = y - cy;
            const v = (dx * dx + dy * dy <= r * r) ? 255 : 0;
            setPixel(buf, x, y, v, v, v);
        }
    }
    return buf;
}
/** 9. Concentric rings alternating black/white, 8px width. */
export function generateConcentricRings() {
    const buf = createImageBuffer(256, 256);
    const cx = 127.5;
    const cy = 127.5;
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            const dx = x - cx;
            const dy = y - cy;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const ring = Math.floor(dist / 8);
            const v = (ring % 2 === 0) ? 255 : 0;
            setPixel(buf, x, y, v, v, v);
        }
    }
    return buf;
}
/** 10. Vertical colour bars: R, G, B, C, M, Y, W, K — 32px each. */
export function generateColorBars() {
    const buf = createImageBuffer(256, 256);
    const bars = [
        [255, 0, 0], // Red
        [0, 255, 0], // Green
        [0, 0, 255], // Blue
        [0, 255, 255], // Cyan
        [255, 0, 255], // Magenta
        [255, 255, 0], // Yellow
        [255, 255, 255], // White
        [0, 0, 0], // Black
    ];
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            const barIndex = Math.min(Math.floor(x / 32), bars.length - 1);
            const [r, g, b] = bars[barIndex];
            setPixel(buf, x, y, r, g, b);
        }
    }
    return buf;
}
/** 11. 4×4 grid of distinct flat colours (64×64 each patch). */
export function generateColorPatches4x4() {
    const buf = createImageBuffer(256, 256);
    // 16 distinct, well-separated colours
    const colours = [
        [255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0],
        [255, 0, 255], [0, 255, 255], [128, 0, 0], [0, 128, 0],
        [0, 0, 128], [128, 128, 0], [128, 0, 128], [0, 128, 128],
        [255, 128, 0], [128, 255, 0], [0, 128, 255], [255, 0, 128],
    ];
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            const col = Math.floor(x / 64);
            const row = Math.floor(y / 64);
            const idx = row * 4 + col;
            const [r, g, b] = colours[idx];
            setPixel(buf, x, y, r, g, b);
        }
    }
    return buf;
}
/** 12. Solid black (edge case). */
export function generateSolidBlack() {
    const buf = createImageBuffer(256, 256);
    fill(buf, 0, 0, 0);
    return buf;
}
/** 13. Solid white (edge case). */
export function generateSolidWhite() {
    const buf = createImageBuffer(256, 256);
    fill(buf, 255, 255, 255);
    return buf;
}
/** 14. Solid 50% gray (128,128,128). */
export function generateSolidMidGray() {
    const buf = createImageBuffer(256, 256);
    fill(buf, 128, 128, 128);
    return buf;
}
/** 15. 16 horizontal bands from 0 to 255 in equal steps. */
export function generateStepWedge() {
    const buf = createImageBuffer(256, 256);
    const bandHeight = 256 / 16; // 16 pixels per band
    for (let y = 0; y < 256; y++) {
        const band = Math.min(Math.floor(y / bandHeight), 15);
        const v = Math.round((band / 15) * 255);
        for (let x = 0; x < 256; x++) {
            setPixel(buf, x, y, v, v, v);
        }
    }
    return buf;
}
/** 16. Sinusoidal intensity pattern (horizontal), period = 32px. */
export function generateSineWave() {
    const buf = createImageBuffer(256, 256);
    const period = 32;
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            const v = Math.round(127.5 + 127.5 * Math.sin((2 * Math.PI * x) / period));
            setPixel(buf, x, y, v, v, v);
        }
    }
    return buf;
}
/** 17. Three horizontal bands: R gradient, G gradient, B gradient. */
export function generateRGBGradient() {
    const buf = createImageBuffer(256, 256);
    const bandHeight = Math.floor(256 / 3); // 85 pixels each, last band gets remainder
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            if (y < bandHeight) {
                // Red band
                setPixel(buf, x, y, x, 0, 0);
            }
            else if (y < bandHeight * 2) {
                // Green band
                setPixel(buf, x, y, 0, x, 0);
            }
            else {
                // Blue band
                setPixel(buf, x, y, 0, 0, x);
            }
        }
    }
    return buf;
}
// ---------------------------------------------------------------------------
// Registry of all generators
// ---------------------------------------------------------------------------
const generators = [
    {
        id: 'horizontal-gradient',
        description: 'Linear horizontal gradient from black to white',
        generate: generateHorizontalGradient,
    },
    {
        id: 'vertical-gradient',
        description: 'Linear vertical gradient from black to white',
        generate: generateVerticalGradient,
    },
    {
        id: 'radial-gradient',
        description: 'Radial gradient from white centre to black edges',
        generate: generateRadialGradient,
    },
    {
        id: 'checkerboard-8',
        description: '8×8 pixel checkerboard pattern (black/white)',
        generate: generateCheckerboard8,
    },
    {
        id: 'checkerboard-1',
        description: '1×1 pixel checkerboard (maximum frequency pattern)',
        generate: generateCheckerboard1,
    },
    {
        id: 'diagonal-edge',
        description: 'Sharp diagonal edge: top-left half black, bottom-right half white',
        generate: generateDiagonalEdge,
    },
    {
        id: 'diagonal-gradient',
        description: 'Gradient along the diagonal',
        generate: generateDiagonalGradient,
    },
    {
        id: 'circle',
        description: 'White circle (r=100) centred on black background',
        generate: generateCircle,
    },
    {
        id: 'concentric-rings',
        description: 'Concentric rings alternating black/white, 8px width',
        generate: generateConcentricRings,
    },
    {
        id: 'color-bars',
        description: 'Vertical colour bars: R, G, B, C, M, Y, W, K (32px each)',
        generate: generateColorBars,
    },
    {
        id: 'color-patches-4x4',
        description: '4×4 grid of distinct flat colours (64×64 each patch)',
        generate: generateColorPatches4x4,
    },
    {
        id: 'solid-black',
        description: 'Solid black (edge case)',
        generate: generateSolidBlack,
    },
    {
        id: 'solid-white',
        description: 'Solid white (edge case)',
        generate: generateSolidWhite,
    },
    {
        id: 'solid-mid-gray',
        description: 'Solid 50% gray (128,128,128)',
        generate: generateSolidMidGray,
    },
    {
        id: 'step-wedge',
        description: '16 horizontal bands from 0 to 255 in equal steps',
        generate: generateStepWedge,
    },
    {
        id: 'sine-wave',
        description: 'Sinusoidal intensity pattern (horizontal), period=32px',
        generate: generateSineWave,
    },
    {
        id: 'rgb-gradient',
        description: 'Three horizontal bands: R gradient, G gradient, B gradient',
        generate: generateRGBGradient,
    },
];
// ---------------------------------------------------------------------------
// Corpus generation
// ---------------------------------------------------------------------------
/**
 * Generate the full synthetic test corpus into `outputDir`.
 *
 * For every registered generator this will produce:
 *  - `<id>.png`        — the image
 *  - `<id>.meta.json`  — metadata sidecar
 *
 * The output directory is created recursively if it does not exist.
 */
export function generateCorpus(outputDir) {
    fs.mkdirSync(outputDir, { recursive: true });
    const createdAt = new Date().toISOString();
    const entries = [];
    for (const desc of generators) {
        const buf = desc.generate();
        const filename = `${desc.id}.png`;
        const pngData = encodePNG(buf);
        // Write PNG
        fs.writeFileSync(path.join(outputDir, filename), pngData);
        // Build metadata
        const entry = {
            id: desc.id,
            filename,
            width: buf.width,
            height: buf.height,
            channels: buf.channels,
            description: desc.description,
            generator: 'ditherlab-corpus-v1',
            deterministic: true,
            createdAt,
        };
        // Write sidecar JSON
        fs.writeFileSync(path.join(outputDir, `${desc.id}.meta.json`), JSON.stringify(entry, null, 2) + '\n');
        entries.push(entry);
        console.log(`  ✓ ${filename}`);
    }
    return entries;
}
// ---------------------------------------------------------------------------
// CLI entry-point (run with: npx tsx ditherlab/src/corpus/generator.ts)
// ---------------------------------------------------------------------------
const isMain = typeof process !== 'undefined' &&
    process.argv[1] &&
    (process.argv[1].endsWith('generator.ts') || process.argv[1].endsWith('generator.js'));
if (isMain) {
    const outDir = path.resolve('corpus/reference');
    console.log(`Generating corpus → ${outDir}`);
    const entries = generateCorpus(outDir);
    console.log(`Done. ${entries.length} images generated.`);
}
//# sourceMappingURL=generator.js.map