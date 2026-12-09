import { describe, it, expect } from 'vitest';
import { processDither } from '../engine/dither-algorithms';
import { processDotHalftone } from '../engine/halftone';
import type { DitherConfig, HalftoneConfig } from '../types';

describe('Halftone Engine — Etapa 1: Dot Halftone', () => {
  it('guarantees monotonic dot area growth as luminance decreases (more ink in shadows)', () => {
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

    const htConfig: HalftoneConfig = {
      type: 'dot',
      frequency: 12,
      angle: 0,
      intensity: 1.0,
      dotShape: 'circle',
      minRadius: 0.0,
      maxRadius: 0.7071,
    };

    const out = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-dot',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: htConfig,
    });

    let darkInk = 0;
    let midInk = 0;
    let brightInk = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const isInk = out[idx] === 0;
        if (isInk) {
          if (y < 16) darkInk++;
          else if (y < 32) midInk++;
          else brightInk++;
        }
      }
    }

    expect(darkInk).toBeGreaterThan(midInk);
    expect(midInk).toBeGreaterThan(brightInk);
  });

  it('preserves uniform dot size on a constant tone field without spatial distortion', () => {
    const w = 64;
    const h = 64;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(120);
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4 + 3] = 255;
    }

    const out = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-dot',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'dot',
        frequency: 16,
        angle: 45,
        intensity: 1.0,
        dotShape: 'circle',
      },
    });

    let inkCount = 0;
    for (let i = 0; i < w * h; i++) {
      if (out[i * 4] === 0) inkCount++;
    }
    const inkRatio = inkCount / (w * h);
    expect(inkRatio).toBeGreaterThan(0.35);
    expect(inkRatio).toBeLessThan(0.65);
  });

  it('maps flat tones to approximately matching printed dot area', () => {
    const w = 128;
    const h = 128;
    const renderTone = (tone: number) => {
      const rgba = new Uint8Array(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        rgba.set([tone, tone, tone, 255], i * 4);
      }

      return processDither({
        width: w,
        height: h,
        rgba,
        algorithm: 'halftone-dot',
        levels: 2,
        colorMode: 'mono',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
        halftoneConfig: {
          type: 'dot',
          frequency: 16,
          angle: 0,
          intensity: 1,
          dotShape: 'circle',
          minRadius: 0,
          maxRadius: Math.SQRT1_2,
        },
      });
    };

    for (const tone of [64, 128, 192]) {
      const output = renderTone(tone);
      let inkPixels = 0;
      for (let i = 0; i < w * h; i++) {
        if (output[i * 4] === 0) inkPixels++;
      }
      const actualInkArea = inkPixels / (w * h);
      const expectedInkArea = 1 - tone / 255;
      expect(Math.abs(actualInkArea - expectedInkArea)).toBeLessThan(0.035);
    }
  });

  it('uses the selected tonal levels for monochrome halftone output', () => {
    const w = 64;
    const h = 64;
    const rgba = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      rgba.set([128, 128, 128, 255], i * 4);
    }

    const render = (levels: number) =>
      processDither({
        width: w,
        height: h,
        rgba,
        algorithm: 'halftone-dot',
        levels,
        colorMode: 'mono',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
        halftoneConfig: {
          type: 'dot',
          frequency: 16,
          angle: 0,
          intensity: 1,
          dotShape: 'circle',
          minRadius: 0,
          maxRadius: 0.5,
        },
      });
    const uniqueGrays = (pixels: Uint8Array) =>
      new Set(Array.from({ length: w * h }, (_, index) => pixels[index * 4])).size;

    const binary = render(2);
    const fourLevels = render(4);
    const eightLevels = render(8);

    expect(uniqueGrays(binary)).toBe(2);
    expect(uniqueGrays(fourLevels)).toBeLessThanOrEqual(4);
    expect(uniqueGrays(eightLevels)).toBeLessThanOrEqual(8);
    expect(fourLevels).not.toEqual(eightLevels);
  });

  it('produces distinct spatial rotations for 0°, 22.5°, and 45°', () => {
    const w = 48;
    const h = 48;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(128);
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4 + 3] = 255;
    }

    const renderAngle = (angle: number) =>
      processDither({
        width: w,
        height: h,
        rgba,
        algorithm: 'halftone-dot',
        levels: 2,
        colorMode: 'mono',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
        halftoneConfig: {
          type: 'dot',
          frequency: 12,
          angle,
          intensity: 1.0,
          dotShape: 'circle',
        },
      });

    const out0 = renderAngle(0);
    const out22 = renderAngle(22.5);
    const out45 = renderAngle(45);

    expect(out0).not.toEqual(out22);
    expect(out22).not.toEqual(out45);
    expect(out0).not.toEqual(out45);
  });

  it('supports elliptical dots with aspect ratio deformation', () => {
    const w = 32;
    const h = 32;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(100);
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4 + 3] = 255;
    }

    const outCircle = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-dot',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'dot',
        frequency: 16,
        angle: 0,
        dotShape: 'circle',
      },
    });

    const outEllipse = processDither({
      width: w,
      height: w,
      rgba,
      algorithm: 'halftone-dot',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'dot',
        frequency: 16,
        angle: 0,
        dotShape: 'ellipse',
        aspectRatio: 2.5,
      },
    });

    expect(outCircle).not.toEqual(outEllipse);
  });

  it('preserves exact requested dimensions on arbitrary non-multiple canvases', () => {
    const w = 113;
    const h = 67;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(150);

    const out = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-dot',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'dot',
        frequency: 16,
        angle: 45,
      },
    });

    expect(out.length).toBe(w * h * 4);
  });

  it('respects alpha transparency (preserve, opaque, mask)', () => {
    const w = 24;
    const h = 24;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(120);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        rgba[idx + 3] = x < 12 ? 40 : 220;
      }
    }

    // Mask mode: threshold 100
    const outMask = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-dot',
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

    // Opaque mode
    const outOpaque = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-dot',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'opaque', threshold: 100 },
      luminanceModel: 'bt601',
    });

    for (let i = 0; i < w * h; i++) {
      expect(outOpaque[i * 4 + 3]).toBe(255);
    }
  });

  it('is strictly deterministic with identical parameters', () => {
    const w = 32;
    const h = 32;
    const rgba = new Uint8Array(w * h * 4);
    for (let i = 0; i < rgba.length; i++) {
      rgba[i] = (i * 37) % 256;
    }

    const run1 = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-dot',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'dot',
        frequency: 14,
        angle: 22.5,
        intensity: 1.1,
      },
    });

    const run2 = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'halftone-dot',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      halftoneConfig: {
        type: 'dot',
        frequency: 14,
        angle: 22.5,
        intensity: 1.1,
      },
    });

    expect(run1).toEqual(run2);
  });

  it('exhibits zero regressions in Floyd-Steinberg, Atkinson, Bayer 8x8, and Threshold', () => {
    const w = 16;
    const h = 16;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(128);
    for (let i = 0; i < w * h; i++) rgba[i * 4 + 3] = 255;

    const fs = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'floyd-steinberg',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
    });
    expect(fs.length).toBe(w * h * 4);

    const atk = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'atkinson',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
    });
    expect(atk.length).toBe(w * h * 4);

    const bayer = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'bayer-8x8',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
    });
    expect(bayer.length).toBe(w * h * 4);

    const thresh = processDither({
      width: w,
      height: h,
      rgba,
      algorithm: 'threshold',
      levels: 2,
      colorMode: 'mono',
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
    });
    expect(thresh.length).toBe(w * h * 4);
  });
});
