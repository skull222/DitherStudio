import { describe, it, expect } from 'vitest';
import {
  processDither,
  calculateLuminance,
  applyAdjustments,
} from '../engine/dither-algorithms';
import { BUILTIN_PRESETS } from '../engine/presets';
import {
  BUILTIN_PALETTES,
  generateGradientPalette,
  generateMultiStopGradientPalette,
  getPaletteById,
  parseHexPalette,
  extractColorsFromImageData,
} from '../engine/palettes';
import type { DitherConfig } from '../types';

describe('DitherStudio Image Engine Test Suite', () => {
  // Create a 16x16 gradient test image
  const w = 16;
  const h = 16;
  const testRgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const val = Math.round((x / (w - 1)) * 255);
      testRgba[idx] = val;
      testRgba[idx + 1] = val;
      testRgba[idx + 2] = val;
      testRgba[idx + 3] = 255;
    }
  }

  describe('Custom palettes', () => {
    it('extracts a bounded palette from image pixels', () => {
      const pixels = new Uint8ClampedArray([
        255, 0, 0, 255, 255, 0, 0, 255,
        0, 0, 255, 255, 0, 0, 255, 255,
      ]);
      const result = extractColorsFromImageData({ data: pixels, width: 2, height: 2 } as ImageData, 2);
      expect(result).toHaveLength(2);
      expect(result.every((color) => color.length === 3)).toBe(true);
    });

    it('parses comma- and line-separated HEX colors', () => {
      expect(parseHexPalette('#000, #12aBcF\nffffff')).toEqual([
        [0, 0, 0],
        [18, 171, 207],
        [255, 255, 255],
      ]);
    });

    it('rejects invalid HEX colors', () => {
      expect(() => parseHexPalette('#000, red')).toThrow('Color HEX no válido: red');
    });

    it('creates an evenly interpolated RGB gradient with both endpoints', () => {
      expect(generateGradientPalette([0, 10, 20], [100, 110, 120], 3)).toEqual([
        [0, 10, 20],
        [50, 60, 70],
        [100, 110, 120],
      ]);
    });

    it('interpolates evenly through every RGB color stop', () => {
      expect(generateMultiStopGradientPalette([[0, 0, 0], [255, 0, 0], [255, 255, 255]], 5)).toEqual([
        [0, 0, 0],
        [128, 0, 0],
        [255, 0, 0],
        [255, 128, 128],
        [255, 255, 255],
      ]);
    });

    it('requires at least two stops for a multi-stop gradient', () => {
      expect(() => generateMultiStopGradientPalette([[0, 0, 0]], 4))
        .toThrow('El gradiente debe tener al menos dos colores.');
    });
  });

  describe('Luminance Calculations', () => {
    it('calculates ITU-R BT.601 correctly', () => {
      const lum = calculateLuminance(255, 0, 0, 'bt601');
      expect(lum).toBeCloseTo(0.299 * 255, 1);
    });

    it('calculates ITU-R BT.709 correctly', () => {
      const lum = calculateLuminance(255, 0, 0, 'bt709');
      expect(lum).toBeCloseTo(0.2126 * 255, 1);
    });
  });

  describe('Preprocessing Adjustments', () => {
    it('falls back to neutral input DPI when saved DPI is invalid', () => {
      const out = processDither({
        width: w,
        height: h,
        rgba: testRgba,
        algorithm: 'floyd-steinberg',
        levels: 2,
        colorMode: 'mono',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
        adjustments: { ...BUILTIN_PRESETS[0].config.adjustments, inputDpi: 0 },
      });

      expect(out).toHaveLength(testRgba.length);
    });

    it('leaves image unchanged when adjustments are neutral', () => {
      const adjusted = applyAdjustments(testRgba, {
        brightness: 0,
        contrast: 0,
        gamma: 1.0,
        invert: false,
      });
      expect(adjusted[0]).toBe(testRgba[0]);
      expect(adjusted[adjusted.length - 2]).toBe(testRgba[testRgba.length - 2]);
    });

    it('inverts pixels when invert flag is true', () => {
      const adjusted = applyAdjustments(testRgba, {
        brightness: 0,
        contrast: 0,
        gamma: 1.0,
        invert: true,
      });
      expect(adjusted[0]).toBe(255 - testRgba[0]);
    });

    it('increases pixel values when brightness is positive', () => {
      const adjusted = applyAdjustments(testRgba, {
        brightness: 50,
        contrast: 0,
        gamma: 1.0,
        invert: false,
      });
      expect(adjusted[0]).toBeGreaterThan(testRgba[0]);
    });
  });

  describe('Dither Algorithms', () => {

    it('applies exposure, shadows, highlights, saturation, temperature, and posterize', () => {
      const rgbPixel = new Uint8Array([180, 100, 60, 255]);

      const exposed = applyAdjustments(rgbPixel, {
        brightness: 0,
        contrast: 0,
        gamma: 1.0,
        invert: false,
        exposure: 1.0,
      });
      expect(exposed[0]).toBe(255);
      expect(exposed[1]).toBe(200);
      expect(exposed[3]).toBe(255);

      const desaturated = applyAdjustments(rgbPixel, {
        brightness: 0,
        contrast: 0,
        gamma: 1.0,
        invert: false,
        saturation: -100,
      });
      expect(desaturated[0]).toBe(desaturated[1]);
      expect(desaturated[1]).toBe(desaturated[2]);

      const warmed = applyAdjustments(rgbPixel, {
        brightness: 0,
        contrast: 0,
        gamma: 1.0,
        invert: false,
        temperature: 50,
      });
      expect(warmed[0]).toBeGreaterThan(rgbPixel[0]);
      expect(warmed[2]).toBeLessThan(rgbPixel[2]);

      const posterized = applyAdjustments(new Uint8Array([30, 120, 220, 255]), {
        brightness: 0,
        contrast: 0,
        gamma: 1.0,
        invert: false,
        posterize: 2,
      });
      expect(posterized[0]).toBe(0);
      expect(posterized[1]).toBe(0);
      expect(posterized[2]).toBe(255);
    });
  });

  describe('Dither Algorithms', () => {
    it('renders bitmap bars and responds to angle and cross-screen settings', () => {
      const rgba = new Uint8Array(8 * 8 * 4);
      for (let i = 0; i < rgba.length; i += 4) {
        rgba[i] = 96;
        rgba[i + 1] = 96;
        rgba[i + 2] = 96;
        rgba[i + 3] = 255;
      }
      const options = {
        width: 8,
        height: 8,
        rgba,
        algorithm: 'bitmap-bars' as const,
        levels: 2,
        colorMode: 'mono' as const,
        alphaConfig: { mode: 'preserve' as const, threshold: 128 },
        luminanceModel: 'bt601' as const,
        bitmapBarsConfig: {
          spacing: 4,
          thickness: 0,
          angle: 0,
          contrast: 1,
          threshold: 128,
          style: 'parallel' as const,
          invert: false,
        },
      };

      const horizontal = processDither(options);
      const crossed = processDither({
        ...options,
        bitmapBarsConfig: { ...options.bitmapBarsConfig, style: 'cross' },
      });

      expect(horizontal).not.toEqual(crossed);
      expect(new Set(horizontal.filter((_, index) => index % 4 === 0)).size).toBeGreaterThan(1);
    });

    it('executes Floyd–Steinberg error diffusion deterministically', () => {
      const out1 = processDither({
        width: w,
        height: h,
        rgba: testRgba,
        algorithm: 'floyd-steinberg',
        levels: 2,
        colorMode: 'mono',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
      });

      const out2 = processDither({
        width: w,
        height: h,
        rgba: testRgba,
        algorithm: 'floyd-steinberg',
        levels: 2,
        colorMode: 'mono',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
      });

      expect(out1.length).toBe(w * h * 4);
      expect(out1).toEqual(out2);

      // In 1-bit monochrome, values should be 0 or 255
      for (let i = 0; i < out1.length; i += 4) {
        expect([0, 255]).toContain(out1[i]);
      }
    });

    it('executes Atkinson error diffusion with preservation of alpha', () => {
      const out = processDither({
        width: w,
        height: h,
        rgba: testRgba,
        algorithm: 'atkinson',
        levels: 2,
        colorMode: 'mono',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
      });

      expect(out.length).toBe(w * h * 4);
      expect(out[3]).toBe(255);
    });

    it('executes the extended diffusion kernel family deterministically', () => {
      const algorithms = ['burkes', 'stucki', 'sierra', 'sierra-lite', 'jarvis-judice-ninke', 'sierra-2', 'stevenson-arce'] as const;
      for (const algorithm of algorithms) {
        const options = {
          width: w,
          height: h,
          rgba: testRgba,
          algorithm,
          levels: 4,
          colorMode: 'tonal' as const,
          alphaConfig: { mode: 'preserve' as const, threshold: 128 },
          luminanceModel: 'bt601' as const,
        };
        const first = processDither(options);
        const second = processDither(options);
        expect(first).toEqual(second);
        expect(first.length).toBe(w * h * 4);
      }
    });

    it('supports serpentine scans and bounded diffusion strength', () => {
      const base = {
        width: w, height: h, rgba: testRgba, algorithm: 'jarvis-judice-ninke' as const,
        levels: 2, colorMode: 'mono' as const,
        alphaConfig: { mode: 'preserve' as const, threshold: 128 }, luminanceModel: 'bt601' as const,
      };
      const a = processDither({ ...base, serpentine: true, diffusionStrength: 0.35 });
      const b = processDither({ ...base, serpentine: true, diffusionStrength: 0.35 });
      expect(a).toEqual(b);
      expect(a.length).toBe(testRgba.length);
    });

    it('renders the creative modes without changing buffer dimensions', () => {
      const algorithms = ['ascii', 'crt-scanline', 'fm-contour', 'print-ink'] as const;
      for (const algorithm of algorithms) {
        const out = processDither({
          width: w,
          height: h,
          rgba: testRgba,
          algorithm,
          levels: 2,
          colorMode: 'mono',
          patternScale: 2,
          alphaConfig: { mode: 'preserve', threshold: 128 },
          luminanceModel: 'bt601',
        });
        expect(out.length).toBe(testRgba.length);
        expect(out[3]).toBe(255);
      }
    });

    it('executes Bayer ordered dithering across matrix sizes (2x2, 4x4, 8x8, 16x16)', () => {
      const algos = ['bayer-2x2', 'bayer-4x4', 'bayer-8x8', 'bayer-16x16'] as const;
      for (const algo of algos) {
        const out = processDither({
          width: w,
          height: h,
          rgba: testRgba,
          algorithm: algo,
          levels: 2,
          colorMode: 'mono',
          alphaConfig: { mode: 'preserve', threshold: 128 },
          luminanceModel: 'bt601',
        });
        expect(out.length).toBe(w * h * 4);
      }
    });

    it('supports multi-level tonal quantization', () => {
      const out = processDither({
        width: w,
        height: h,
        rgba: testRgba,
        algorithm: 'floyd-steinberg',
        levels: 4, // 0, 85, 170, 255
        colorMode: 'tonal',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
      });

      expect(out.length).toBe(w * h * 4);
      const uniqueVals = new Set<number>();
      for (let i = 0; i < out.length; i += 4) {
        uniqueVals.add(out[i]);
      }
      expect(uniqueVals.size).toBeLessThanOrEqual(4);
    });

    it('preserves RGB color through diffusion and ordered dithering', () => {
      const colorPixel = new Uint8Array([200, 60, 30, 255]);
      const render = (algorithm: 'floyd-steinberg' | 'bayer-4x4') => processDither({
        width: 1,
        height: 1,
        rgba: colorPixel,
        algorithm,
        levels: 4,
        colorMode: 'rgb',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
      });

      expect([...render('floyd-steinberg')]).toEqual([170, 85, 0, 255]);
      expect(render('bayer-4x4')[0]).not.toBe(render('bayer-4x4')[1]);
    });

    it('preserves source hue in RGB halftone output', () => {
      const out = processDither({
        width: 1,
        height: 1,
        rgba: new Uint8Array([200, 60, 30, 255]),
        algorithm: 'halftone-dot',
        levels: 2,
        colorMode: 'rgb',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
        halftoneConfig: {
          type: 'dot',
          frequency: 1,
          angle: 0,
          intensity: 1,
          dotShape: 'circle',
        },
      });

      expect(out[0]).not.toBe(out[1]);
      expect(out[1]).not.toBe(out[2]);
    });

    it('quantizes to fixed color palette (Game Boy DMG-01)', () => {
      const gbPal = getPaletteById('gameboy-classic');
      expect(gbPal).toBeDefined();

      const out = processDither({
        width: w,
        height: h,
        rgba: testRgba,
        algorithm: 'bayer-4x4',
        levels: 4,
        colorMode: 'indexed',
        palette: gbPal!.colors,
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
      });

      // Every pixel color must belong to the Game Boy palette
      for (let i = 0; i < out.length; i += 4) {
        const r = out[i];
        const g = out[i + 1];
        const b = out[i + 2];
        const inPalette = gbPal!.colors.some(
          ([pr, pg, pb]) => pr === r && pg === g && pb === b
        );
        expect(inPalette).toBe(true);
      }
    });

    it('uses the fixed palette rather than generic levels for Retro indexed rendering', () => {
      const palette = getPaletteById('gameboy-classic')!.colors;
      const render = (levels: number) => processDither({
        width: w,
        height: h,
        rgba: testRgba,
        algorithm: 'bayer-4x4',
        levels,
        colorMode: 'indexed',
        palette,
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
      });

      expect(render(2)).toEqual(render(8));
    });

    it('uses generic levels for grayscale multilevel Bayer rendering', () => {
      const render = (levels: number) => processDither({
        width: w,
        height: h,
        rgba: testRgba,
        algorithm: 'bayer-4x4',
        levels,
        colorMode: 'tonal',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
      });

      expect(render(2)).not.toEqual(render(8));
    });

    it('applies alpha masking below threshold', () => {
      const alphaRgba = new Uint8Array(testRgba);
      alphaRgba[3] = 50; // below threshold 128

      const out = processDither({
        width: w,
        height: h,
        rgba: alphaRgba,
        algorithm: 'threshold',
        levels: 2,
        colorMode: 'mono',
        alphaConfig: { mode: 'mask', threshold: 128 },
        luminanceModel: 'bt601',
      });

      // Masked pixel should be zeroed
      expect(out[0]).toBe(0);
      expect(out[1]).toBe(0);
      expect(out[2]).toBe(0);
      expect(out[3]).toBe(50);
    });
  });

  describe('Presets Suite', () => {
    it('contains all curated presets with valid configuration', () => {
      expect(BUILTIN_PRESETS.length).toBe(11);
      for (const preset of BUILTIN_PRESETS) {
        expect(preset.name).toBeTruthy();
        expect(preset.config.algorithm).toBeTruthy();
        expect(preset.config.levels).toBeGreaterThanOrEqual(2);

        // Verify preset can be processed without throw
        const out = processDither({
          width: w,
          height: h,
          rgba: testRgba,
          algorithm: preset.config.algorithm,
          levels: preset.config.levels,
          colorMode: preset.config.colorMode,
          palette: preset.config.paletteId ? getPaletteById(preset.config.paletteId)?.colors : undefined,
          alphaConfig: preset.config.alphaConfig,
          luminanceModel: preset.config.luminanceModel,
          adjustments: preset.config.adjustments,
          patternScale: preset.config.patternScale,
          halftoneConfig: preset.config.halftoneConfig,
        });
        expect(out.length).toBe(w * h * 4);
      }
    });
  });

  describe('Color Palettes Suite', () => {
    it('contains valid palettes with RGB values within 0-255 range', () => {
      expect(BUILTIN_PALETTES.length).toBeGreaterThanOrEqual(6);
      for (const pal of BUILTIN_PALETTES) {
        expect(pal.colors.length).toBeGreaterThan(0);
        for (const [r, g, b] of pal.colors) {
          expect(r).toBeGreaterThanOrEqual(0);
          expect(r).toBeLessThanOrEqual(255);
          expect(g).toBeGreaterThanOrEqual(0);
          expect(g).toBeLessThanOrEqual(255);
          expect(b).toBeGreaterThanOrEqual(0);
          expect(b).toBeLessThanOrEqual(255);
        }
      }
    });
  });

  describe('Predefined palettes & hand-made gradients across all effects', () => {
    const createColorGradient = (width: number, height: number): Uint8Array => {
      const rgba = new Uint8Array(width * height * 4);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          rgba[i] = Math.round((x / (width - 1)) * 255);
          rgba[i + 1] = Math.round((y / (height - 1)) * 255);
          rgba[i + 2] = Math.round(((width - 1 - x) / (width - 1)) * 255);
          rgba[i + 3] = 255;
        }
      }
      return rgba;
    };

    const effects: DitherConfig['algorithm'][] = [
      'floyd-steinberg',
      'bayer-4x4',
      'threshold',
      'ascii',
      'crt-scanline',
      'fm-contour',
      'print-ink',
      'golden-tonal',
      'halftone-dot',
      'halftone-line',
      'halftone-clustered',
      'halftone-cross-hatch',
      'halftone-stochastic',
      'halftone-xerox-grain',
      'halftone-rosette',
    ];

    it('applies predefined palettes and custom gradients across every effect', () => {
      const presetPalette = getPaletteById('cyberpunk-neon')!.colors;
      const customGradient = generateMultiStopGradientPalette(
        [
          [12, 18, 48],
          [220, 40, 120],
          [250, 220, 110],
        ],
        6,
      );
      const rgba = createColorGradient(60, 56);

      for (const algorithm of effects) {
        const outPreset = processDither({
          width: 60,
          height: 56,
          rgba,
          algorithm,
          levels: 8,
          colorMode: 'indexed',
          palette: presetPalette,
          alphaConfig: { mode: 'preserve', threshold: 128 },
          luminanceModel: 'bt601',
          asciiConfig: {
            style: 'classic',
            cellSize: 1,
            edges: false,
            weight: 1,
            invert: false,
            inkColor: '#000000',
            backgroundColor: '#ffffff',
            customText: ' .:-=+*#%@',
          },
        });
        const presetColors = new Set<string>();
        for (let i = 0; i < outPreset.length; i += 4) {
          presetColors.add(`${outPreset[i]},${outPreset[i + 1]},${outPreset[i + 2]}`);
        }
        expect(presetColors.size).toBeGreaterThanOrEqual(3);

        const outGradient = processDither({
          width: 60,
          height: 56,
          rgba,
          algorithm,
          levels: 8,
          colorMode: 'indexed',
          palette: customGradient,
          alphaConfig: { mode: 'preserve', threshold: 128 },
          luminanceModel: 'bt601',
          asciiConfig: {
            style: 'classic',
            cellSize: 1,
            edges: false,
            weight: 1,
            invert: false,
            inkColor: '#000000',
            backgroundColor: '#ffffff',
            customText: ' .:-=+*#%@',
          },
        });
        const gradientColors = new Set<string>();
        for (let i = 0; i < outGradient.length; i += 4) {
          gradientColors.add(`${outGradient[i]},${outGradient[i + 1]},${outGradient[i + 2]}`);
        }
        expect(gradientColors.size).toBeGreaterThanOrEqual(3);
      }
    });
  });
});
