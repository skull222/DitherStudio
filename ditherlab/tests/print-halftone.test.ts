import { describe, expect, it } from 'vitest';
import { processDither } from '../../dither-desktop/src/engine/dither-algorithms';
import {
  getHalftonePrintGeometry,
  resolveHalftoneCellSizePx,
} from '../../dither-desktop/src/engine/print-geometry';
import {
  adjustSaturationLinear,
  adjustTemperatureLinear,
  applyLinearColoredCoverage,
  findNearestPaletteColorOklab,
  srgbToLinear,
} from '../../dither-desktop/src/engine/colorimetry';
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

  it('renders xerox-grain with clean highlights, dense shadows, and seed determinism', () => {
    const w = 48;
    const h = 48;
    const rgba = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const val = y < 16 ? 252 : y < 32 ? 128 : 20;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        rgba[idx] = val;
        rgba[idx + 1] = val;
        rgba[idx + 2] = val;
        rgba[idx + 3] = 255;
      }
    }

    const outA = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-xerox-grain',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: { ...baseConfig, type: 'xerox-grain', seed: 11 },
    });
    const outB = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-xerox-grain',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: { ...baseConfig, type: 'xerox-grain', seed: 11 },
    });
    const outC = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-xerox-grain',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: { ...baseConfig, type: 'xerox-grain', seed: 99 },
    });

    expect(outA).toEqual(outB);
    expect(outA).not.toEqual(outC);

    let highlightInk = 0;
    let midInk = 0;
    let shadowInk = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const isInk = outA[(y * w + x) * 4] === 0;
        if (isInk) {
          if (y < 16) highlightInk++;
          else if (y < 32) midInk++;
          else shadowInk++;
        }
      }
    }
    expect(highlightInk).toBe(0);
    expect(midInk).toBeGreaterThan(highlightInk);
    expect(shadowInk).toBeGreaterThan(midInk);
  });

  it('renders halftone-rosette in rgb mode with chromatic CMYK separation instead of grayscale', () => {
    const w = 32;
    const h = 32;
    const rgba = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = 230;
      rgba[i * 4 + 1] = 40;
      rgba[i * 4 + 2] = 60;
      rgba[i * 4 + 3] = 255;
    }

    const out = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-rosette',
      levels: 8,
      colorMode: 'rgb',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: { ...baseConfig, type: 'rosette' },
    });

    let hasChromaticPixel = false;
    for (let i = 0; i < out.length; i += 4) {
      if (out[i] !== out[i + 1] || out[i + 1] !== out[i + 2]) {
        hasChromaticPixel = true;
        break;
      }
    }
    expect(hasChromaticPixel).toBe(true);
  });

  it('provides perceptual OKLab palette matching and linear-light color adjustments', () => {
    const palette: [number, number, number][] = [
      [0, 0, 0],
      [255, 255, 255],
      [220, 40, 40],
      [40, 180, 90],
    ];
    expect(findNearestPaletteColorOklab(200, 50, 45, palette)).toEqual([220, 40, 40]);

    const [cr, cg, cb] = applyLinearColoredCoverage(255, 220, 0, 0.25);
    expect(cr).toBeGreaterThan(cb);
    expect(cg).toBeGreaterThan(cb);

    const baseLuma = 0.2126 * srgbToLinear(120) + 0.7152 * srgbToLinear(140) + 0.0722 * srgbToLinear(160);
    const [tr, tg, tb] = adjustTemperatureLinear(120, 140, 160, 50);
    const tempLuma = 0.2126 * srgbToLinear(tr) + 0.7152 * srgbToLinear(tg) + 0.0722 * srgbToLinear(tb);
    expect(Math.abs(tempLuma - baseLuma)).toBeLessThan(0.02);

    const [sr, sg, sb] = adjustSaturationLinear(120, 140, 160, 40);
    const satLuma = 0.2126 * srgbToLinear(sr) + 0.7152 * srgbToLinear(sg) + 0.0722 * srgbToLinear(sb);
    expect(Math.abs(satLuma - baseLuma)).toBeLessThan(0.02);
  });
});
