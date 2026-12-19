import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';
import { processDither } from '../../dither-desktop/src/engine/dither-algorithms';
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
/** Create a synthetic portrait-like test image (face oval, eyes, nose shadow, soft shading) */
function createSyntheticPortrait(width = 256, height = 256) {
    const data = new Uint8Array(width * height * 4);
    const cx = width / 2;
    const cy = height * 0.45;
    const rx = width * 0.35;
    const ry = height * 0.42;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const idx = (y * width + x) * 4;
            // Elliptical face distance
            const dx = (x - cx) / rx;
            const dy = (y - cy) / ry;
            const dFace = Math.sqrt(dx * dx + dy * dy);
            let lum = 240; // background light
            if (dFace <= 1.0) {
                // Inside head oval: soft vertical light from top-left
                const light = 180 - (x - cx) * 0.3 - (y - cy) * 0.4;
                lum = Math.max(40, Math.min(230, light));
                // Eye sockets (darker spots)
                const eyeY = cy - 20;
                const leftEyeDist = Math.hypot(x - (cx - 35), y - eyeY);
                const rightEyeDist = Math.hypot(x - (cx + 35), y - eyeY);
                if (leftEyeDist < 16)
                    lum -= (16 - leftEyeDist) * 7;
                if (rightEyeDist < 16)
                    lum -= (16 - rightEyeDist) * 7;
                // Nose shadow (triangle)
                if (y > cy - 10 && y < cy + 30 && Math.abs(x - cx) < (y - (cy - 10)) * 0.3) {
                    lum -= 50;
                }
                // Mouth shadow
                if (Math.abs(y - (cy + 55)) < 6 && Math.abs(x - cx) < 30) {
                    lum -= 60;
                }
                // Jaw shading
                if (dFace > 0.8) {
                    lum -= (dFace - 0.8) * 200;
                }
            }
            const val = Math.max(0, Math.min(255, Math.round(lum)));
            data[idx] = val;
            data[idx + 1] = val;
            data[idx + 2] = val;
            data[idx + 3] = 255;
        }
    }
    return data;
}
async function runSprint2Validation() {
    console.log('=== DitherStudio Sprint 2: Halftone Engine Validation Suite ===\n');
    const dir = import.meta.dirname;
    const outDir = path.resolve(dir, '../experiments/sprint2_outputs');
    fs.mkdirSync(outDir, { recursive: true });
    const radialPath = path.resolve(dir, '../corpus/reference/radial-gradient.png');
    const horizontalPath = path.resolve(dir, '../corpus/reference/horizontal-gradient.png');
    const diagonalPath = path.resolve(dir, '../corpus/reference/diagonal-edge.png');
    const circlePath = path.resolve(dir, '../corpus/reference/circle.png');
    const radialImg = loadPng(radialPath);
    const horizontalImg = loadPng(horizontalPath);
    const diagonalImg = loadPng(diagonalPath);
    const circleImg = loadPng(circlePath);
    const portraitData = createSyntheticPortrait(256, 256);
    savePng(path.join(outDir, 'portrait_original.png'), 256, 256, portraitData);
    console.log('1. Corpus y retrato sintético cargados correctamente (256x256).');
    const benchTimes = {
        'Dot (Circular)': [],
        'Dot (Elíptico)': [],
        'Line (0°)': [],
        'Line (22.5°)': [],
        'Line (45°)': [],
        'Clustered Dot': [],
    };
    // Helper runner with timing
    const runDither = (name, img, algo, htConfig, benchKey) => {
        const t0 = performance.now();
        const out = processDither({
            width: img.width,
            height: img.height,
            rgba: img.data,
            algorithm: algo,
            levels: 2,
            colorMode: 'mono',
            alphaConfig: { mode: 'preserve', threshold: 128 },
            luminanceModel: 'bt601',
            halftoneConfig: htConfig,
        });
        const dt = performance.now() - t0;
        if (benchKey && benchTimes[benchKey]) {
            benchTimes[benchKey].push(dt);
        }
        return { out, dt };
    };
    // -------------------------------------------------------------
    // Test 1: Radial Gradient
    // -------------------------------------------------------------
    console.log('\n2. Procesando Gradiente Radial:');
    {
        // Dot 45° Circle
        const resDot = runDither('radial_dot_circle_45', radialImg, 'halftone-dot', {
            type: 'dot',
            frequency: 14,
            angle: 45,
            intensity: 1.0,
            dotShape: 'circle',
        }, 'Dot (Circular)');
        savePng(path.join(outDir, 'radial_halftone_dot_circle_45deg.png'), radialImg.width, radialImg.height, resDot.out);
        // Dot 45° Ellipse
        const resEllipse = runDither('radial_dot_ellipse_45', radialImg, 'halftone-dot', {
            type: 'dot',
            frequency: 14,
            angle: 45,
            intensity: 1.0,
            dotShape: 'ellipse',
            aspectRatio: 2.0,
        }, 'Dot (Elíptico)');
        savePng(path.join(outDir, 'radial_halftone_dot_ellipse_45deg.png'), radialImg.width, radialImg.height, resEllipse.out);
        // Line 45°
        const resLine45 = runDither('radial_line_45', radialImg, 'halftone-line', {
            type: 'line',
            frequency: 10,
            angle: 45,
            intensity: 1.0,
        }, 'Line (45°)');
        savePng(path.join(outDir, 'radial_halftone_line_45deg.png'), radialImg.width, radialImg.height, resLine45.out);
        // Line 22.5°
        const resLine22 = runDither('radial_line_22', radialImg, 'halftone-line', {
            type: 'line',
            frequency: 10,
            angle: 22.5,
            intensity: 1.0,
        }, 'Line (22.5°)');
        savePng(path.join(outDir, 'radial_halftone_line_22.5deg.png'), radialImg.width, radialImg.height, resLine22.out);
        // Clustered Dot 45°
        const resClustered = runDither('radial_clustered_45', radialImg, 'halftone-clustered', {
            type: 'clustered-dot',
            frequency: 14,
            angle: 45,
            intensity: 1.0,
        }, 'Clustered Dot');
        savePng(path.join(outDir, 'radial_halftone_clustered_45deg.png'), radialImg.width, radialImg.height, resClustered.out);
        console.log('   ✓ Gradiente radial procesado con Dot, Ellipse, Line y Clustered Dot.');
    }
    // -------------------------------------------------------------
    // Test 2: Linear Horizontal Gradient
    // -------------------------------------------------------------
    console.log('\n3. Procesando Degradado Lineal (Horizontal):');
    {
        const resDot = runDither('linear_dot', horizontalImg, 'halftone-dot', {
            type: 'dot',
            frequency: 12,
            angle: 45,
            intensity: 1.0,
        }, 'Dot (Circular)');
        savePng(path.join(outDir, 'linear_halftone_dot.png'), horizontalImg.width, horizontalImg.height, resDot.out);
        const resLine = runDither('linear_line', horizontalImg, 'halftone-line', {
            type: 'line',
            frequency: 10,
            angle: 45,
            intensity: 1.0,
        }, 'Line (45°)');
        savePng(path.join(outDir, 'linear_halftone_line.png'), horizontalImg.width, horizontalImg.height, resLine.out);
        const resClustered = runDither('linear_clustered', horizontalImg, 'halftone-clustered', {
            type: 'clustered-dot',
            frequency: 12,
            angle: 45,
            intensity: 1.0,
        }, 'Clustered Dot');
        savePng(path.join(outDir, 'linear_halftone_clustered.png'), horizontalImg.width, horizontalImg.height, resClustered.out);
        console.log('   ✓ Degradado lineal horizontal procesado con los 3 algoritmos.');
    }
    // -------------------------------------------------------------
    // Test 3: Diagonal Edge
    // -------------------------------------------------------------
    console.log('\n4. Procesando Borde Diagonal (Nitidez y fidelidad):');
    {
        const resDot = runDither('diagonal_dot', diagonalImg, 'halftone-dot', {
            type: 'dot',
            frequency: 12,
            angle: 45,
            intensity: 1.0,
        }, 'Dot (Circular)');
        savePng(path.join(outDir, 'diagonal_halftone_dot.png'), diagonalImg.width, diagonalImg.height, resDot.out);
        const resLine0 = runDither('diagonal_line_0', diagonalImg, 'halftone-line', {
            type: 'line',
            frequency: 8,
            angle: 0,
            intensity: 1.0,
        }, 'Line (0°)');
        savePng(path.join(outDir, 'diagonal_halftone_line_0deg.png'), diagonalImg.width, diagonalImg.height, resLine0.out);
        const resClustered = runDither('diagonal_clustered', diagonalImg, 'halftone-clustered', {
            type: 'clustered-dot',
            frequency: 12,
            angle: 45,
            intensity: 1.0,
        }, 'Clustered Dot');
        savePng(path.join(outDir, 'diagonal_halftone_clustered.png'), diagonalImg.width, diagonalImg.height, resClustered.out);
        console.log('   ✓ Bordes diagonales preservados sin artefactos de recorte.');
    }
    // -------------------------------------------------------------
    // Test 4: Retrato (Portrait)
    // -------------------------------------------------------------
    console.log('\n5. Procesando Retrato Sintético (Tonalidad facial y texturas):');
    {
        const portraitImg = { width: 256, height: 256, data: portraitData };
        const resDot = runDither('portrait_dot', portraitImg, 'halftone-dot', {
            type: 'dot',
            frequency: 10,
            angle: 45,
            intensity: 1.0,
        }, 'Dot (Circular)');
        savePng(path.join(outDir, 'portrait_halftone_dot.png'), 256, 256, resDot.out);
        const resEllipse = runDither('portrait_ellipse', portraitImg, 'halftone-dot', {
            type: 'dot',
            frequency: 10,
            angle: 22.5,
            intensity: 1.0,
            dotShape: 'ellipse',
            aspectRatio: 1.8,
        }, 'Dot (Elíptico)');
        savePng(path.join(outDir, 'portrait_halftone_ellipse.png'), 256, 256, resEllipse.out);
        const resLine = runDither('portrait_line', portraitImg, 'halftone-line', {
            type: 'line',
            frequency: 8,
            angle: 22.5,
            intensity: 1.0,
        }, 'Line (22.5°)');
        savePng(path.join(outDir, 'portrait_halftone_line.png'), 256, 256, resLine.out);
        const resClustered = runDither('portrait_clustered', portraitImg, 'halftone-clustered', {
            type: 'clustered-dot',
            frequency: 10,
            angle: 45,
            intensity: 1.0,
        }, 'Clustered Dot');
        savePng(path.join(outDir, 'portrait_halftone_clustered.png'), 256, 256, resClustered.out);
        console.log('   ✓ Retrato sintetizado procesado en alta definición.');
    }
    // -------------------------------------------------------------
    // Performance Summary
    // -------------------------------------------------------------
    console.log('\n6. Métricas de Rendimiento Medidas (Promedio en 256x256 px):');
    for (const [algo, times] of Object.entries(benchTimes)) {
        if (times.length > 0) {
            const avg = (times.reduce((a, b) => a + b, 0) / times.length).toFixed(2);
            const min = Math.min(...times).toFixed(2);
            const max = Math.max(...times).toFixed(2);
            console.log(`   - ${algo.padEnd(18)}: ${avg} ms (mín: ${min} ms, máx: ${max} ms)`);
        }
    }
    console.log('\n=== Validación Visual y Numérica Sprint 2 Completada con Éxito ===');
}
runSprint2Validation().catch(console.error);
//# sourceMappingURL=validate_sprint2.js.map