import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';
import { calculateLuminance } from '../../dither-desktop/src/engine/dither-algorithms';
function loadPng(filePath) {
    const fileBuf = fs.readFileSync(filePath);
    const png = PNG.sync.read(fileBuf);
    return {
        width: png.width,
        height: png.height,
        data: new Uint8Array(png.data.buffer, png.data.byteOffset, png.data.byteLength),
    };
}
function savePng(filePath, width, height, data) {
    const png = new PNG({ width, height });
    png.data = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    const outBuf = PNG.sync.write(png);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, outBuf);
}
/**
 * Experimental Regional Average Sampling Method (Method B)
 * Computes average luminance over the cell window using a 3x3 stratified grid in image space.
 */
export function sampleRegionalLuminance(xc, yc, S, cosA, sinA, preprocessed, width, height, luminanceModel) {
    // Stratified 3x3 sample offsets in rotated cell space [-0.33 S, 0, +0.33 S]
    const sampleOffsets = [-0.35, 0.0, 0.35];
    let sumLum = 0;
    let count = 0;
    for (const du of sampleOffsets) {
        for (const dv of sampleOffsets) {
            const su = du * S;
            const sv = dv * S;
            // Rotate offset back to image space: (dx, dy) = R(-theta) * (su, sv)
            const sx = xc + (su * cosA - sv * sinA);
            const sy = yc + (su * sinA + sv * cosA);
            const clampX = Math.max(0, Math.min(width - 1, Math.round(sx)));
            const clampY = Math.max(0, Math.min(height - 1, Math.round(sy)));
            const idx = (clampY * width + clampX) * 4;
            const r = preprocessed[idx];
            const g = preprocessed[idx + 1];
            const b = preprocessed[idx + 2];
            sumLum += calculateLuminance(r, g, b, luminanceModel);
            count++;
        }
    }
    return sumLum / (count * 255.0);
}
/**
 * Custom Dot processor that allows switching between Method A (center) and Method B (regional average).
 */
export function processDotHalftoneWithSampling(options, method) {
    const { width, height, preprocessed, config, colorMode, alphaConfig, luminanceModel } = options;
    const totalPixels = width * height;
    const out = new Uint8Array(totalPixels * 4);
    const S = Math.max(1, config.frequency || 16);
    const angleDeg = config.angle ?? 45;
    const angleRad = (angleDeg * Math.PI) / 180;
    const cosA = Math.cos(angleRad);
    const sinA = Math.sin(angleRad);
    const rMinNorm = config.minRadius !== undefined ? Math.max(0, config.minRadius) : 0.0;
    const rMaxNorm = config.maxRadius !== undefined ? Math.max(0.01, config.maxRadius) : 0.7071;
    const minR = S * rMinNorm;
    const maxR = S * rMaxNorm;
    const intensity = Math.max(0.01, config.intensity ?? 1.0);
    const isMono = colorMode === 'mono' || options.levels === 2;
    // Precompute cell centers and their sampled luminance to avoid duplicate work per cell
    const cellLuminanceCache = new Map();
    for (let y = 0; y < height; y++) {
        const rowOffset = y * width;
        for (let x = 0; x < width; x++) {
            const idx = (rowOffset + x) * 4;
            const aIn = preprocessed[idx + 3];
            if (alphaConfig.mode === 'mask' && aIn < alphaConfig.threshold) {
                out[idx + 3] = aIn;
                continue;
            }
            const u = x * cosA + y * sinA;
            const v = -x * sinA + y * cosA;
            const cellI = Math.floor(u / S);
            const cellJ = Math.floor(v / S);
            const uc = (cellI + 0.5) * S;
            const vc = (cellJ + 0.5) * S;
            const cellKey = `${cellI}_${cellJ}`;
            let cellLumNorm = cellLuminanceCache.get(cellKey);
            if (cellLumNorm === undefined) {
                const xc = uc * cosA - vc * sinA;
                const yc = uc * sinA + vc * cosA;
                if (method === 'center') {
                    const clampXc = Math.max(0, Math.min(width - 1, Math.round(xc)));
                    const clampYc = Math.max(0, Math.min(height - 1, Math.round(yc)));
                    const centerIdx = (clampYc * width + clampXc) * 4;
                    const cr = preprocessed[centerIdx];
                    const cg = preprocessed[centerIdx + 1];
                    const cb = preprocessed[centerIdx + 2];
                    cellLumNorm = calculateLuminance(cr, cg, cb, luminanceModel) / 255.0;
                }
                else {
                    cellLumNorm = sampleRegionalLuminance(xc, yc, S, cosA, sinA, preprocessed, width, height, luminanceModel);
                }
                cellLuminanceCache.set(cellKey, cellLumNorm);
            }
            // Modulate target dot radius by area: targetArea = ink * cellArea
            // Ink = (1 - lum) * intensity
            const ink = Math.max(0.0, Math.min(1.0, (1.0 - cellLumNorm) * intensity));
            const targetR = (minR + Math.sqrt(ink) * (maxR - minR));
            const du = u - uc;
            const dv = v - vc;
            const dist = Math.sqrt(du * du + dv * dv);
            const coverage = targetR <= 1e-5 ? 0.0 : Math.max(0.0, Math.min(1.0, targetR - dist + 0.5));
            if (isMono) {
                const val = coverage >= 0.5 ? 0 : 255;
                out[idx] = val;
                out[idx + 1] = val;
                out[idx + 2] = val;
            }
            else {
                const grayVal = Math.round((1.0 - coverage) * 255);
                out[idx] = grayVal;
                out[idx + 1] = grayVal;
                out[idx + 2] = grayVal;
            }
            out[idx + 3] = alphaConfig.mode === 'opaque' ? 255 : aIn;
        }
    }
    return out;
}
// Compare both methods on the 5 target images
export function runSamplingComparison() {
    const dir = import.meta.dirname;
    const outDir = path.resolve(dir, '../experiments/sprint3_sampling');
    fs.mkdirSync(outDir, { recursive: true });
    const testImages = [
        { name: 'radial-gradient', file: '../corpus/reference/radial-gradient.png' },
        { name: 'horizontal-gradient', file: '../corpus/reference/horizontal-gradient.png' },
        { name: 'diagonal-edge', file: '../corpus/reference/diagonal-edge.png' },
        { name: 'concentric-rings', file: '../corpus/reference/concentric-rings.png' }, // fine details
        { name: 'portrait', file: '../experiments/sprint2_outputs/portrait_original.png' },
    ];
    console.log('=== ETAPA 2: COMPARACIÓN DE MUESTREO (CENTRO vs REGIONAL) ===\n');
    const results = [];
    for (const item of testImages) {
        const imgPath = path.resolve(dir, item.file);
        const img = loadPng(imgPath);
        const config = {
            type: 'dot',
            frequency: 12,
            angle: 45,
            intensity: 1.0,
            dotShape: 'circle',
            minRadius: 0.0,
            maxRadius: 0.7071,
        };
        const opt = {
            width: img.width,
            height: img.height,
            preprocessed: img.data,
            config,
            colorMode: 'mono',
            levels: 2,
            alphaConfig: { mode: 'opaque', threshold: 128 },
            luminanceModel: 'bt601',
        };
        const t0 = performance.now();
        const outCenter = processDotHalftoneWithSampling(opt, 'center');
        const tCenter = performance.now() - t0;
        const t1 = performance.now();
        const outRegional = processDotHalftoneWithSampling(opt, 'regional');
        const tRegional = performance.now() - t1;
        // Metrics between center and regional
        let diffPixels = 0;
        let totalDiffL1 = 0;
        for (let i = 0; i < outCenter.length; i += 4) {
            const d = Math.abs(outCenter[i] - outRegional[i]);
            if (d > 0)
                diffPixels++;
            totalDiffL1 += d;
        }
        const mae = totalDiffL1 / (img.width * img.height);
        const percentDiff = (diffPixels / (img.width * img.height)) * 100;
        savePng(path.join(outDir, `${item.name}_center.png`), img.width, img.height, outCenter);
        savePng(path.join(outDir, `${item.name}_regional.png`), img.width, img.height, outRegional);
        // Save visual diff map (amplified)
        const diffMap = new Uint8Array(img.width * img.height * 4);
        for (let i = 0; i < outCenter.length; i += 4) {
            if (outCenter[i] !== outRegional[i]) {
                // Red for pixel diff
                diffMap[i] = 255;
                diffMap[i + 1] = 0;
                diffMap[i + 2] = 0;
            }
            else {
                diffMap[i] = 240;
                diffMap[i + 1] = 240;
                diffMap[i + 2] = 240;
            }
            diffMap[i + 3] = 255;
        }
        savePng(path.join(outDir, `${item.name}_diff.png`), img.width, img.height, diffMap);
        results.push({
            name: item.name,
            tCenter: tCenter.toFixed(2),
            tRegional: tRegional.toFixed(2),
            diffPixels,
            percentDiff: percentDiff.toFixed(2),
            mae: mae.toFixed(4),
        });
        console.log(`Image: ${item.name.padEnd(20)} | Center: ${tCenter.toFixed(1)}ms | Regional: ${tRegional.toFixed(1)}ms | Diff: ${percentDiff.toFixed(2)}% pixels (MAE: ${mae.toFixed(2)})`);
    }
    return results;
}
if (process.argv[1]?.includes('compare_sampling')) {
    runSamplingComparison();
}
//# sourceMappingURL=compare_sampling.js.map