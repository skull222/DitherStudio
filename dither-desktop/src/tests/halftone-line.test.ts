import { describe, it, expect } from 'vitest';
import { processDither } from '../engine/dither-algorithms';
import { processLineHalftone } from '../engine/halftone';
import type { HalftoneConfig } from '../types';

describe('Halftone Engine — Etapa 2: Line Halftone', () => {
  it('generates strictly horizontal lines for 0° and vertical lines for 90°', () => {
    const w = 32;
    const h = 32;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(128);
    for (let i = 0; i < w * h; i++) rgba[i * 4 + 3] = 255;

    // Angle = 0° (horizontal lines)
    const out0 = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-line',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'line',
        frequency: 8,
        angle: 0,
        intensity: 1.0,
        minRadius: 0.0,
        maxRadius: 0.5,
        phase: 0,
      },
    });

    for (let y = 0; y < h; y++) {
      const firstVal = out0[y * w * 4];
      for (let x = 1; x < w; x++) {
        expect(out0[(y * w + x) * 4]).toBe(firstVal);
      }
    }

    // Angle = 90° (vertical lines)
    const out90 = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-line',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'line',
        frequency: 8,
        angle: 90,
        intensity: 1.0,
        minRadius: 0.0,
        maxRadius: 0.5,
        phase: 0,
      },
    });

    for (let x = 0; x < w; x++) {
      const firstVal = out90[x * 4];
      for (let y = 1; y < h; y++) {
        expect(out90[(y * w + x) * 4]).toBe(firstVal);
      }
    }
  });

  it('supports 22.5° and 45° diagonal line screens', () => {
    const w = 32;
    const h = 32;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(128);
    for (let i = 0; i < w * h; i++) rgba[i * 4 + 3] = 255;

    const render = (angle: number) =>
      processDither({
        width: w,
        height: h,
        rgba,
        algorithm: 'halftone-line',
        levels: 2,
        colorMode: 'mono',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
        halftoneConfig: {
          type: 'line',
          frequency: 10,
          angle,
        },
      });

    const out22 = render(22.5);
    const out45 = render(45);

    expect(out22).not.toEqual(out45);
  });

  it('modulates line thickness monotonically according to local luminance', () => {
    const w = 48;
    const h = 48;
    const rgba = new Uint8Array(w * h * 4);

    // Three horizontal bands: dark (30), mid (128), bright (230)
    for (let y = 0; y < h; y++) {
      const lum = y < 16 ? 30 : y < 32 ? 128 : 230;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        rgba[idx] = lum;
        rgba[idx + 1] = lum;
        rgba[idx + 2] = lum;
        rgba[idx + 3] = 255;
      }
    }

    // Vertical line screen (angle = 90) crossing all bands
    const out = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-line',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'line',
        frequency: 12,
        angle: 90,
        intensity: 1.0,
      },
    });

    let darkInk = 0;
    let midInk = 0;
    let brightInk = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (out[idx] === 0) {
          if (y < 16) darkInk++;
          else if (y < 32) midInk++;
          else brightInk++;
        }
      }
    }

    expect(darkInk).toBeGreaterThan(midInk);
    expect(midInk).toBeGreaterThan(brightInk);
  });

  it('produces 100% ink coverage on pure black and 0% ink coverage on pure white', () => {
    const w = 16;
    const h = 16;
    const black = new Uint8Array(w * h * 4);
    black.fill(0);
    for (let i = 0; i < w * h; i++) black[i * 4 + 3] = 255;

    const white = new Uint8Array(w * h * 4);
    white.fill(255);

    const outBlack = processDither({
      width: w,
      height: h,
      rgba: black,
      algorithm: 'halftone-line',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'line',
        frequency: 8,
        angle: 0,
        minRadius: 0.0,
        maxRadius: 0.5,
      },
    });

    const outWhite = processDither({
      width: w,
      height: h,
      rgba: white,
      algorithm: 'halftone-line',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'line',
        frequency: 8,
        angle: 0,
        minRadius: 0.0,
        maxRadius: 0.5,
      },
    });

    for (let i = 0; i < w * h; i++) {
      expect(outBlack[i * 4]).toBe(0);
      expect(outWhite[i * 4]).toBe(255);
    }
  });

  it('shifts line grid correctly with phase and maintains periodicity at S', () => {
    const w = 32;
    const h = 32;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(128);
    for (let i = 0; i < w * h; i++) rgba[i * 4 + 3] = 255;

    const render = (phase: number) =>
      processDither({
        width: w,
        height: h,
        rgba,
        algorithm: 'halftone-line',
        levels: 2,
        colorMode: 'mono',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
        halftoneConfig: {
          type: 'line',
          frequency: 8,
          angle: 0,
          phase,
        },
      });

    const res0 = render(0);
    const resShifted = render(4);
    const resFull = render(8);

    expect(res0).not.toEqual(resShifted);
    expect(res0).toEqual(resFull);
  });

  it('preserves exact requested dimensions on arbitrary rectangular canvases', () => {
    const w = 127;
    const h = 83;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(100);

    const out = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-line',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'line',
        frequency: 14,
        angle: 45,
      },
    });

    expect(out.length).toBe(w * h * 4);
  });

  it('respects alpha transparency (mask and opaque)', () => {
    const w = 24;
    const h = 24;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(100);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        rgba[(y * w + x) * 4 + 3] = x < 12 ? 30 : 240;
      }
    }

    const outMask = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-line',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'mask', threshold: 100 },
      luminanceModel: 'bt601',
    });

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < 12; x++) {
        const idx = (y * w + x) * 4;
        expect(outMask[idx]).toBe(0);
        expect(outMask[idx + 1]).toBe(0);
        expect(outMask[idx + 2]).toBe(0);
        expect(outMask[idx + 3]).toBe(30);
      }
    }
  });

  it('is strictly deterministic given identical parameters', () => {
    const w = 32;
    const h = 32;
    const rgba = new Uint8Array(w * h * 4);
    for (let i = 0; i < rgba.length; i++) rgba[i] = (i * 43) % 256;

    const run1 = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-line',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'line',
        frequency: 10,
        angle: 22.5,
        phase: 2.5,
      },
    });

    const run2 = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-line',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'line',
        frequency: 10,
        angle: 22.5,
        phase: 2.5,
      },
    });

    expect(run1).toEqual(run2);
  });
});
