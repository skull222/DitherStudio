import { describe, it, expect } from 'vitest';
import { computeMAE, computeRMSE, computeHistogram, computeHistogramDiff, computeDiffImage, computeChannelStats, compareImages, } from '../src/comparison/metrics';
function createTestImage(width, height, fillR, fillG, fillB, fillA = 255) {
    const data = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i++) {
        const idx = i * 4;
        data[idx] = fillR;
        data[idx + 1] = fillG;
        data[idx + 2] = fillB;
        data[idx + 3] = fillA;
    }
    return { width, height, data, channels: 4 };
}
describe('Comparison Metrics', () => {
    it('MAE of identical images is zero', () => {
        const a = createTestImage(10, 10, 120, 120, 120);
        const b = createTestImage(10, 10, 120, 120, 120);
        const res = computeMAE(a, b);
        expect(res.overall).toBe(0);
        expect(res.r).toBe(0);
        expect(res.g).toBe(0);
        expect(res.b).toBe(0);
    });
    it('MAE of black vs white is 255', () => {
        const black = createTestImage(10, 10, 0, 0, 0);
        const white = createTestImage(10, 10, 255, 255, 255);
        const res = computeMAE(black, white);
        expect(res.overall).toBe(255);
        expect(res.r).toBe(255);
        expect(res.g).toBe(255);
        expect(res.b).toBe(255);
    });
    it('MAE is symmetric: MAE(a, b) === MAE(b, a)', () => {
        const a = createTestImage(5, 5, 20, 40, 60);
        const b = createTestImage(5, 5, 100, 150, 200);
        expect(computeMAE(a, b)).toEqual(computeMAE(b, a));
    });
    it('RMSE of identical images is zero and black vs white is 255', () => {
        const a = createTestImage(4, 4, 50, 50, 50);
        const b = createTestImage(4, 4, 50, 50, 50);
        expect(computeRMSE(a, b).overall).toBe(0);
        const black = createTestImage(4, 4, 0, 0, 0);
        const white = createTestImage(4, 4, 255, 255, 255);
        expect(computeRMSE(black, white).overall).toBe(255);
    });
    it('computes accurate histograms with peaks at expected bins', () => {
        const img = createTestImage(8, 8, 200, 100, 50);
        const hist = computeHistogram(img);
        expect(hist.r[200]).toBe(64);
        expect(hist.g[100]).toBe(64);
        expect(hist.b[50]).toBe(64);
        expect(hist.r[0]).toBe(0);
    });
    it('computes histogram differences and Chi-squared distance', () => {
        const a = createTestImage(10, 10, 0, 0, 0);
        const b = createTestImage(10, 10, 0, 0, 0);
        const diff = computeHistogramDiff(a, b);
        expect(diff.chiSquaredR).toBe(0);
        expect(diff.chiSquaredG).toBe(0);
        expect(diff.chiSquaredB).toBe(0);
    });
    it('diff image amplification scales subtle differences', () => {
        const a = createTestImage(4, 4, 10, 10, 10);
        const b = createTestImage(4, 4, 12, 12, 12); // diff is 2
        const diff = computeDiffImage(a, b, 5); // 2 * 5 = 10
        expect(diff.data[0]).toBe(10);
        expect(diff.data[1]).toBe(10);
        expect(diff.data[2]).toBe(10);
        expect(diff.data[3]).toBe(255);
    });
    it('throws on dimension mismatch', () => {
        const a = createTestImage(4, 4, 0, 0, 0);
        const b = createTestImage(8, 8, 0, 0, 0);
        expect(() => computeMAE(a, b)).toThrow(/dimensions do not match/);
        expect(() => computeRMSE(a, b)).toThrow(/dimensions do not match/);
    });
    it('compareImages returns complete evaluation report', () => {
        const a = createTestImage(4, 4, 100, 100, 100);
        const b = createTestImage(4, 4, 100, 100, 100);
        const report = compareImages(a, b);
        expect(report.identicalPixels).toBe(16);
        expect(report.totalPixels).toBe(16);
        expect(report.identicalRatio).toBe(1.0);
        expect(report.mae.overall).toBe(0);
        expect(report.rmse.overall).toBe(0);
    });
    it('channel stats calculates min, max, mean and standard deviation', () => {
        const a = createTestImage(4, 4, 100, 100, 100);
        const b = createTestImage(4, 4, 150, 150, 150);
        const stats = computeChannelStats(a, b);
        expect(stats.r.min).toBe(50);
        expect(stats.r.max).toBe(50);
        expect(stats.r.mean).toBe(50);
        expect(stats.r.stddev).toBe(0);
    });
});
//# sourceMappingURL=metrics.test.js.map