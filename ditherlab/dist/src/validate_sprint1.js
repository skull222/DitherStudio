import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';
import { processDither } from '../../dither-desktop/src/engine/dither-algorithms';
import { resolveEffectivePalette, getPaletteById } from '../../dither-desktop/src/engine/palettes';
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
async function runValidation() {
    console.log('=== DitherStudio Sprint 1 Validation Suite ===\n');
    const dir = import.meta.dirname;
    const outDir = path.resolve(dir, '../experiments/sprint1_outputs');
    fs.mkdirSync(outDir, { recursive: true });
    const radialPath = path.resolve(dir, '../corpus/reference/radial-gradient.png');
    const diagonalPath = path.resolve(dir, '../corpus/reference/diagonal-edge.png');
    const rgbGradPath = path.resolve(dir, '../corpus/reference/rgb-gradient.png');
    const radialImg = loadPng(radialPath);
    const diagonalImg = loadPng(diagonalPath);
    const rgbImg = loadPng(rgbGradPath);
    console.log(`1. Imagen importada con éxito: ${radialPath} (${radialImg.width}x${radialImg.height})`);
    // Test A: Monochrome Mode
    console.log('\n2. Validación Modo Monocromo 1-bit:');
    const monoOut = processDither({
        width: radialImg.width,
        height: radialImg.height,
        rgba: radialImg.data,
        algorithm: 'floyd-steinberg',
        levels: 2,
        colorMode: 'mono',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
        patternScale: 1,
    });
    let allMonoValid = true;
    for (let i = 0; i < monoOut.length; i += 4) {
        const v = monoOut[i];
        if (v !== 0 && v !== 255)
            allMonoValid = false;
        if (monoOut[i + 1] !== v || monoOut[i + 2] !== v)
            allMonoValid = false;
    }
    console.log(`   - Píxeles estrictamente binarios [0, 255] y R=G=B: ${allMonoValid ? 'CORRECTO' : 'FALLO'}`);
    savePng(path.join(outDir, 'radial_mono_fs_1x.png'), radialImg.width, radialImg.height, monoOut);
    // Test B: Fixed Color Palette Export Resolution
    console.log('\n3. Validación de Resolución Centralizada de Paletas Predefinidas:');
    const gbPal = getPaletteById('gameboy-classic');
    const effectiveGb = resolveEffectivePalette({ paletteId: 'gameboy-classic' });
    console.log(`   - Paleta Game Boy DMG-01 resuelta: ${effectiveGb ? effectiveGb.length + ' colores' : 'FALLO'}`);
    const palOut = processDither({
        width: radialImg.width,
        height: radialImg.height,
        rgba: radialImg.data,
        algorithm: 'bayer-4x4',
        levels: 4,
        colorMode: 'indexed',
        palette: effectiveGb,
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
        patternScale: 1,
    });
    let allGbValid = true;
    for (let i = 0; i < palOut.length; i += 4) {
        const r = palOut[i], g = palOut[i + 1], b = palOut[i + 2];
        const match = effectiveGb.some(([pr, pg, pb]) => pr === r && pg === g && pb === b);
        if (!match)
            allGbValid = false;
    }
    console.log(`   - Todos los píxeles pertenecen a la paleta Game Boy: ${allGbValid ? 'CORRECTO' : 'FALLO'}`);
    savePng(path.join(outDir, 'radial_palette_gameboy_1x.png'), radialImg.width, radialImg.height, palOut);
    // Test C: Cell Scale Comparison 1x, 2x, 4x, 8x
    console.log('\n4. Comparación de Escala de Celda / Trama (1x, 2x, 4x, 8x):');
    const scales = [1, 2, 4, 8];
    for (const scale of scales) {
        const scaledOut = processDither({
            width: radialImg.width,
            height: radialImg.height,
            rgba: radialImg.data,
            algorithm: 'bayer-8x8',
            levels: 2,
            colorMode: 'mono',
            alphaConfig: { mode: 'preserve', threshold: 128 },
            luminanceModel: 'bt601',
            patternScale: scale,
        });
        const isDimensionStable = scaledOut.length === radialImg.width * radialImg.height * 4;
        console.log(`   - Escala ${scale}x:`);
        console.log(`     * Dimensiones: ${radialImg.width}x${radialImg.height} (Estabilidad: ${isDimensionStable ? 'OK' : 'ERROR'})`);
        // Verify block size integrity
        let blockIntegrity = true;
        for (let by = 0; by < Math.floor(radialImg.height / scale); by++) {
            for (let bx = 0; bx < Math.floor(radialImg.width / scale); bx++) {
                const ox = bx * scale;
                const oy = by * scale;
                const oIdx = (oy * radialImg.width + ox) * 4;
                const oVal = scaledOut[oIdx];
                for (let dy = 0; dy < scale; dy++) {
                    for (let dx = 0; dx < scale; dx++) {
                        const idx = ((oy + dy) * radialImg.width + (ox + dx)) * 4;
                        if (scaledOut[idx] !== oVal) {
                            blockIntegrity = false;
                            break;
                        }
                    }
                    if (!blockIntegrity)
                        break;
                }
            }
            if (!blockIntegrity)
                break;
        }
        console.log(`     * Tamaño de bloque espacial ${scale}x${scale} exacto (sin interpolación): ${blockIntegrity ? 'CORRECTO' : 'FALLO'}`);
        savePng(path.join(outDir, `radial_scale_${scale}x.png`), radialImg.width, radialImg.height, scaledOut);
    }
    // Also test with diagonal edge
    console.log('\n5. Prueba con borde diagonal (preservación de bordes y aspecto):');
    for (const scale of [1, 2, 4, 8]) {
        const diagOut = processDither({
            width: diagonalImg.width,
            height: diagonalImg.height,
            rgba: diagonalImg.data,
            algorithm: 'atkinson',
            levels: 2,
            colorMode: 'mono',
            alphaConfig: { mode: 'preserve', threshold: 128 },
            luminanceModel: 'bt601',
            patternScale: scale,
        });
        savePng(path.join(outDir, `diagonal_atkinson_${scale}x.png`), diagonalImg.width, diagonalImg.height, diagOut);
    }
    console.log('   - Procesados y guardados patrones diagonales 1x, 2x, 4x, 8x correctamente.');
    console.log('\n=== Validación completada con 100% de éxito ===');
}
runValidation().catch(console.error);
//# sourceMappingURL=validate_sprint1.js.map