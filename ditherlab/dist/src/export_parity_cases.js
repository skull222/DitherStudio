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
export function exportDifferentialBuffers() {
    const dir = import.meta.dirname;
    const parityDir = path.resolve(dir, '../experiments/sprint3_parity');
    fs.mkdirSync(parityDir, { recursive: true });
    const testCases = [
        { name: 'horizontal-gradient', file: '../corpus/reference/horizontal-gradient.png' },
        { name: 'radial-gradient', file: '../corpus/reference/radial-gradient.png' },
        { name: 'diagonal-edge', file: '../corpus/reference/diagonal-edge.png' },
        { name: 'portrait', file: '../experiments/sprint2_outputs/portrait_original.png' },
    ];
    const configs = [
        { algo: 'dot', shape: 'circle', angle: 45, freq: 16, intensity: 1.0 },
        { algo: 'dot', shape: 'ellipse', angle: 22.5, freq: 12, intensity: 1.25 },
        { algo: 'line', shape: 'circle', angle: 45, freq: 16, intensity: 1.0 },
        { algo: 'line', shape: 'circle', angle: 0, freq: 8, intensity: 0.75 },
        { algo: 'clustered-dot', shape: 'circle', angle: 45, freq: 16, intensity: 1.0 },
        { algo: 'clustered-dot', shape: 'circle', angle: 15, freq: 12, intensity: 1.0 },
    ];
    const manifest = [];
    for (const tc of testCases) {
        const img = loadPng(path.resolve(dir, tc.file));
        for (const c of configs) {
            const config = {
                type: c.algo,
                frequency: c.freq,
                angle: c.angle,
                intensity: c.intensity,
                dotShape: c.shape,
                minRadius: 0.0,
                maxRadius: c.algo === 'line' ? 0.5 : 0.7071,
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
            let tsOut;
            if (c.algo === 'dot')
                tsOut = processDotHalftone(opt);
            else if (c.algo === 'line')
                tsOut = processLineHalftone(opt);
            else
                tsOut = processClusteredDotHalftone(opt);
            const caseId = `${tc.name}__${c.algo}__a${c.angle}__f${c.freq}__i${c.intensity}`;
            const inputRawPath = path.join(parityDir, `${caseId}_in.raw`);
            const tsOutRawPath = path.join(parityDir, `${caseId}_ts.raw`);
            // Write raw binary buffers:
            // input: 8 bytes (w, h as u32 LE) + raw data
            const inBuf = Buffer.alloc(8 + img.data.length);
            inBuf.writeUInt32LE(img.width, 0);
            inBuf.writeUInt32LE(img.height, 4);
            inBuf.set(img.data, 8);
            fs.writeFileSync(inputRawPath, inBuf);
            // ts output: raw RGBA
            fs.writeFileSync(tsOutRawPath, Buffer.from(tsOut.buffer, tsOut.byteOffset, tsOut.byteLength));
            manifest.push({
                caseId,
                imageName: tc.name,
                width: img.width,
                height: img.height,
                algo: c.algo,
                dotShape: c.shape,
                angle: c.angle,
                frequency: c.freq,
                intensity: c.intensity,
                minRadius: 0.0,
                maxRadius: c.algo === 'line' ? 0.5 : 0.7071,
                inputFile: `${caseId}_in.raw`,
                tsOutputFile: `${caseId}_ts.raw`,
            });
        }
    }
    fs.writeFileSync(path.join(parityDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
    console.log(`Generated ${manifest.length} differential test cases in ${parityDir}`);
}
exportDifferentialBuffers();
//# sourceMappingURL=export_parity_cases.js.map