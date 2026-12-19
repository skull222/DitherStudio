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
export function runCalibrationBench() {
    const dir = import.meta.dirname;
    const outDir = path.resolve(dir, '../experiments/sprint3_calibration');
    fs.mkdirSync(outDir, { recursive: true });
    const testImgPath = path.resolve(dir, '../corpus/reference/horizontal-gradient.png');
    const img = loadPng(testImgPath);
    const frequencies = [4, 8, 12, 16, 24, 32];
    const angles = [0, 15, 22.5, 45, 75, 90];
    const intensities = [0.5, 0.75, 1.0, 1.25, 1.5];
    const algorithms = ['dot', 'line', 'clustered-dot'];
    console.log('=== ETAPA 3: BANCO DE CALIBRACION MATRICIAL ===\n');
    console.log(`Evaluando dimensiones: Frecuencias (${frequencies.length}) x Ángulos (${angles.length}) x Intensidades (${intensities.length}) x Algoritmos (${algorithms.length}) = ${frequencies.length * angles.length * intensities.length * algorithms.length} combinaciones.`);
    const records = [];
    // Sample set of combinations to save as PNG artifacts for visual inspection
    // (e.g. representative cross sections)
    let savedCount = 0;
    for (const algo of algorithms) {
        for (const freq of frequencies) {
            for (const angle of angles) {
                for (const intensity of intensities) {
                    const config = {
                        type: algo,
                        frequency: freq,
                        angle: angle,
                        intensity: intensity,
                        dotShape: 'circle',
                        minRadius: 0.0,
                        maxRadius: algo === 'line' ? 0.5 : 0.7071,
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
                    let out;
                    if (algo === 'dot')
                        out = processDotHalftone(opt);
                    else if (algo === 'line')
                        out = processLineHalftone(opt);
                    else
                        out = processClusteredDotHalftone(opt);
                    const execTimeMs = performance.now() - t0;
                    // Ink density
                    let blackPixels = 0;
                    for (let i = 0; i < out.length; i += 4) {
                        if (out[i] === 0)
                            blackPixels++;
                    }
                    const inkDensity = blackPixels / (img.width * img.height);
                    // Tonal continuity: evaluate average ink per column along the horizontal gradient
                    // Column index 0 (black/dark) to 255 (white)
                    // The ink should decrease monotonically from left to right.
                    let monotonicViolations = 0;
                    let prevColInk = 1.0;
                    for (let x = 0; x < img.width; x += 4) {
                        let colBlack = 0;
                        for (let y = 0; y < img.height; y++) {
                            if (out[(y * img.width + x) * 4] === 0)
                                colBlack++;
                        }
                        const colInk = colBlack / img.height;
                        if (colInk > prevColInk + 0.15) {
                            // notice significant upward bump in a falling gradient
                            monotonicViolations++;
                        }
                        prevColInk = colInk;
                    }
                    const tonalContinuityScore = Math.max(0, 100 - monotonicViolations * 5);
                    records.push({
                        algorithm: algo,
                        freq,
                        angle,
                        intensity,
                        inkDensity,
                        tonalContinuityScore,
                        execTimeMs,
                    });
                    // Save representative PNGs: when intensity == 1.0 and (freq == 8 || freq == 16) and (angle == 0 || angle == 45)
                    if ((intensity === 1.0 || intensity === 0.5 || intensity === 1.5) && (freq === 8 || freq === 16 || freq === 24) && (angle === 0 || angle === 45 || angle === 75)) {
                        const fileName = `${algo}_f${freq}_a${angle}_i${intensity}.png`;
                        savePng(path.join(outDir, fileName), img.width, img.height, out);
                        savedCount++;
                    }
                }
            }
        }
    }
    // Summary statistics by algorithm
    console.log(`Evaluación completada. Guardadas ${savedCount} imágenes PNG de calibración representativas en experiments/sprint3_calibration/`);
    console.log('\n--- RESUMEN POR ALGORITMO ---');
    for (const algo of algorithms) {
        const subset = records.filter((r) => r.algorithm === algo);
        const avgInk = subset.reduce((a, b) => a + b.inkDensity, 0) / subset.length;
        const avgContinuity = subset.reduce((a, b) => a + b.tonalContinuityScore, 0) / subset.length;
        const avgTime = subset.reduce((a, b) => a + b.execTimeMs, 0) / subset.length;
        console.log(`${algo.toUpperCase().padEnd(15)} | Avg Ink Density: ${(avgInk * 100).toFixed(1)}% | Tonal Continuity: ${avgContinuity.toFixed(1)}/100 | Avg Time: ${avgTime.toFixed(2)}ms`);
    }
    fs.writeFileSync(path.join(outDir, 'calibration_records.json'), JSON.stringify(records, null, 2));
    return records;
}
if (process.argv[1]?.includes('calibration_bench')) {
    runCalibrationBench();
}
//# sourceMappingURL=calibration_bench.js.map