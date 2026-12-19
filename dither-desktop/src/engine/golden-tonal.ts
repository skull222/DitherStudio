<<<<<<< HEAD
import type { AlphaConfig, GoldenTonalConfig } from '../types';
=======
import type { AlphaConfig, ColorMode, GoldenTonalConfig, LuminanceModel } from '../types';
>>>>>>> d1c9028 (Preparar release 0.1.2)

const BACKGROUND: [number, number, number] = [15, 13, 10];
const STOPS: [number, number, number][] = [
  [107, 74, 18],
  [184, 134, 11],
  [212, 175, 55],
  [243, 215, 122],
];
const DISCRETE_THRESHOLDS = [0.15, 0.4, 0.68, 0.88];

export const DEFAULT_GOLDEN_TONAL_CONFIG: GoldenTonalConfig = {
  mode: 'continuous',
  gamma: 1,
  contrast: 1,
  inkDensity: 1,
  shadowDepth: 0.08,
  highlightIntensity: 1,
  metallicResponse: 1,
  transitionWidth: 0.04,
};

function validateConfig(config: GoldenTonalConfig): void {
  const validRange = (value: number, min: number, max: number) =>
    Number.isFinite(value) && value >= min && value <= max;
  if (!validRange(config.gamma, 0.01, 10)) throw new RangeError('Golden Tonal gamma must be in 0.01..=10.');
  if (!validRange(config.contrast, 0, 4)) throw new RangeError('Golden Tonal contrast must be in 0..=4.');
  if (!validRange(config.inkDensity, 0, 4)) throw new RangeError('Golden Tonal ink density must be in 0..=4.');
  if (!validRange(config.shadowDepth, 0, 0.99)) throw new RangeError('Golden Tonal shadow depth must be in 0..=0.99.');
  if (!validRange(config.highlightIntensity, 0, 4)) throw new RangeError('Golden Tonal highlight intensity must be in 0..=4.');
  if (!validRange(config.metallicResponse, 0.01, 10)) throw new RangeError('Golden Tonal metallic response must be in 0.01..=10.');
  if (!validRange(config.transitionWidth, 0, 0.25)) throw new RangeError('Golden Tonal transition width must be in 0..=0.25.');
  if (config.mode !== 'continuous' && config.mode !== 'discrete') {
    throw new RangeError('Golden Tonal mode must be continuous or discrete.');
  }
}

function mix(from: number, to: number, amount: number): number {
  return Math.round(from * (1 - amount) + to * amount);
}

function colorBetween(
  from: [number, number, number],
  to: [number, number, number],
  amount: number
): [number, number, number] {
  return [mix(from[0], to[0], amount), mix(from[1], to[1], amount), mix(from[2], to[2], amount)];
}

function mapContinuous(luminance: number, highlightIntensity: number): [number, number, number] {
  const colors = [BACKGROUND, ...STOPS];
  const stops = [0, 0.25, 0.5, 0.75, 1];
  let index = 3;
  for (let i = 0; i < 3; i++) {
    if (luminance < stops[i + 1]) {
      index = i;
      break;
    }
  }
  const amount = Math.max(0, Math.min(1, (luminance - stops[index]) / (stops[index + 1] - stops[index])));
  const upper = index === 3
    ? STOPS[3].map((channel) => Math.max(0, Math.min(255, Math.round(channel * highlightIntensity))) as number) as [number, number, number]
    : colors[index + 1];
  return colorBetween(colors[index], upper, amount);
}

function mapDiscrete(luminance: number, transitionWidth: number): [number, number, number] {
  const colors = [BACKGROUND, ...STOPS];
  if (transitionWidth > 0) {
    for (let i = 0; i < DISCRETE_THRESHOLDS.length; i++) {
      const threshold = DISCRETE_THRESHOLDS[i];
      const start = threshold - transitionWidth / 2;
      const amount = (luminance - start) / transitionWidth;
      if (amount > 0 && amount < 1) {
        const smooth = amount * amount * (3 - 2 * amount);
        return colorBetween(colors[i], colors[i + 1], smooth);
      }
    }
    const index = DISCRETE_THRESHOLDS.filter((threshold) => luminance >= threshold + transitionWidth / 2).length;
    return colors[index];
  }
  const index = DISCRETE_THRESHOLDS.filter((threshold) => luminance >= threshold).length;
  return colors[index];
}

<<<<<<< HEAD
export function processGoldenTonal(
  rgba: Uint8Array,
  config: GoldenTonalConfig | undefined,
  alphaConfig: AlphaConfig
=======
function mapContinuousPalette(
  luminance: number,
  highlightIntensity: number,
  colors: [number, number, number][],
): [number, number, number] {
  if (colors.length === 1) return colors[0];
  const segments = colors.length - 1;
  const scaled = Math.max(0, Math.min(1, luminance)) * segments;
  const index = Math.min(segments - 1, Math.floor(scaled));
  const amount = Math.max(0, Math.min(1, scaled - index));
  const upper = index === segments - 1
    ? (colors[segments].map((channel) =>
        Math.max(0, Math.min(255, Math.round(channel * highlightIntensity))),
      ) as [number, number, number])
    : colors[index + 1];
  return colorBetween(colors[index], upper, amount);
}

function mapDiscretePalette(
  luminance: number,
  transitionWidth: number,
  colors: [number, number, number][],
): [number, number, number] {
  if (colors.length === 1) return colors[0];
  const count = colors.length;
  const thresholds = Array.from({ length: count - 1 }, (_, i) => (i + 1) / count);
  if (transitionWidth > 0) {
    for (let i = 0; i < thresholds.length; i++) {
      const threshold = thresholds[i];
      const start = threshold - transitionWidth / 2;
      const amount = (luminance - start) / transitionWidth;
      if (amount > 0 && amount < 1) {
        const smooth = amount * amount * (3 - 2 * amount);
        return colorBetween(colors[i], colors[i + 1], smooth);
      }
    }
    const index = thresholds.filter((threshold) => luminance >= threshold + transitionWidth / 2).length;
    return colors[index];
  }
  const index = thresholds.filter((threshold) => luminance >= threshold).length;
  return colors[index];
}

export function processGoldenTonal(
  rgba: Uint8Array,
  config: GoldenTonalConfig | undefined,
  alphaConfig: AlphaConfig,
  colorMode: ColorMode = 'tonal',
  palette?: [number, number, number][],
  luminanceModel: LuminanceModel = 'bt601',
>>>>>>> d1c9028 (Preparar release 0.1.2)
): Uint8Array {
  const resolved = config ?? DEFAULT_GOLDEN_TONAL_CONFIG;
  validateConfig(resolved);
  const output = new Uint8Array(rgba.length);
<<<<<<< HEAD
=======
  const calcLum = (r: number, g: number, b: number) =>
    luminanceModel === 'bt709'
      ? 0.2126 * r + 0.7152 * g + 0.0722 * b
      : 0.299 * r + 0.587 * g + 0.114 * b;

  const isPalette = colorMode === 'indexed' && palette && palette.length > 0;
  const sortedPalette = isPalette
    ? [...palette].sort((a, b) => calcLum(a[0], a[1], a[2]) - calcLum(b[0], b[1], b[2]))
    : undefined;
>>>>>>> d1c9028 (Preparar release 0.1.2)

  for (let i = 0; i < rgba.length; i += 4) {
    const alpha = rgba[i + 3];
    if (alpha === 0) {
      output[i] = rgba[i];
      output[i + 1] = rgba[i + 1];
      output[i + 2] = rgba[i + 2];
      output[i + 3] = alphaConfig.mode === 'opaque' ? 255 : alpha;
      continue;
    }
    if (alphaConfig.mode === 'mask' && alpha < alphaConfig.threshold) {
      output[i + 3] = alpha;
      continue;
    }

<<<<<<< HEAD
    const baseLuminance = (0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]) / 255;
    let color: [number, number, number];
    if (baseLuminance < resolved.shadowDepth) {
      color = BACKGROUND;
=======
    const baseLuminance = calcLum(rgba[i], rgba[i + 1], rgba[i + 2]) / 255;
    let color: [number, number, number];
    if (baseLuminance < resolved.shadowDepth) {
      color = sortedPalette ? sortedPalette[0] : BACKGROUND;
>>>>>>> d1c9028 (Preparar release 0.1.2)
    } else {
      let luminance = (baseLuminance - resolved.shadowDepth) / Math.max(1e-5, 1 - resolved.shadowDepth);
      if (resolved.contrast !== 1) {
        luminance = Math.max(0, Math.min(1, (luminance - 0.5) * resolved.contrast + 0.5));
      }
      if (resolved.gamma !== 1) luminance = Math.pow(luminance, 1 / resolved.gamma);
      let effectiveLuminance = Math.max(0, Math.min(1, luminance * resolved.inkDensity));
      if (resolved.metallicResponse !== 1 && effectiveLuminance > 0.5) {
        const normalizedHighlight = (effectiveLuminance - 0.5) * 2;
        effectiveLuminance = 0.5 + 0.5 * Math.pow(normalizedHighlight, 1 / Math.max(0.1, resolved.metallicResponse));
      }
<<<<<<< HEAD
      color = resolved.mode === 'discrete'
        ? mapDiscrete(effectiveLuminance, resolved.transitionWidth)
        : mapContinuous(effectiveLuminance, resolved.highlightIntensity);
=======
      if (sortedPalette) {
        color = resolved.mode === 'discrete'
          ? mapDiscretePalette(effectiveLuminance, resolved.transitionWidth, sortedPalette)
          : mapContinuousPalette(effectiveLuminance, resolved.highlightIntensity, sortedPalette);
      } else if (colorMode === 'rgb') {
        const scale = baseLuminance > 1e-4 ? effectiveLuminance / baseLuminance : 0;
        color = [
          Math.max(0, Math.min(255, Math.round(rgba[i] * scale))),
          Math.max(0, Math.min(255, Math.round(rgba[i + 1] * scale))),
          Math.max(0, Math.min(255, Math.round(rgba[i + 2] * scale))),
        ];
      } else {
        color = resolved.mode === 'discrete'
          ? mapDiscrete(effectiveLuminance, resolved.transitionWidth)
          : mapContinuous(effectiveLuminance, resolved.highlightIntensity);
      }
>>>>>>> d1c9028 (Preparar release 0.1.2)
    }

    output[i] = color[0];
    output[i + 1] = color[1];
    output[i + 2] = color[2];
    output[i + 3] = alphaConfig.mode === 'opaque' ? 255 : alpha;
  }

  return output;
}
