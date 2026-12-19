import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';
import { processDotHalftone, processLineHalftone, processClusteredDotHalftone, } from '../../dither-desktop/src/engine/halftone';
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
 * Creates a 400% nearest-neighbor crop around (cropX, cropY) with size (cropW, cropH)
 */
function create400PercentCrop(srcData, srcW, srcH, cropX, cropY, cropW, cropH) {
    const scale = 4;
    const outW = cropW * scale;
    const outH = cropH * scale;
    const out = new Uint8Array(outW * outH * 4);
    for (let dy = 0; dy < outH; dy++) {
        const sy = cropY + Math.floor(dy / scale);
        for (let dx = 0; dx < outW; dx++) {
            const sx = cropX + Math.floor(dx / scale);
            const srcIdx = (sy * srcW + sx) * 4;
            const outIdx = (dy * outW + dx) * 4;
            out[outIdx] = srcData[srcIdx];
            out[outIdx + 1] = srcData[srcIdx + 1];
            out[outIdx + 2] = srcData[srcIdx + 2];
            out[outIdx + 3] = srcData[srcIdx + 3];
        }
    }
    return { width: outW, height: outH, data: out };
}
export function generateQualityValidationSuite() {
    const dir = import.meta.dirname;
    const outDir = path.resolve(dir, '../experiments/sprint3_validation');
    fs.mkdirSync(outDir, { recursive: true });
    console.log('=== ETAPA 5: VALIDACION DE CALIDAD VISUAL (100% Y 400% ZOOM) ===\n');
    // Deterministic images to validate:
    // 1. Radial gradient (shows full continuous tone from dark center to white edges)
    // 2. Synthetic portrait (shows facial features, organic shading and high-contrast lines)
    const targets = [
        { name: 'radial-gradient', file: '../corpus/reference/radial-gradient.png', cropX: 96, cropY: 96, cropW: 64, cropH: 64 },
        { name: 'portrait', file: '../experiments/sprint2_outputs/portrait_original.png', cropX: 96, cropY: 64, cropW: 64, cropH: 64 },
    ];
    for (const t of targets) {
        const imgPath = path.resolve(dir, t.file);
        const img = loadPng(imgPath);
        // Save Original 100%
        savePng(path.join(outDir, `${t.name}_original_100.png`), img.width, img.height, img.data);
        // Save Original 400% zoom crop
        const origZoom = create400PercentCrop(img.data, img.width, img.height, t.cropX, t.cropY, t.cropW, t.cropH);
        savePng(path.join(outDir, `${t.name}_original_400zoom.png`), origZoom.width, origZoom.height, origZoom.data);
        // 1. Dot Halftone
        const dotCfg = {
            type: 'dot',
            frequency: 12,
            angle: 45,
            intensity: 1.0,
            dotShape: 'circle',
            minRadius: 0.0,
            maxRadius: 0.7071,
        };
        const dotOpt = {
            width: img.width,
            height: img.height,
            preprocessed: img.data,
            config: dotCfg,
            colorMode: 'mono',
            levels: 2,
            alphaConfig: { mode: 'opaque', threshold: 128 },
            luminanceModel: 'bt601',
        };
        const outDot = processDotHalftone(dotOpt);
        savePng(path.join(outDir, `${t.name}_dot_100.png`), img.width, img.height, outDot);
        const dotZoom = create400PercentCrop(outDot, img.width, img.height, t.cropX, t.cropY, t.cropW, t.cropH);
        savePng(path.join(outDir, `${t.name}_dot_400zoom.png`), dotZoom.width, dotZoom.height, dotZoom.data);
        // 2. Line Halftone
        const lineCfg = {
            type: 'line',
            frequency: 10,
            angle: 45,
            intensity: 1.0,
            minRadius: 0.0,
            maxRadius: 0.5,
        };
        const lineOpt = {
            width: img.width,
            height: img.height,
            preprocessed: img.data,
            config: lineCfg,
            colorMode: 'mono',
            levels: 2,
            alphaConfig: { mode: 'opaque', threshold: 128 },
            luminanceModel: 'bt601',
        };
        const outLine = processLineHalftone(lineOpt);
        savePng(path.join(outDir, `${t.name}_line_100.png`), img.width, img.height, outLine);
        const lineZoom = create400PercentCrop(outLine, img.width, img.height, t.cropX, t.cropY, t.cropW, t.cropH);
        savePng(path.join(outDir, `${t.name}_line_400zoom.png`), lineZoom.width, lineZoom.height, lineZoom.data);
        // 3. Clustered Dot Halftone
        const clusteredCfg = {
            type: 'clustered-dot',
            frequency: 12,
            angle: 45,
            intensity: 1.0,
        };
        const clusteredOpt = {
            width: img.width,
            height: img.height,
            preprocessed: img.data,
            config: clusteredCfg,
            colorMode: 'mono',
            levels: 2,
            alphaConfig: { mode: 'opaque', threshold: 128 },
            luminanceModel: 'bt601',
        };
        const outClustered = processClusteredDotHalftone(clusteredOpt);
        savePng(path.join(outDir, `${t.name}_clustered_dot_100.png`), img.width, img.height, outClustered);
        const clusteredZoom = create400PercentCrop(outClustered, img.width, img.height, t.cropX, t.cropY, t.cropW, t.cropH);
        savePng(path.join(outDir, `${t.name}_clustered_dot_400zoom.png`), clusteredZoom.width, clusteredZoom.height, clusteredZoom.data);
        console.log(`✓ Generada serie comparativa para ${t.name}: 100% y 400% zoom (Original, Dot, Line, Clustered Dot)`);
    }
    console.log(`\nTodas las imágenes comparativas archivadas en: ditherlab/experiments/sprint3_validation/`);
}
generateQualityValidationSuite();
//# sourceMappingURL=generate_validation_images.js.map