import { describe, expect, it } from 'vitest';
import { processDither } from '../engine/dither-algorithms';
import { DEFAULT_GOLDEN_TONAL_CONFIG, processGoldenTonal } from '../engine/golden-tonal';
import type { DitherConfig } from '../types';

function grayscaleRamp(width: number): Uint8Array {
  const rgba = new Uint8Array(width * 4);
  for (let x = 0; x < width; x++) {
    const value = Math.round(x * 255 / (width - 1));
    rgba.set([value, value, value, 255], x * 4);
  }
  return rgba;
}

function render(width: number, transitionWidth: number, mode: 'continuous' | 'discrete'): Uint8Array {
  const config: DitherConfig = {
    algorithm: 'golden-tonal',
    levels: 2,
    colorMode: 'tonal',
    alphaConfig: { mode: 'preserve', threshold: 128 },
    luminanceModel: 'bt601',
    adjustments: {
      brightness: 0,
      contrast: 0,
      gamma: 1,
      invert: false,
      inputDpi: 150,
      resampleMethod: 'nearest',
      sharpenStrength: 0,
      sharpenRadius: 1,
      noise: 0,
      denoise: 0,
      blur: 0,
    },
    goldenTonalConfig: {
      ...DEFAULT_GOLDEN_TONAL_CONFIG,
      mode,
      shadowDepth: 0,
      transitionWidth,
    },
  };
  return processDither({
    width,
    height: 1,
    rgba: grayscaleRamp(width),
    algorithm: config.algorithm,
    levels: config.levels,
    colorMode: config.colorMode,
    alphaConfig: config.alphaConfig,
    luminanceModel: config.luminanceModel,
    adjustments: config.adjustments,
    goldenTonalConfig: config.goldenTonalConfig,
  });
}

function maxAdjacentLuminanceStep(rgba: Uint8Array): number {
  let max = 0;
  for (let i = 0; i < rgba.length - 4; i += 4) {
    const luminance = (offset: number) => 0.299 * rgba[offset] + 0.587 * rgba[offset + 1] + 0.114 * rgba[offset + 2];
    max = Math.max(max, Math.abs(luminance(i) - luminance(i + 4)));
  }
  return max;
}

describe('Golden Tonal rendering', () => {
  it('reduces discrete threshold jumps with a controlled smoothstep transition', () => {
    const hard = render(4096, 0, 'discrete');
    const smooth = render(4096, 0.04, 'discrete');
    expect(maxAdjacentLuminanceStep(hard)).toBeGreaterThan(20);
    expect(maxAdjacentLuminanceStep(smooth)).toBeLessThan(maxAdjacentLuminanceStep(hard) * 0.3);
  });

  it('is deterministic and keeps continuous and discrete modes distinct', () => {
    const first = render(1024, 0.04, 'continuous');
    const repeated = render(1024, 0.04, 'continuous');
    const discrete = render(1024, 0, 'discrete');
    expect(first).toEqual(repeated);
    expect(first).not.toEqual(discrete);
  });

  it('keeps generic levels from changing Golden Tonal output', () => {
    const config: DitherConfig = {
      algorithm: 'golden-tonal',
      levels: 2,
      colorMode: 'tonal',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      adjustments: {
        brightness: 0,
        contrast: 0,
        gamma: 1,
        invert: false,
        inputDpi: 150,
        resampleMethod: 'nearest',
        sharpenStrength: 0,
        sharpenRadius: 1,
        noise: 0,
        denoise: 0,
        blur: 0,
      },
      goldenTonalConfig: { ...DEFAULT_GOLDEN_TONAL_CONFIG },
    };
    const input = grayscaleRamp(256);
    const renderAtLevels = (levels: number) => processDither({
      width: 256,
      height: 1,
      rgba: input,
      algorithm: config.algorithm,
      levels,
      colorMode: config.colorMode,
      alphaConfig: config.alphaConfig,
      luminanceModel: config.luminanceModel,
      adjustments: config.adjustments,
      goldenTonalConfig: config.goldenTonalConfig,
    });

    expect(renderAtLevels(4)).toEqual(renderAtLevels(2));
    expect(renderAtLevels(64)).toEqual(renderAtLevels(2));
  });

  it('keeps mode-specific settings inactive outside their rendering mode', () => {
    const input = grayscaleRamp(256);
    const renderConfig = (goldenTonalConfig: DitherConfig['goldenTonalConfig']) => processDither({
      width: 256,
      height: 1,
      rgba: input,
      algorithm: 'golden-tonal',
      levels: 2,
      colorMode: 'tonal',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      goldenTonalConfig,
    });
    const discrete = { ...DEFAULT_GOLDEN_TONAL_CONFIG, mode: 'discrete' as const };
    const continuous = { ...DEFAULT_GOLDEN_TONAL_CONFIG, mode: 'continuous' as const };

    expect(renderConfig({ ...discrete, highlightIntensity: 0.8 }))
      .toEqual(renderConfig({ ...discrete, highlightIntensity: 1.2 }));
    expect(renderConfig({ ...continuous, transitionWidth: 0 }))
      .toEqual(renderConfig({ ...continuous, transitionWidth: 0.2 }));
  });

  it('rejects invalid golden settings', () => {
    expect(() => render(32, Number.NaN, 'discrete')).toThrow(/transition width/);
  });

  it('preserves transparent RGB values and applies opaque alpha consistently', () => {
    const transparent = new Uint8Array([120, 20, 30, 0]);
    expect(processGoldenTonal(transparent, DEFAULT_GOLDEN_TONAL_CONFIG, {
      mode: 'preserve',
      threshold: 128,
    })).toEqual(transparent);
    expect(processGoldenTonal(transparent, DEFAULT_GOLDEN_TONAL_CONFIG, {
      mode: 'opaque',
      threshold: 128,
    })).toEqual(new Uint8Array([120, 20, 30, 255]));
  });
});
