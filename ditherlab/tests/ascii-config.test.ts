import { describe, expect, it } from 'vitest';
import { processDither } from '../../dither-desktop/src/engine/dither-algorithms';
import { DEFAULT_ASCII_CONFIG } from '../../dither-desktop/src/engine/ascii-config';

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
});
