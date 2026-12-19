/**
 * Baseline Image Generator for DitherStudio Sprint 8
 */
import { applyDither } from './engine/rust-bridge';
import { loadPNG, savePNG } from './comparison/io';
import * as path from 'node:path';
import * as fs from 'node:fs';
const IMAGES = ['portrait', 'landscape', 'architecture', 'high-contrast', 'deep-shadows', 'fine-detail'];
async function generateBaseline() {
    const inputDir = 'corpus/input';
    const outputDir = 'corpus/baseline';
    fs.mkdirSync(outputDir, { recursive: true });
    for (const imageId of IMAGES) {
        const inputPath = path.join(inputDir, `${imageId}.png`);
        if (!fs.existsSync(inputPath))
            continue;
        const img = loadPNG(inputPath);
        // High Density Mono
        const hdRes = applyDither(img, {
            algorithm: 'high-density-mono',
        });
        savePNG(hdRes.output, path.join(outputDir, `${imageId}_hd_mono.png`));
        // Golden Tonal
        const gtRes = applyDither(img, {
            algorithm: 'golden-tonal',
        });
        savePNG(gtRes.output, path.join(outputDir, `${imageId}_golden.png`));
        // Retro Multicolor
        const retroRes = applyDither(img, {
            algorithm: 'floyd-steinberg',
            levels: 8,
            palette: [[0, 0, 0], [255, 0, 0], [0, 255, 0], [0, 0, 255]], // Example
        });
        savePNG(retroRes.output, path.join(outputDir, `${imageId}_retro.png`));
    }
}
generateBaseline().then(() => console.log('Baseline generated'));
//# sourceMappingURL=generate_baseline.js.map