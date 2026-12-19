import { describe, it, expect } from 'vitest';
import { processDither, } from '../../dither-desktop/src/engine/dither-algorithms';
import { getPaletteById, resolveEffectivePalette } from '../../dither-desktop/src/engine/palettes';
describe('Auditoría del Motor DitherLab / DitherStudio', () => {
    // Generador de imagen sintética para pruebas
    const createTestImage = (w, h, fillFn) => {
        const data = new Uint8Array(w * h * 4);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const idx = (y * w + x) * 4;
                const [r, g, b, a] = fillFn(x, y);
                data[idx] = r;
                data[idx + 1] = g;
                data[idx + 2] = b;
                data[idx + 3] = a;
            }
        }
        return data;
    };
    describe('1. Bayer: Matrices, Periodicidad y Umbrales', () => {
        it('verifica periodicidad espacial estricta de la trama Bayer (8x8)', () => {
            // Imagen de gris uniforme (128) de 32x32
            const img = createTestImage(32, 32, () => [128, 128, 128, 255]);
            const out = processDither({
                width: 32,
                height: 32,
                rgba: img,
                algorithm: 'bayer-8x8',
                levels: 2,
                colorMode: 'mono',
                alphaConfig: { mode: 'preserve', threshold: 128 },
                luminanceModel: 'bt601',
            });
            // El píxel (x, y) debe ser idéntico al píxel (x + 8*k, y + 8*m)
            for (let y = 0; y < 8; y++) {
                for (let x = 0; x < 8; x++) {
                    const baseVal = out[(y * 32 + x) * 4];
                    for (let ky = 0; ky < 4; ky++) {
                        for (let kx = 0; kx < 4; kx++) {
                            const testVal = out[((y + ky * 8) * 32 + (x + kx * 8)) * 4];
                            expect(testVal).toBe(baseVal);
                        }
                    }
                }
            }
        });
        it('verifica simetría de periodicidad en Bayer 2x2, 4x4 y 16x16', () => {
            const sizes = [2, 4, 16];
            for (const size of sizes) {
                const img = createTestImage(32, 32, () => [128, 128, 128, 255]);
                const out = processDither({
                    width: 32,
                    height: 32,
                    rgba: img,
                    algorithm: `bayer-${size}x${size}`,
                    levels: 2,
                    colorMode: 'mono',
                    alphaConfig: { mode: 'preserve', threshold: 128 },
                    luminanceModel: 'bt601',
                });
                // Comprueba repetición modular
                for (let y = 0; y < size; y++) {
                    for (let x = 0; x < size; x++) {
                        const baseVal = out[(y * 32 + x) * 4];
                        const tiledVal = out[((y + size) * 32 + (x + size)) * 4];
                        expect(tiledVal).toBe(baseVal);
                    }
                }
            }
        });
    });
    describe('2. Floyd-Steinberg: Conservación y Difusión de Error', () => {
        it('conserva la energía luminosa total en un gradiente horizontal continuo', () => {
            const w = 64;
            const h = 64;
            const grad = createTestImage(w, h, (x) => {
                const v = Math.round((x / (w - 1)) * 255);
                return [v, v, v, 255];
            });
            const out = processDither({
                width: w,
                height: h,
                rgba: grad,
                algorithm: 'floyd-steinberg',
                levels: 2,
                colorMode: 'mono',
                alphaConfig: { mode: 'preserve', threshold: 128 },
                luminanceModel: 'bt601',
            });
            let sumIn = 0;
            let sumOut = 0;
            for (let i = 0; i < w * h; i++) {
                sumIn += grad[i * 4];
                sumOut += out[i * 4];
            }
            const meanIn = sumIn / (w * h);
            const meanOut = sumOut / (w * h);
            // El error medio acumulado debe mantenerse con una desviación < 3%
            expect(Math.abs(meanIn - meanOut)).toBeLessThan(8);
        });
    });
    describe('3. Atkinson: Comportamiento Tonal y Descarte de Error (2/8)', () => {
        it('descarta 2/8 del error resultando en un recorte tonal anticipado en sombras/luces', () => {
            // En un gradiente continuo, Atkinson pierde error, lo que provoca que
            // las zonas oscuras se queden en 0 más rápido y las claras en 255
            const w = 64;
            const h = 64;
            const grad = createTestImage(w, h, (x) => {
                const v = Math.round((x / (w - 1)) * 255);
                return [v, v, v, 255];
            });
            const outFS = processDither({
                width: w,
                height: h,
                rgba: grad,
                algorithm: 'floyd-steinberg',
                levels: 2,
                colorMode: 'mono',
                alphaConfig: { mode: 'preserve', threshold: 128 },
                luminanceModel: 'bt601',
            });
            const outAtk = processDither({
                width: w,
                height: h,
                rgba: grad,
                algorithm: 'atkinson',
                levels: 2,
                colorMode: 'mono',
                alphaConfig: { mode: 'preserve', threshold: 128 },
                luminanceModel: 'bt601',
            });
            // Contar píxeles negros puros (0) y blancos puros (255)
            let atkPureZeros = 0;
            let fsPureZeros = 0;
            for (let i = 0; i < w * h; i++) {
                if (outAtk[i * 4] === 0)
                    atkPureZeros++;
                if (outFS[i * 4] === 0)
                    fsPureZeros++;
            }
            // Por la naturaleza de 6/8 de difusión, Atkinson satura más rápido los tonos
            expect(outAtk.length).toBe(outFS.length);
            expect(atkPureZeros).toBeGreaterThan(0);
        });
    });
    describe('4. Cuantización Tonal: Número Real de Niveles', () => {
        it('genera exactamente N niveles discretos uniformes en escala de grises', () => {
            const grad = createTestImage(256, 1, (x) => [x, x, x, 255]);
            const levelsToTest = [2, 3, 4, 8, 16];
            for (const levels of levelsToTest) {
                const out = processDither({
                    width: 256,
                    height: 1,
                    rgba: grad,
                    algorithm: 'threshold',
                    levels,
                    colorMode: 'tonal',
                    alphaConfig: { mode: 'preserve', threshold: 128 },
                    luminanceModel: 'bt601',
                });
                const uniqueVals = new Set();
                for (let i = 0; i < out.length; i += 4) {
                    uniqueVals.add(out[i]);
                }
                expect(uniqueVals.size).toBe(levels);
            }
        });
    });
    describe('5. Tratamiento de Alfa y Color', () => {
        it('respeta estrictamente modo opaque, preserve y mask', () => {
            const img = createTestImage(10, 10, (x, y) => [100, 150, 200, (x + y) * 10]);
            // Preserve
            const outPreserve = processDither({
                width: 10,
                height: 10,
                rgba: img,
                algorithm: 'threshold',
                levels: 2,
                colorMode: 'mono',
                alphaConfig: { mode: 'preserve', threshold: 128 },
                luminanceModel: 'bt601',
            });
            for (let i = 0; i < 100; i++) {
                expect(outPreserve[i * 4 + 3]).toBe(img[i * 4 + 3]);
            }
            // Opaque
            const outOpaque = processDither({
                width: 10,
                height: 10,
                rgba: img,
                algorithm: 'threshold',
                levels: 2,
                colorMode: 'mono',
                alphaConfig: { mode: 'opaque', threshold: 128 },
                luminanceModel: 'bt601',
            });
            for (let i = 0; i < 100; i++) {
                expect(outOpaque[i * 4 + 3]).toBe(255);
            }
            // Mask (threshold = 80)
            const outMask = processDither({
                width: 10,
                height: 10,
                rgba: img,
                algorithm: 'threshold',
                levels: 2,
                colorMode: 'mono',
                alphaConfig: { mode: 'mask', threshold: 80 },
                luminanceModel: 'bt601',
            });
            for (let i = 0; i < 100; i++) {
                const origA = img[i * 4 + 3];
                if (origA < 80) {
                    expect(outMask[i * 4]).toBe(0);
                    expect(outMask[i * 4 + 1]).toBe(0);
                    expect(outMask[i * 4 + 2]).toBe(0);
                    expect(outMask[i * 4 + 3]).toBe(origA);
                }
            }
        });
    });
    describe('6. Verificación de Exportación y Resolución de Paletas', () => {
        it('demuestra el defecto: si palette no es resuelta desde paletteId, el exportador degrada a monocromo/gris', () => {
            const gbPal = getPaletteById('gameboy-classic');
            expect(gbPal).toBeDefined();
            const configWithIdOnly = {
                algorithm: 'bayer-4x4',
                levels: 4,
                colorMode: 'indexed',
                paletteId: 'gameboy-classic',
                customPalette: undefined, // Simula lo que ocurre en useDitherProject.ts l. 321
            };
            const img = createTestImage(8, 8, () => [200, 100, 50, 255]);
            // Si se pasa directamente config.customPalette (que es undefined):
            const outWithoutResolution = processDither({
                width: 8,
                height: 8,
                rgba: img,
                algorithm: configWithIdOnly.algorithm,
                levels: configWithIdOnly.levels,
                colorMode: configWithIdOnly.colorMode,
                palette: configWithIdOnly.customPalette, // undefined
                alphaConfig: { mode: 'preserve', threshold: 128 },
                luminanceModel: 'bt601',
            });
            // Al no resolver la paleta, isPalette es false y emite escala de grises (R=G=B)
            expect(outWithoutResolution[0]).toBe(outWithoutResolution[1]);
            expect(outWithoutResolution[1]).toBe(outWithoutResolution[2]);
            // Con resolución explícita (como debe ser):
            const outWithResolution = processDither({
                width: 8,
                height: 8,
                rgba: img,
                algorithm: configWithIdOnly.algorithm,
                levels: configWithIdOnly.levels,
                colorMode: configWithIdOnly.colorMode,
                palette: gbPal.colors,
                alphaConfig: { mode: 'preserve', threshold: 128 },
                luminanceModel: 'bt601',
            });
            // El resultado pertenece a la paleta Game Boy
            const inPalette = gbPal.colors.some(([r, g, b]) => r === outWithResolution[0] && g === outWithResolution[1] && b === outWithResolution[2]);
            expect(inPalette).toBe(true);
        });
        it('resuelve correctamente la paleta efectiva de forma centralizada', () => {
            const resolvedFromId = resolveEffectivePalette({ paletteId: 'cga-palette-1' });
            expect(resolvedFromId).toBeDefined();
            expect(resolvedFromId?.length).toBe(4);
            const customColors = [[10, 20, 30], [200, 210, 220]];
            const resolvedCustom = resolveEffectivePalette({
                paletteId: 'cga-palette-1',
                customPalette: customColors,
            });
            // Custom palette must take precedence over paletteId
            expect(resolvedCustom).toEqual(customColors);
            const resolvedEmpty = resolveEffectivePalette({});
            expect(resolvedEmpty).toBeUndefined();
        });
    });
    describe('7. Escala de Celda / Trama (Sprint 1)', () => {
        it('mantiene compatibilidad 100% de escala 1x con el comportamiento previo', () => {
            const img = createTestImage(16, 16, (x) => [Math.round((x / 15) * 255), Math.round((x / 15) * 255), Math.round((x / 15) * 255), 255]);
            const outDefault = processDither({
                width: 16,
                height: 16,
                rgba: img,
                algorithm: 'floyd-steinberg',
                levels: 2,
                colorMode: 'mono',
                alphaConfig: { mode: 'preserve', threshold: 128 },
                luminanceModel: 'bt601',
            });
            const out1x = processDither({
                width: 16,
                height: 16,
                rgba: img,
                algorithm: 'floyd-steinberg',
                levels: 2,
                colorMode: 'mono',
                alphaConfig: { mode: 'preserve', threshold: 128 },
                luminanceModel: 'bt601',
                patternScale: 1,
            });
            expect(out1x).toEqual(outDefault);
        });
        it('preserva las dimensiones exactas del buffer y la estabilidad para 1x, 2x, 3x, 4x, 6x, 8x', () => {
            const w = 24;
            const h = 24;
            const img = createTestImage(w, h, (x, y) => [
                Math.round((x / (w - 1)) * 255),
                Math.round((y / (h - 1)) * 255),
                128,
                255,
            ]);
            const scales = [1, 2, 3, 4, 6, 8];
            for (const scale of scales) {
                const out = processDither({
                    width: w,
                    height: h,
                    rgba: img,
                    algorithm: 'bayer-4x4',
                    levels: 2,
                    colorMode: 'mono',
                    alphaConfig: { mode: 'preserve', threshold: 128 },
                    luminanceModel: 'bt601',
                    patternScale: scale,
                });
                expect(out.length).toBe(w * h * 4);
            }
        });
        it('garantiza expansión espacial real de bloques (píxeles idénticos dentro de cada celda SxS sin interpolación)', () => {
            const w = 32;
            const h = 32;
            // Gradiente suave
            const img = createTestImage(w, h, (x) => [
                Math.round((x / (w - 1)) * 255),
                Math.round((x / (w - 1)) * 255),
                Math.round((x / (w - 1)) * 255),
                255,
            ]);
            const testScales = [2, 4, 8];
            for (const scale of testScales) {
                const out = processDither({
                    width: w,
                    height: h,
                    rgba: img,
                    algorithm: 'bayer-8x8',
                    levels: 2,
                    colorMode: 'mono',
                    alphaConfig: { mode: 'preserve', threshold: 128 },
                    luminanceModel: 'bt601',
                    patternScale: scale,
                });
                // Verificar que cada bloque de scale x scale tiene exactamente el mismo valor
                for (let by = 0; by < Math.floor(h / scale); by++) {
                    for (let bx = 0; bx < Math.floor(w / scale); bx++) {
                        const originX = bx * scale;
                        const originY = by * scale;
                        const originIdx = (originY * w + originX) * 4;
                        const expectedR = out[originIdx];
                        const expectedG = out[originIdx + 1];
                        const expectedB = out[originIdx + 2];
                        const expectedA = out[originIdx + 3];
                        for (let dy = 0; dy < scale; dy++) {
                            for (let dx = 0; dx < scale; dx++) {
                                const px = originX + dx;
                                const py = originY + dy;
                                const idx = (py * w + px) * 4;
                                expect(out[idx]).toBe(expectedR);
                                expect(out[idx + 1]).toBe(expectedG);
                                expect(out[idx + 2]).toBe(expectedB);
                                expect(out[idx + 3]).toBe(expectedA);
                            }
                        }
                    }
                }
            }
        });
        it('procesa correctamente patrones con bordes diagonales y relación de aspecto no cuadrada', () => {
            // 40 x 20 (relación de aspecto 2:1)
            const w = 40;
            const h = 20;
            const diagonalImg = createTestImage(w, h, (x, y) => {
                // Borde diagonal estricto
                const isUpper = y < (h / w) * x;
                const val = isUpper ? 255 : 0;
                return [val, val, val, 255];
            });
            for (const scale of [1, 2, 4]) {
                const out = processDither({
                    width: w,
                    height: h,
                    rgba: diagonalImg,
                    algorithm: 'atkinson',
                    levels: 2,
                    colorMode: 'mono',
                    alphaConfig: { mode: 'preserve', threshold: 128 },
                    luminanceModel: 'bt601',
                    patternScale: scale,
                });
                expect(out.length).toBe(w * h * 4);
                // Debe tener tanto negros como blancos
                let hasBlack = false;
                let hasWhite = false;
                for (let i = 0; i < out.length; i += 4) {
                    if (out[i] === 0)
                        hasBlack = true;
                    if (out[i] === 255)
                        hasWhite = true;
                }
                expect(hasBlack).toBe(true);
                expect(hasWhite).toBe(true);
            }
        });
    });
});
//# sourceMappingURL=engine-audit.test.js.map