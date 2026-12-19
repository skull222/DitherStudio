import { describe, expect, it } from 'vitest';
import { processDither } from '../../dither-desktop/src/engine/dither-algorithms';
import { DEFAULT_ASCII_CONFIG } from '../../dither-desktop/src/engine/ascii-config';
<<<<<<< HEAD
=======
import { generateMultiStopGradientPalette, getPaletteById } from '../../dither-desktop/src/engine/palettes';
>>>>>>> d1c9028 (Preparar release 0.1.2)

const makeImage = (width: number, height: number): Uint8Array => {
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      const value = Math.round((x / (width - 1)) * 255);
      rgba[index] = value;
      rgba[index + 1] = value;
      rgba[index + 2] = value;
      rgba[index + 3] = 255;
    }
  }
  return rgba;
};

const render = (asciiConfig: Partial<typeof DEFAULT_ASCII_CONFIG>, levels = 8): Uint8Array =>
  processDither({
    width: 40,
    height: 56,
    rgba: makeImage(40, 56),
    algorithm: 'ascii',
    levels,
    colorMode: 'mono',
    alphaConfig: { mode: 'preserve', threshold: 128 },
    luminanceModel: 'bt601',
    asciiConfig: { ...DEFAULT_ASCII_CONFIG, ...asciiConfig },
  });

describe('ASCII rendering configuration', () => {
  it('uses the configured ink and background colors', () => {
    const result = render({
      cellSize: 1,
      inkColor: '#123456',
      backgroundColor: '#fedcba',
    });
    const colors = new Set<string>();
    for (let i = 0; i < result.length; i += 4) {
      colors.add(`${result[i]},${result[i + 1]},${result[i + 2]}`);
    }
    expect(colors).toContain('18,52,86');
    expect(colors).toContain('254,220,186');
  });

  it('changes glyph rasterization for style, custom text, and cell size', () => {
    const classic = render({ style: 'classic', cellSize: 1 });
    const edge = render({ style: 'edge', cellSize: 1 });
    const blocks = render({ style: 'blocks', cellSize: 1 });
    const digits = render({ style: 'digits', cellSize: 1 });
    const symbols = render({ style: 'symbols', cellSize: 1 });
    const custom = render({ style: 'custom', customText: ' ', cellSize: 1 });
    const largeCells = render({ style: 'classic', cellSize: 2 });
    const fewLevels = render({ style: 'classic', cellSize: 1 }, 2);
    const moreLevels = render({ style: 'classic', cellSize: 1 }, 16);
    expect(edge).not.toEqual(classic);
    expect(blocks).not.toEqual(classic);
    expect(digits).not.toEqual(classic);
    expect(symbols).not.toEqual(classic);
    expect(custom).not.toEqual(classic);
    expect(largeCells).not.toEqual(classic);
    expect(moreLevels).not.toEqual(fewLevels);
  });

  it('preserves transparency and applies ASCII luminance inversion', () => {
    const rgba = makeImage(40, 56);
    rgba[3] = 72;
    const options = {
      width: 40,
      height: 56,
      rgba,
      algorithm: 'ascii' as const,
      levels: 8,
      colorMode: 'mono' as const,
      alphaConfig: { mode: 'preserve' as const, threshold: 128 },
      luminanceModel: 'bt601' as const,
      asciiConfig: { ...DEFAULT_ASCII_CONFIG, cellSize: 1 },
    };
    const normal = processDither(options);
    const inverted = processDither({
      ...options,
      asciiConfig: { ...options.asciiConfig, invert: true },
    });
    expect(normal[3]).toBe(72);
    expect(inverted).not.toEqual(normal);
  });
<<<<<<< HEAD
=======

  it('supports predefined palettes, hand-made gradients, RGB mode, and cell dithering', () => {
    const palette = getPaletteById('cyberpunk-neon')!.colors;
    const gradient = generateMultiStopGradientPalette(
      [
        [10, 20, 40],
        [230, 50, 120],
        [250, 230, 140],
      ],
      6,
    );

    const indexedPalette = processDither({
      width: 60,
      height: 56,
      rgba: makeImage(60, 56),
      algorithm: 'ascii',
      levels: 8,
      colorMode: 'indexed',
      palette,
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      asciiConfig: { ...DEFAULT_ASCII_CONFIG, cellSize: 1 },
    });

    const paletteSet = new Set(palette.map((c) => c.join(',')));
    const usedPaletteColors = new Set<string>();
    for (let i = 0; i < indexedPalette.length; i += 4) {
      const key = `${indexedPalette[i]},${indexedPalette[i + 1]},${indexedPalette[i + 2]}`;
      expect(paletteSet.has(key)).toBe(true);
      usedPaletteColors.add(key);
    }
    expect(usedPaletteColors.size).toBeGreaterThanOrEqual(3);

    const indexedGradient = processDither({
      width: 60,
      height: 56,
      rgba: makeImage(60, 56),
      algorithm: 'ascii',
      levels: 8,
      colorMode: 'indexed',
      palette: gradient,
      alphaConfig: { mode: 'preserve', threshold: 128 },
      luminanceModel: 'bt601',
      asciiConfig: { ...DEFAULT_ASCII_CONFIG, cellSize: 1 },
    });
    const gradientSet = new Set(gradient.map((c) => c.join(',')));
    const usedGradientColors = new Set<string>();
    for (let i = 0; i < indexedGradient.length; i += 4) {
      const key = `${indexedGradient[i]},${indexedGradient[i + 1]},${indexedGradient[i + 2]}`;
      expect(gradientSet.has(key)).toBe(true);
      usedGradientColors.add(key);
    }
    expect(usedGradientColors.size).toBeGreaterThanOrEqual(3);

    const ditherOff = render({ cellSize: 1, dither: false }, 2);
    const ditherOn = render({ cellSize: 1, dither: true }, 2);
    expect(ditherOn).not.toEqual(ditherOff);
  });
>>>>>>> d1c9028 (Preparar release 0.1.2)
});
