import { describe, it, expect } from 'vitest';
import { processDither } from '../engine/dither-algorithms';
import { processClusteredDotHalftone } from '../engine/halftone';
import type { HalftoneConfig } from '../types';

describe('Halftone Engine — Etapa 3: Clustered Dot', () => {
  it('guarantees progressive monotonic cluster growth according to local luminance', () => {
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

    const out = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-clustered',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'clustered-dot',
        frequency: 16,
        angle: 45,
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

  it('produces balanced ~50% ink coverage at 50% luminance (checkerboard symmetry)', () => {
    const w = 64;
    const h = 64;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(128);
    for (let i = 0; i < w * h; i++) rgba[i * 4 + 3] = 255;

    const out = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-clustered',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'clustered-dot',
        frequency: 16,
        angle: 0,
        intensity: 1.0,
      },
    });

    let inkCount = 0;
    for (let i = 0; i < w * h; i++) {
      if (out[i * 4] === 0) inkCount++;
    }
    const ratio = inkCount / (w * h);

    expect(ratio).toBeGreaterThanOrEqual(0.40);
    expect(ratio).toBeLessThanOrEqual(0.60);
  });

  it('produces 100% ink on pure black and 0% ink on pure white', () => {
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
      algorithm: 'halftone-clustered',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'clustered-dot',
        frequency: 8,
        angle: 45,
      },
    });

    const outWhite = processDither({
      width: w,
      height: h,
      rgba: white,
      algorithm: 'halftone-clustered',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'clustered-dot',
        frequency: 8,
        angle: 45,
      },
    });

    for (let i = 0; i < w * h; i++) {
      expect(outBlack[i * 4]).toBe(0);
      expect(outWhite[i * 4]).toBe(255);
    }
  });

  it('produces distinct spatial rotations for 0°, 22.5°, and 45°', () => {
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
        algorithm: 'halftone-clustered',
        levels: 2,
        colorMode: 'mono',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
        halftoneConfig: {
          type: 'clustered-dot',
          frequency: 10,
          angle,
        },
      });

    const out0 = render(0);
    const out22 = render(22.5);
    const out45 = render(45);

    expect(out0).not.toEqual(out22);
    expect(out22).not.toEqual(out45);
    expect(out0).not.toEqual(out45);
  });

  it('preserves exact requested dimensions on arbitrary rectangular canvases', () => {
    const w = 119;
    const h = 77;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(130);

    const out = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-clustered',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'clustered-dot',
        frequency: 16,
        angle: 30,
      },
    });

    expect(out.length).toBe(w * h * 4);
  });

  it('respects alpha transparency (mask and opaque)', () => {
    const w = 24;
    const h = 24;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(110);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        rgba[(y * w + x) * 4 + 3] = x < 12 ? 40 : 250;
      }
    }

    const outMask = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-clustered',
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
        expect(outMask[idx + 3]).toBe(40);
      }
    }
  });

  it('is strictly deterministic given identical parameters', () => {
    const w = 32;
    const h = 32;
    const rgba = new Uint8Array(w * h * 4);
    for (let i = 0; i < rgba.length; i++) rgba[i] = (i * 59) % 256;

    const run1 = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-clustered',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'clustered-dot',
        frequency: 12,
        angle: 45,
        intensity: 1.0,
      },
    });

    const run2 = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-clustered',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'clustered-dot',
        frequency: 12,
        angle: 45,
        intensity: 1.0,
      },
    });

    expect(run1).toEqual(run2);
  });
});
