import { describe, it, expect } from 'vitest';
import { getEngineStatus, applyDither, stubThresholdDither, stubBayerDither, stubFloydSteinberg, stubAtkinson, } from '../src/engine/rust-bridge';
function createGradient(width = 64, height = 64) {
    const data = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const idx = (y * width + x) * 4;
            const v = Math.round((x / (width - 1)) * 255);
            data[idx] = v;
            data[idx + 1] = v;
            data[idx + 2] = v;
            data[idx + 3] = 255;
        }
    }
    return { width, height, data, channels: 4 };
}
describe('Engine Bridge & Algorithms', () => {
    it('reports engine status and capabilities', () => {
        const status = getEngineStatus();
        expect(status.available).toBe(true);
        expect(status.capabilities).toContain('floyd-steinberg');
        expect(status.capabilities).toContain('bayer-8x8');
        expect(status.capabilities).toContain('atkinson');
    });
    it('threshold dithering outputs strictly binary values for mono', () => {
        const grad = createGradient(32, 32);
        const result = stubThresholdDither(grad, 2);
        for (let i = 0; i < result.data.length; i += 4) {
            const val = result.data[i];
            expect(val === 0 || val === 255).toBe(true);
            expect(result.data[i + 1]).toBe(val);
            expect(result.data[i + 2]).toBe(val);
            expect(result.data[i + 3]).toBe(255);
        }
    });
    it('bayer dithering produces deterministic structured patterns', () => {
        const grad = createGradient(64, 64);
        const res1 = stubBayerDither(grad, 8);
        const res2 = stubBayerDither(grad, 8);
        expect(res1.data).toEqual(res2.data);
    });
    it('floyd-steinberg error diffusion approximately preserves mean luminance', () => {
        const grad = createGradient(64, 64);
        const res = stubFloydSteinberg(grad);
        let sumOrig = 0;
        let sumRes = 0;
        const count = 64 * 64;
        for (let i = 0; i < count; i++) {
            sumOrig += grad.data[i * 4];
            sumRes += res.data[i * 4];
        }
        const meanOrig = sumOrig / count;
        const meanRes = sumRes / count;
        // Error diffusion preserves overall energy within a small boundary margin
        expect(Math.abs(meanOrig - meanRes)).toBeLessThan(10);
    });
    it('atkinson error diffusion runs and outputs valid binary channels', () => {
        const grad = createGradient(32, 32);
        const res = stubAtkinson(grad);
        expect(res.width).toBe(32);
        expect(res.height).toBe(32);
        for (let i = 0; i < res.data.length; i += 4) {
            const val = res.data[i];
            expect(val === 0 || val === 255).toBe(true);
        }
    });
    it('applyDither measures execution time and returns performance metrics', () => {
        const grad = createGradient(64, 64);
        const res = applyDither(grad, { algorithm: 'floyd-steinberg' });
        expect(res.durationMs).toBeGreaterThan(0);
        expect(res.algorithm).toBe('floyd-steinberg');
        expect(res.output.width).toBe(64);
    });
});
//# sourceMappingURL=engine.test.js.map