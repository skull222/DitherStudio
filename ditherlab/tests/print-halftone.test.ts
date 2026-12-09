import { describe, expect, it } from 'vitest';
import { processDither } from '../../dither-desktop/src/engine/dither-algorithms';
import {
  getHalftonePrintGeometry,
  resolveHalftoneCellSizePx,
} from '../../dither-desktop/src/engine/print-geometry';
import type { DitherAlgorithm, HalftoneConfig } from '../../dither-desktop/src/types';

const createGradient = (width: number, height: number): Uint8Array => {
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = Math.round(((x + y) / (width + height - 2)) * 255);
      const index = (y * width + x) * 4;
      rgba[index] = value;
      rgba[index + 1] = value;
      rgba[index + 2] = value;
      rgba[index + 3] = 255;
    }
  }
  return rgba;
};

const baseConfig: HalftoneConfig = {
  type: 'dot',
  frequency: 5,
  angle: 45,
  intensity: 1,
  documentDpi: 300,
  screenLpi: 60,
  dotDiameterMm: 0.6,
  dotGain: 0,
  jitter: 0,
  seed: 7,
};

const render = (algorithm: DitherAlgorithm, halftoneConfig: HalftoneConfig = baseConfig) =>
  processDither({
    width: 64,
    height: 64,
    rgba: createGradient(64, 64),
    algorithm,
    levels: 2,
    colorMode: 'mono',
    alphaConfig: { mode: 'preserve', threshold: 128 },
    luminanceModel: 'bt601',
    halftoneConfig,
  });

describe('Physical print halftone configuration', () => {
  it('derives cell pixels from document PPI and screen LPI while preserving legacy spacing', () => {
    expect(resolveHalftoneCellSizePx(baseConfig)).toBe(5);
    expect(resolveHalftoneCellSizePx({ ...baseConfig, documentDpi: undefined, screenLpi: undefined, frequency: 16 })).toBe(16);
    expect(getHalftonePrintGeometry(baseConfig).cellSizePx).toBe(5);
  });

  it('warns when the calculated maximum print point is below 0.5 mm', () => {
    const lineGeometry = getHalftonePrintGeometry(baseConfig, 0.5);
    const fineScreenGeometry = getHalftonePrintGeometry({ ...baseConfig, screenLpi: 100 }, 0.5);
    expect(lineGeometry.maxDotDiameterMm).toBeLessThan(0.5);
    expect(fineScreenGeometry.maxDotDiameterMm).toBeLessThan(0.5);
    expect(getHalftonePrintGeometry(baseConfig).maxDotDiameterMm).toBeGreaterThan(0.5);
  });

  it('renders the four additional print screens and keeps stochastic output seeded', () => {
    const algorithms: DitherAlgorithm[] = [
      'halftone-cross-hatch',
      'halftone-stochastic',
      'halftone-xerox-grain',
      'halftone-rosette',
    ];
    const outputs = algorithms.map((algorithm) => render(algorithm));
    for (const output of outputs) {
      expect(output).toHaveLength(64 * 64 * 4);
      expect(output[3]).toBe(255);
    }
    expect(outputs[0]).not.toEqual(outputs[1]);
    expect(outputs[1]).not.toEqual(outputs[2]);
    expect(outputs[2]).not.toEqual(outputs[3]);
    expect(render('halftone-stochastic')).toEqual(render('halftone-stochastic'));
    expect(render('halftone-stochastic', { ...baseConfig, seed: 8 })).not.toEqual(outputs[1]);
  });

  it('applies dot gain and jitter independently to the dot screen', () => {
    const baseline = render('halftone-dot', baseConfig);
    const gain = render('halftone-dot', { ...baseConfig, dotGain: 100 });
    const jitter = render('halftone-dot', { ...baseConfig, jitter: 40 });
    expect(gain.filter((value, index) => index % 4 === 0 && value === 0).length)
      .toBeGreaterThan(baseline.filter((value, index) => index % 4 === 0 && value === 0).length);
    expect(jitter).not.toEqual(baseline);
  });
});
