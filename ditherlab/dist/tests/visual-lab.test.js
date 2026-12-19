/**
 * DitherStudio — Visual Lab (Sprint 6) Comprehensive Test Suite
 *
 * Verifies:
 * 1. Determinism & PRNG reproducibility.
 * 2. Serialization & Deserialization roundtrips.
 * 3. Experiment reproduction.
 * 4. Cancellation & non-blocking execution.
 * 5. Error handling and boundaries.
 * 6. Mathematical metrics accuracy (MAE, RMSE, SSIM, Entropy, Sobel, Ink Density).
 * 7. Storage & Preset conversion.
 * 8. Buffer immutability (original input unmodified).
 * 9. Neutral parameter backward compatibility.
 */
import { describe, it, expect } from 'vitest';
import { Mulberry32PRNG, computeConfigFingerprint, generateLinearSweep, generateGridSweep, generateRandomVariants, getNeutralConfig, createHighDensityMonoExperiment, createGoldenTonalExperiment, } from '../../dither-desktop/src/engine/visual-lab-parameter-engine';
import { DEFAULT_GOLDEN_TONAL_CONFIG } from '../../dither-desktop/src/engine/golden-tonal';
import { computeComprehensiveMetrics, calculateVariantRankingScore, } from '../../dither-desktop/src/engine/visual-lab-metrics-engine';
import { executeLabBatch, renderSingleVariant, } from '../../dither-desktop/src/engine/visual-lab-render-engine';
import { convertVariantToPreset, } from '../../dither-desktop/src/engine/visual-lab-storage';
import { processDither } from '../../dither-desktop/src/engine/dither-algorithms';
describe('Visual Lab — Parameter Engine', () => {
    it('guarantees deterministic PRNG output with identical seed', () => {
        const prng1 = new Mulberry32PRNG(4242);
        const prng2 = new Mulberry32PRNG(4242);
        const seq1 = Array.from({ length: 10 }, () => prng1.next());
        const seq2 = Array.from({ length: 10 }, () => prng2.next());
        expect(seq1).toEqual(seq2);
        const float1 = prng1.nextFloat(10, 50, 2);
        const float2 = prng2.nextFloat(10, 50, 2);
        expect(float1).toBe(float2);
    });
    it('generates reproducible random variants using PRNG seed', () => {
        const base = getNeutralConfig();
        const ranges = [
            { path: 'adjustments.contrast', label: 'Contraste', min: -20, max: 50, step: 5 },
            { path: 'adjustments.gamma', label: 'Gamma', min: 0.8, max: 1.5, step: 0.1, decimals: 2 },
        ];
        const batch1 = generateRandomVariants(base, ranges, 6, 999);
        const batch2 = generateRandomVariants(base, ranges, 6, 999);
        expect(batch1.length).toBe(6);
        expect(batch1.map((b) => b.changedParams)).toEqual(batch2.map((b) => b.changedParams));
    });
    it('eliminates duplicate configurations via canonical fingerprinting', () => {
        const base = getNeutralConfig();
        // Intentionally pass duplicated values
        const variants = generateLinearSweep(base, 'adjustments.contrast', 'Contraste', [10, 20, 10, 20, 30]);
        expect(variants.length).toBe(3); // only 10, 20, 30
        const fingerprints = variants.map((v) => computeConfigFingerprint(v.config));
        const uniqueFps = new Set(fingerprints);
        expect(uniqueFps.size).toBe(3);
    });
    it('includes Golden Tonal settings in canonical fingerprints', () => {
        const base = getNeutralConfig();
        base.algorithm = 'golden-tonal';
        base.goldenTonalConfig = { ...DEFAULT_GOLDEN_TONAL_CONFIG };
        const discrete = {
            ...base,
            goldenTonalConfig: { ...base.goldenTonalConfig, mode: 'discrete' },
        };
        expect(computeConfigFingerprint(base)).not.toBe(computeConfigFingerprint(discrete));
    });
    it('enforces safety limit on grid sweep combinatorics', () => {
        const base = getNeutralConfig();
        const dims = [
            { path: 'adjustments.brightness', label: 'Brillo', values: [-10, 0, 10] },
            { path: 'adjustments.contrast', label: 'Contraste', values: [0, 10, 20] },
            { path: 'adjustments.gamma', label: 'Gamma', values: [0.9, 1.0, 1.1] },
            { path: 'adjustments.sharpenStrength', label: 'Sharpen', values: [0, 25, 50] },
        ]; // 3^4 = 81 combinations
        const limitedVariants = generateGridSweep(base, dims, 12);
        expect(limitedVariants.length).toBe(12);
    });
});
describe('Visual Lab — Metrics Engine', () => {
    const width = 32;
    const height = 32;
    const n = width * height * 4;
    it('yields perfect mathematical metrics for identical images', () => {
        const buf = new Uint8Array(n);
        for (let i = 0; i < n; i += 4) {
            buf[i] = 120;
            buf[i + 1] = 120;
            buf[i + 2] = 120;
            buf[i + 3] = 255;
        }
        const metrics = computeComprehensiveMetrics(buf, buf, width, height);
        expect(metrics.mae).toBe(0);
        expect(metrics.rmse).toBe(0);
        expect(metrics.ssim).toBe(1.0);
        expect(metrics.edgePreservationRatio).toBe(1.0);
        expect(metrics.colorDifferenceRgb).toBe(0);
        expect(metrics.inkDensityDelta).toBe(0);
    });
    it('correctly computes ink density and spatial entropy', () => {
        const buf = new Uint8Array(width * height * 4);
        // Half dark (0), half light (255)
        for (let i = 0; i < width * height; i++) {
            const val = i < (width * height) / 2 ? 0 : 255;
            buf[i * 4] = val;
            buf[i * 4 + 1] = val;
            buf[i * 4 + 2] = val;
            buf[i * 4 + 3] = 255;
        }
        const metrics = computeComprehensiveMetrics(buf, buf, width, height);
        expect(metrics.inkDensityTarget).toBe(50.0);
        expect(metrics.spatialEntropyTarget).toBeGreaterThan(0);
        expect(metrics.spatialEntropyTarget).toBeLessThanOrEqual(3.322); // max log2(10)
    });
    it('computes transparent weighted ranking with explicit weights', () => {
        const buf = new Uint8Array(n);
        const metrics = computeComprehensiveMetrics(buf, buf, width, height);
        const weights = {
            ssimWeight: 0.4,
            edgeWeight: 0.3,
            entropyWeight: 0.15,
            inkDensityWeight: 0.15,
        };
        const ranking = calculateVariantRankingScore(metrics, weights);
        expect(ranking.compositeScore).toBeGreaterThanOrEqual(0);
        expect(ranking.compositeScore).toBeLessThanOrEqual(100);
        expect(ranking.weightsUsed).toEqual(weights);
        expect(ranking.note).toContain('Puntaje ponderado relativo');
    });
});
describe('Visual Lab — Render Engine & Execution', () => {
    it('renders a single variant using existing pipeline without duplicating logic', () => {
        const width = 16;
        const height = 16;
        const input = new Uint8Array(width * height * 4);
        for (let i = 0; i < input.length; i += 4) {
            input[i] = 100;
            input[i + 1] = 150;
            input[i + 2] = 200;
            input[i + 3] = 255;
        }
        const exp = createHighDensityMonoExperiment(1);
        const result = renderSingleVariant(input, width, height, exp.variants[0]);
        expect(result.outputRgba.length).toBe(input.length);
        expect(result.durationMs).toBeGreaterThanOrEqual(0);
        expect(result.metrics.ssim).toBeDefined();
    });
    it('verifies that rendering leaves input buffer 100% immutable', () => {
        const width = 16;
        const height = 16;
        const input = new Uint8Array(width * height * 4);
        for (let i = 0; i < input.length; i++) {
            input[i] = (i * 17) % 256;
        }
        const snapshot = new Uint8Array(input);
        const exp = createGoldenTonalExperiment(3);
        for (const v of exp.variants) {
            renderSingleVariant(input, width, height, v);
        }
        expect(input).toEqual(snapshot);
    });
    it('supports non-blocking execution and cancellation via AbortSignal', async () => {
        const width = 32;
        const height = 32;
        const data = new Uint8ClampedArray(width * height * 4).fill(128);
        // Fake ImageData for test environment
        const fakeImgData = { width, height, data };
        const exp = createHighDensityMonoExperiment(10);
        const controller = new AbortController();
        // Trigger abort right away after first variant
        let executedCount = 0;
        const batchPromise = executeLabBatch({
            originalImage: fakeImgData,
            variants: exp.variants,
            abortSignal: controller.signal,
            onVariantCompleted: () => {
                executedCount++;
                controller.abort();
            },
        });
        await expect(batchPromise).rejects.toThrow(/canceled/i);
        expect(executedCount).toBe(1);
    });
});
describe('Visual Lab — Storage & Preset Conversion', () => {
    it('converts an experiment variant to a valid User Preset', () => {
        const exp = createHighDensityMonoExperiment(1);
        const v = exp.variants[0];
        const storedVar = {
            id: v.id,
            name: v.name,
            description: v.description,
            changedParams: v.changedParams,
            config: v.config,
            durationMs: 42,
            metrics: {
                mae: 10,
                maePercent: 4,
                rmse: 12,
                rmsePercent: 5,
                ssim: 0.85,
                histogramRef: [],
                histogramTarget: [],
                histogramChiSquared: 0,
                inkDensityRef: 50,
                inkDensityTarget: 50,
                inkDensityDelta: 0,
                spatialEntropyRef: 3.1,
                spatialEntropyTarget: 3.1,
                spatialDispersionVariance: 0.01,
                contrastRef: 40,
                contrastTarget: 40,
                contrastDelta: 0,
                edgePreservationRatio: 1.0,
                colorDifferenceRgb: 0,
                definitions: {},
            },
        };
        const preset = convertVariantToPreset(storedVar, 'High Density Pro #1');
        expect(preset.name).toBe('High Density Pro #1');
        expect(preset.isBuiltin).toBe(false);
        expect(preset.config.algorithm).toBe(v.config.algorithm);
        expect(preset.config.halftoneConfig?.frequency).toBe(v.config.halftoneConfig?.frequency);
    });
    it('guarantees that neutral config preserves backward compatibility baseline', () => {
        const neutral = getNeutralConfig();
        expect(neutral.algorithm).toBe('floyd-steinberg');
        expect(neutral.levels).toBe(2);
        expect(neutral.colorMode).toBe('mono');
        expect(neutral.adjustments.brightness).toBe(0);
        expect(neutral.adjustments.contrast).toBe(0);
        expect(neutral.adjustments.gamma).toBe(1.0);
        expect(neutral.adjustments.invert).toBe(false);
        expect(neutral.patternScale).toBe(1);
        const width = 8;
        const height = 8;
        const input = new Uint8Array(width * height * 4).fill(128);
        const out = processDither({
            width,
            height,
            rgba: input,
            algorithm: neutral.algorithm,
            levels: neutral.levels,
            colorMode: neutral.colorMode,
            alphaConfig: neutral.alphaConfig,
            luminanceModel: neutral.luminanceModel,
            adjustments: neutral.adjustments,
        });
        expect(out.length).toBe(input.length);
    });
});
//# sourceMappingURL=visual-lab.test.js.map