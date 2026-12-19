import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { PNG } from 'pngjs';
import { compareImages } from './comparison/metrics';
import { processDotHalftone, processLineHalftone, processClusteredDotHalftone } from '../../dither-desktop/src/engine/halftone';
function loadPng(filePath) {
    const fileBuf = fs.readFileSync(filePath);
    const png = PNG.sync.read(fileBuf);
    return {
        width: png.width,
        height: png.height,
        data: new Uint8Array(png.data.buffer, png.data.byteOffset, png.data.byteLength),
        channels: 4,
    };
}
async function runParityTest() {
    const dir = import.meta.dirname;
    const parityHarnessExe = path.resolve(dir, '../rust-engine/target/debug/examples/parity_harness.exe');
    const tempDir = path.resolve(dir, '../experiments/parity_test_run');
    if (!fs.existsSync(tempDir))
        fs.mkdirSync(tempDir, { recursive: true });
    const testImage = 'horizontal-gradient.png';
    const imgPath = path.resolve(dir, `../corpus/reference/${testImage}`);
    const img = loadPng(imgPath);
    const configs = [
        {
            name: 'High Density Monochrome',
            type: 'dot',
            rustType: 'dot',
            params: { freq: 16, angle: 45, intensity: 1.0, shape: 'circle' }
        },
        {
            name: 'Golden Tonal',
            type: 'dot',
            rustType: 'dot',
            params: { freq: 12, angle: 22.5, intensity: 1.2, shape: 'ellipse' }
        },
        {
            name: 'Retro Multicolor (Median-Cut)',
            type: 'clustered-dot',
            rustType: 'clustered-dot',
            params: { freq: 8, angle: 0, intensity: 1.0, shape: 'circle' }
        },
    ];
    for (const cfg of configs) {
        console.log(`\nTesting: ${cfg.name}`);
        // TS Path
        const tsOpt = {
            width: img.width,
            height: img.height,
            preprocessed: img.data,
            config: {
                type: cfg.type,
                frequency: cfg.params.freq,
                angle: cfg.params.angle,
                intensity: cfg.params.intensity,
                dotShape: cfg.params.shape,
                minRadius: 0.0,
                maxRadius: 0.7071,
            },
            colorMode: 'mono',
            levels: 2,
            alphaConfig: { mode: 'opaque', threshold: 128 },
            luminanceModel: 'bt601',
        };
        let tsData;
        if (cfg.type === 'dot')
            tsData = processDotHalftone(tsOpt);
        else if (cfg.type === 'line')
            tsData = processLineHalftone(tsOpt);
        else
            tsData = processClusteredDotHalftone(tsOpt);
        const tsImg = { ...img, data: tsData };
        // Rust Path
        const rawBuf = Buffer.alloc(8 + img.data.length);
        rawBuf.writeUInt32LE(img.width, 0);
        rawBuf.writeUInt32LE(img.height, 4);
        rawBuf.set(img.data, 8);
        const rawFilePath = path.join(tempDir, `input_${cfg.name}.raw`);
        fs.writeFileSync(rawFilePath, rawBuf);
        const rustConfig = {
            halftone_type: cfg.rustType,
            frequency: cfg.params.freq,
            angle: cfg.params.angle,
            intensity: cfg.params.intensity,
            dot_shape: cfg.params.shape,
            aspect_ratio: 1.0,
            min_radius: 0.0,
            max_radius: 0.7071,
            phase: 0.0,
        };
        const configJsonPath = path.join(tempDir, `config_${cfg.name}.json`);
        fs.writeFileSync(configJsonPath, JSON.stringify(rustConfig));
        execFileSync(parityHarnessExe, [rawFilePath, configJsonPath]);
        const rustOutBuf = fs.readFileSync(`${rawFilePath}.out`);
        const rustImg = {
            width: img.width,
            height: img.height,
            data: new Uint8Array(rustOutBuf.buffer, rustOutBuf.byteOffset, rustOutBuf.byteLength),
            channels: 4,
        };
        const report = compareImages(tsImg, rustImg);
        console.log(`- Identical Pixels Ratio: ${(report.identicalRatio * 100).toFixed(4)}%`);
        console.log(`- MAE: ${report.mae.overall.toFixed(6)}`);
        console.log(`- RMSE: ${report.rmse.overall.toFixed(6)}`);
        console.log(`- Status: ${report.identicalRatio === 1 ? 'BIT-FOR-BIT IDENTICAL' : 'DISCREPANCIES FOUND'}`);
    }
}
runParityTest().catch(console.error);
//# sourceMappingURL=execute_parity_test.js.map