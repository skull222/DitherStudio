import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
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
export function runParityValidation() {
    const dir = import.meta.dirname;
    const parityHarnessExe = path.resolve(dir, '../rust-engine/target/debug/examples/parity_harness.exe');
    const tempDir = path.resolve(dir, '../experiments/sprint3_parity');
    fs.mkdirSync(tempDir, { recursive: true });
    console.log('=== ETAPA 4: PRUEBAS DIFERENCIALES PARIDAD TYPESCRIPT / RUST ===\n');
    // Test images:
    // 1. Synthetic test buffer 64x64
    // 2. Horizontal gradient 256x256
    // 3. Radial gradient 256x256
    // 4. Diagonal edge 256x256
    // 5. Synthetic portrait 256x256
    const testCases = [
        { name: 'horizontal-gradient', file: '../corpus/reference/horizontal-gradient.png' },
        { name: 'radial-gradient', file: '../corpus/reference/radial-gradient.png' },
        { name: 'diagonal-edge', file: '../corpus/reference/diagonal-edge.png' },
        { name: 'portrait', file: '../experiments/sprint2_outputs/portrait_original.png' },
    ];
    const algorithms = [
        { type: 'dot', shape: 'circle', angle: 45, freq: 16, intensity: 1.0 },
        { type: 'dot', shape: 'ellipse', angle: 22.5, freq: 12, intensity: 1.25 },
        { type: 'line', shape: 'circle', angle: 45, freq: 16, intensity: 1.0 },
        { type: 'line', shape: 'circle', angle: 0, freq: 8, intensity: 0.75 },
        { type: 'clustered-dot', shape: 'circle', angle: 45, freq: 16, intensity: 1.0 },
        { type: 'clustered-dot', shape: 'circle', angle: 15, freq: 12, intensity: 1.0 },
    ];
    const results = [];
    for (const tc of testCases) {
        const imgPath = path.resolve(dir, tc.file);
        const img = loadPng(imgPath);
        const totalPixels = img.width * img.height;
        // Prepare raw buffer file for Rust: 8 bytes header (width u32 LE, height u32 LE) + raw data
        const rawBuf = Buffer.alloc(8 + img.data.length);
        rawBuf.writeUInt32LE(img.width, 0);
        rawBuf.writeUInt32LE(img.height, 4);
        rawBuf.set(img.data, 8);
        const rawFilePath = path.join(tempDir, `input_${tc.name}.raw`);
        fs.writeFileSync(rawFilePath, rawBuf);
        for (const algoCfg of algorithms) {
            const config = {
                type: algoCfg.type,
                frequency: algoCfg.freq,
                angle: algoCfg.angle,
                intensity: algoCfg.intensity,
                dotShape: algoCfg.shape,
                minRadius: 0.0,
                maxRadius: algoCfg.type === 'line' ? 0.5 : 0.7071,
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
            // 1. Run TypeScript
            let tsOut;
            if (algoCfg.type === 'dot')
                tsOut = processDotHalftone(opt);
            else if (algoCfg.type === 'line')
                tsOut = processLineHalftone(opt);
            else
                tsOut = processClusteredDotHalftone(opt);
            // 2. Run Rust via parity_harness
            // Rust serde requires kebab-case for halftone_type: "dot", "line", "clustered-dot"
            const rustConfig = {
                halftone_type: algoCfg.type,
                frequency: algoCfg.freq,
                angle: algoCfg.angle,
                intensity: algoCfg.intensity,
                dot_shape: algoCfg.shape,
                aspect_ratio: 1.0,
                min_radius: 0.0,
                max_radius: algoCfg.type === 'line' ? 0.5 : 0.7071,
                phase: 0.0,
            };
            const configJsonPath = path.join(tempDir, `config_${tc.name}_${algoCfg.type}.json`);
            fs.writeFileSync(configJsonPath, JSON.stringify(rustConfig));
            execFileSync(parityHarnessExe, [rawFilePath, configJsonPath]);
            const rustOutBuf = fs.readFileSync(`${rawFilePath}.out`);
            const rustOut = new Uint8Array(rustOutBuf.buffer, rustOutBuf.byteOffset, rustOutBuf.byteLength);
            // 3. Pixel-by-pixel differential comparison
            let diffPixels = 0;
            let sumL1 = 0;
            let sumL2 = 0;
            let maxDiffChannel = 0;
            const diffCoordsSample = [];
            for (let y = 0; y < img.height; y++) {
                for (let x = 0; x < img.width; x++) {
                    const idx = (y * img.width + x) * 4;
                    // check R channel (mono)
                    const tsVal = tsOut[idx];
                    const rustVal = rustOut[idx];
                    const diff = Math.abs(tsVal - rustVal);
                    if (diff > 0) {
                        diffPixels++;
                        sumL1 += diff;
                        sumL2 += diff * diff;
                        if (diff > maxDiffChannel)
                            maxDiffChannel = diff;
                        if (diffCoordsSample.length < 5) {
                            diffCoordsSample.push({ x, y, ts: tsVal, rust: rustVal });
                        }
                    }
                }
            }
            const mae = sumL1 / totalPixels;
            const rmse = Math.sqrt(sumL2 / totalPixels);
            const percentDiff = (diffPixels / totalPixels) * 100;
            const record = {
                image: tc.name,
                algo: `${algoCfg.type} (${algoCfg.shape})`,
                angle: algoCfg.angle,
                freq: algoCfg.freq,
                intensity: algoCfg.intensity,
                totalPixels,
                diffPixels,
                percentDiff,
                mae,
                rmse,
                maxDiffChannel,
                diffCoordsSample,
            };
            results.push(record);
            const passStr = percentDiff < 0.05 ? 'PASSED (STRICT)' : percentDiff < 0.5 ? 'TOLERATED (ROUNDING)' : 'FAIL';
            console.log(`[${passStr}] ${tc.name.padEnd(20)} | ${algoCfg.type.padEnd(14)} a:${algoCfg.angle}° f:${algoCfg.freq}px | Diff: ${diffPixels}/${totalPixels} (${percentDiff.toFixed(3)}%) | MAE: ${mae.toFixed(4)} | RMSE: ${rmse.toFixed(4)}`);
            if (diffCoordsSample.length > 0 && percentDiff > 0.1) {
                console.log(`    Muestras de coordenadas con diferencia:`, JSON.stringify(diffCoordsSample));
            }
        }
    }
    fs.writeFileSync(path.join(tempDir, 'parity_results.json'), JSON.stringify(results, null, 2));
    return results;
}
if (process.argv[1]?.includes('parity_harness_ts')) {
    runParityValidation();
}
//# sourceMappingURL=parity_harness_ts.js.map