import type { ColorPalette } from '../types';

export const BUILTIN_PALETTES: ColorPalette[] = [
  {
    id: 'mono-1bit',
    name: '1-Bit Monochrome (B&W)',
    category: 'monochrome',
    colors: [
      [0, 0, 0],
      [255, 255, 255],
    ],
  },
  {
    id: 'gameboy-classic',
    name: 'Game Boy DMG-01 (4 Shades)',
    category: 'retro',
    colors: [
      [15, 56, 15],     // Deepest olive
      [48, 98, 48],     // Dark green
      [139, 172, 15],   // Mint olive
      [155, 188, 15],   // Lime background
    ],
  },
  {
    id: 'cga-palette-1',
    name: 'CGA Mode 1 (High Intensity)',
    category: 'retro',
    colors: [
      [0, 0, 0],        // Black
      [85, 255, 255],   // Cyan
      [255, 85, 255],   // Magenta
      [255, 255, 255],  // White
    ],
  },
  {
    id: 'amber-crt',
    name: 'Phosphor Amber CRT Terminal',
    category: 'retro',
    colors: [
      [18, 12, 0],      // Screen black
      [102, 60, 0],     // Dark amber
      [212, 128, 0],    // Bright amber
      [255, 180, 50],   // Phosphor glow
    ],
  },
  {
    id: 'cyberpunk-neon',
    name: 'Cyberpunk Neon Duotone',
    category: 'artistic',
    colors: [
      [12, 12, 29],     // Deep navy night
      [255, 0, 110],    // Hot pink neon
      [0, 245, 212],    // Electric cyan
      [255, 255, 255],  // Bright highlight
    ],
  },
  {
    id: 'solarized-dark',
    name: 'Solarized Terminal Palette',
    category: 'artistic',
    colors: [
      [0, 43, 54],      // Base03
      [38, 139, 210],   // Blue
      [133, 153, 0],    // Green
      [181, 137, 0],    // Yellow
      [220, 50, 47],    // Red
      [253, 246, 227],  // Base3
    ],
  },
  {
    id: 'commodore-64',
    name: 'Commodore 64 Highlights (8 Colors)',
    category: 'retro',
    colors: [
      [0, 0, 0],
      [255, 255, 255],
      [136, 0, 0],
      [170, 255, 238],
      [204, 68, 204],
      [0, 204, 85],
      [0, 0, 170],
      [238, 238, 119],
    ],
  },
  {
    id: 'newspaper-print',
    name: 'Vintage Newsprint & Sepia',
    category: 'artistic',
    colors: [
      [34, 30, 28],     // Printing ink
      [112, 100, 85],   // Charcoal halftone
      [194, 181, 155],  // Aged paper
      [242, 236, 221],  // Clean paper
    ],
  },
  {
    id: 'pico-8',
    name: 'PICO-8 Fantasy Console (16 Colors)',
    category: 'retro',
    colors: [
      [0, 0, 0],
      [29, 43, 83],
      [126, 37, 83],
      [0, 135, 81],
      [171, 82, 54],
      [95, 87, 79],
      [194, 195, 199],
      [255, 241, 232],
      [255, 0, 77],
      [255, 163, 0],
      [255, 236, 39],
      [0, 228, 54],
      [41, 173, 255],
      [131, 118, 156],
      [255, 119, 168],
      [255, 204, 170],
    ],
  },
  {
    id: 'dawnbringer-16',
    name: 'DawnBringer 16 (Pixel Art)',
    category: 'retro',
    colors: [
      [20, 12, 28],
      [68, 36, 52],
      [48, 52, 109],
      [78, 74, 78],
      [133, 76, 48],
      [52, 101, 36],
      [208, 70, 72],
      [117, 113, 97],
      [89, 125, 206],
      [210, 125, 44],
      [133, 149, 161],
      [109, 170, 44],
      [210, 170, 153],
      [109, 194, 202],
      [218, 212, 94],
      [222, 238, 214],
    ],
  },
  {
    id: 'arctic-frost',
    name: 'Arctic Frost',
    category: 'artistic',
    colors: [
      [18, 32, 54],
      [47, 83, 112],
      [111, 169, 190],
      [202, 230, 232],
      [248, 250, 245],
    ],
  },
  {
    id: 'desert-dusk',
    name: 'Desert Dusk',
    category: 'artistic',
    colors: [
      [46, 32, 45],
      [111, 57, 64],
      [190, 91, 72],
      [230, 151, 91],
      [247, 211, 142],
    ],
  },
  {
    id: 'ocean-depths',
    name: 'Ocean Depths',
    category: 'artistic',
    colors: [
      [5, 28, 44],
      [8, 76, 97],
      [14, 128, 135],
      [71, 183, 163],
      [190, 230, 190],
    ],
  },
  {
    id: 'candy-pop',
    name: 'Candy Pop',
    category: 'artistic',
    colors: [
      [52, 36, 89],
      [230, 62, 125],
      [255, 132, 124],
      [255, 198, 92],
      [111, 214, 190],
      [245, 241, 222],
    ],
  },
  {
    id: 'forest-bloom',
    name: 'Forest Bloom',
    category: 'artistic',
    colors: [
      [12, 32, 19],
      [30, 79, 52],
      [74, 138, 92],
      [156, 195, 120],
      [233, 240, 194],
    ],
  },
  {
    id: 'lavender-haze',
    name: 'Lavender Haze',
    category: 'artistic',
    colors: [
      [27, 25, 53],
      [75, 65, 110],
      [145, 120, 182],
      [198, 176, 219],
      [245, 233, 255],
    ],
  },
  {
    id: 'ember-arcade',
    name: 'Ember Arcade',
    category: 'retro',
    colors: [
      [18, 18, 26],
      [74, 38, 76],
      [154, 72, 59],
      [228, 120, 61],
      [255, 201, 92],
      [245, 242, 224],
    ],
  },
  {
    id: 'nord-theme',
    name: 'Nord Theme',
    category: 'artistic',
    colors: [
      [46, 52, 64],
      [59, 66, 82],
      [67, 76, 94],
      [76, 86, 106],
      [143, 188, 187],
      [136, 192, 208],
      [129, 161, 193],
      [94, 129, 172],
      [191, 97, 106],
      [208, 135, 112],
      [235, 203, 139],
      [163, 190, 140],
      [180, 142, 173],
    ],
  },
  {
    id: 'dracula-ui',
    name: 'Dracula UI',
    category: 'artistic',
    colors: [
      [40, 42, 54],
      [68, 71, 90],
      [248, 248, 242],
      [189, 147, 249],
      [80, 250, 123],
      [255, 121, 198],
      [255, 184, 108],
      [139, 233, 253],
      [255, 85, 85],
    ],
  },
  {
    id: 'gruvbox-dark',
    name: 'Gruvbox Dark',
    category: 'artistic',
    colors: [
      [29, 32, 33],
      [40, 40, 40],
      [204, 36, 29],
      [152, 151, 26],
      [215, 153, 33],
      [69, 133, 136],
      [177, 98, 134],
      [104, 157, 106],
      [235, 219, 178],
    ],
  },
  {
    id: 'My Color Theme',

  name: 'My Color Theme',
  category: 'artistic',
  colors: [
      [127, 192, 250],
      [240, 250, 115],
      [250, 46, 35],
      [168, 18, 11],
      [96, 112, 128],
      [120, 122, 91],
    ],
  },
];

export function getPaletteById(id?: string): ColorPalette | undefined {
  if (!id) return undefined;
  return BUILTIN_PALETTES.find((p) => p.id === id);
}

export function parseHexColor(input: string): [number, number, number] {
  const match = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(input.trim());
  if (!match) {
    throw new Error(`Color HEX no válido: ${input}`);
  }

  const hex = match[1].length === 3
    ? [...match[1]].map((digit) => `${digit}${digit}`).join('')
    : match[1];
  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
  ];
}

export function parseHexPalette(input: string): [number, number, number][] {
  const entries = input.split(/[\s,;]+/).filter(Boolean);
  if (entries.length < 2) {
    throw new Error('Ingresa al menos dos colores HEX.');
  }

  return entries.map(parseHexColor);
}

export function generateGradientPalette(
  start: [number, number, number],
  end: [number, number, number],
  steps: number,
): [number, number, number][] {
  if (!Number.isInteger(steps) || steps < 2 || steps > 256) {
    throw new Error('El gradiente debe tener entre 2 y 256 colores.');
  }

  return Array.from({ length: steps }, (_, index) => {
    const amount = index / (steps - 1);
    return start.map((channel, channelIndex) =>
      Math.round(channel + (end[channelIndex] - channel) * amount)
    ) as [number, number, number];
  });
}

export function generateMultiStopGradientPalette(
  stops: [number, number, number][],
  steps: number,
): [number, number, number][] {
  if (stops.length < 2) {
    throw new Error('El gradiente debe tener al menos dos colores.');
  }
  if (!Number.isInteger(steps) || steps < 2 || steps > 256) {
    throw new Error('El gradiente debe tener entre 2 y 256 colores.');
  }

  return Array.from({ length: steps }, (_, index) => {
    const position = (index / (steps - 1)) * (stops.length - 1);
    const startIndex = Math.min(Math.floor(position), stops.length - 2);
    const amount = position - startIndex;
    const start = stops[startIndex];
    const end = stops[startIndex + 1];
    return start.map((channel, channelIndex) =>
      Math.round(channel + (end[channelIndex] - channel) * amount)
    ) as [number, number, number];
  });
}

/**
 * Resolves the effective RGB palette colors from either a custom palette or a palette ID.
 * Centralized point of truth for both live preview and full-resolution export.
 */
export function resolveEffectivePalette(config: {
  paletteId?: string;
  customPalette?: [number, number, number][];
}): [number, number, number][] | undefined {
  if (config.customPalette && config.customPalette.length > 0) {
    return config.customPalette;
  }
  if (config.paletteId) {
    const pal = getPaletteById(config.paletteId);
    if (pal && pal.colors.length > 0) {
      return pal.colors;
    }
  }
  return undefined;
}

/**
 * Extracts dominant colors from an ImageData object.
 */
export function extractColorsFromImageData(
  imageData: ImageData,
  colorCount: number = 8
): [number, number, number][] {
  const count = Math.max(2, Math.min(64, Math.round(colorCount)));
  const samples: [number, number, number][] = [];
  const step = Math.max(1, Math.floor(Math.sqrt((imageData.width * imageData.height) / 12000)));
  for (let y = 0; y < imageData.height; y += step) {
    for (let x = 0; x < imageData.width; x += step) {
      const i = (y * imageData.width + x) * 4;
      if (imageData.data[i + 3] >= 128) samples.push([imageData.data[i], imageData.data[i + 1], imageData.data[i + 2]]);
    }
  }
  if (!samples.length) return ([[0, 0, 0], [255, 255, 255,]].slice(0, count)) as [number, number, number][];

  // Median-cut gives stable representative colors and preserves less frequent
  // accent colors better than a simple frequency histogram.
  let boxes: [number, number, number][][] = [samples];
  while (boxes.length < count) {
    const index = boxes
      .map((box, i) => ({ i, score: box.length * Math.max(...[0, 1, 2].map((c) => Math.max(...box.map((p) => p[c])) - Math.min(...box.map((p) => p[c])))) }))
      .sort((a, b) => b.score - a.score)[0]?.i;
    if (index === undefined || boxes[index].length < 2) break;
    const box = boxes[index];
    const ranges = [0, 1, 2].map((c) => Math.max(...box.map((p) => p[c])) - Math.min(...box.map((p) => p[c])));
    const channel = ranges.indexOf(Math.max(...ranges));
    box.sort((a, b) => a[channel] - b[channel]);
    const mid = Math.floor(box.length / 2);
    boxes.splice(index, 1, box.slice(0, mid) as [number, number, number][], box.slice(mid) as [number, number, number][]);
  }
  return boxes.map((box) => {
    const sum = box.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1], acc[2] + p[2]], [0, 0, 0]);
    return [Math.round(sum[0] / box.length), Math.round(sum[1] / box.length), Math.round(sum[2] / box.length)] as [number, number, number];
  });
}

/**
 * Interpolates a palette perceptually using linear or gamma blending.
 */
export function interpolatePalette(
  stops: [number, number, number][],
  steps: number,
  perceptual: boolean = true
): [number, number, number][] {
  if (!perceptual) return generateMultiStopGradientPalette(stops, steps);

  const gamma = 2.2;
  const linearStops = stops.map(
    ([r, g, b]) =>
      [
        Math.pow(r / 255, gamma),
        Math.pow(g / 255, gamma),
        Math.pow(b / 255, gamma),
      ] as [number, number, number]
  );

  const result = generateMultiStopGradientPalette(linearStops, steps);
  return result.map(
    ([r, g, b]) =>
      [
        Math.round(Math.pow(r, 1 / gamma) * 255),
        Math.round(Math.pow(g, 1 / gamma) * 255),
        Math.round(Math.pow(b, 1 / gamma) * 255),
      ] as [number, number, number]
  );
}
