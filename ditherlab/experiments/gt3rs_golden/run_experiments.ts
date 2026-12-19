import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { PNG } from 'pngjs';

const outputDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(outputDir, '..', '..');
const sourcePath = path.resolve(projectDir, 'assets/reference/porshe.jpg');
const sourceCopyPath = path.join(outputDir, 'porshe_original.jpg');
const inputPath = path.join(outputDir, 'porshe_original_rgba.raw');
const renderer = path.resolve(
  projectDir,
  `rust-engine/target/release/examples/golden_tonal_pipeline_render${process.platform === 'win32' ? '.exe' : ''}`
);
const width = 640;
const height = 1137;
const pixels = width * height;

interface GoldenConfig {
  mode: 'continuous' | 'discrete';
  gamma: number;
  contrast: number;
  ink_density: number;
  shadow_depth: number;
  highlight_intensity: number;
  metallic_response: number;
  transition_width: number;
}

interface Experiment {
  name: string;
  group: string;
  level: number;
  config: GoldenConfig;
}

const defaults: GoldenConfig = {
  mode: 'continuous',
  gamma: 1,
  contrast: 1,
  ink_density: 1,
  shadow_depth: 0.08,
  highlight_intensity: 1,
  metallic_response: 1,
  transition_width: 0.04,
};

const experiments: Experiment[] = [];
const add = (name: string, group: string, level: number, config: GoldenConfig) =>
  experiments.push({ name, group, level, config });

add('continuous-baseline', 'baseline', 2, { ...defaults });
add('discrete-baseline', 'baseline', 2, { ...defaults, mode: 'discrete' });

for (const mode of ['continuous', 'discrete'] as const) {
  for (const level of [2, 4, 8, 16, 32, 64]) {
    add(`quantization-${mode}-${level}-levels`, 'quantization', level, {
      ...defaults,
      mode,
    });
  }
}

for (const mode of ['continuous', 'discrete'] as const) {
  for (const value of [0.8, 1, 1.2]) {
    add(`gamma-${mode}-${value.toFixed(2).replace('.', '-')}`, 'gamma', 2, {
      ...defaults,
      mode,
      gamma: value,
    });
  }
  for (const value of [0.8, 1, 1.2]) {
    add(`contrast-${mode}-${value.toFixed(2).replace('.', '-')}`, 'contrast', 2, {
      ...defaults,
      mode,
      contrast: value,
    });
  }
  for (const value of [0.7, 0.85, 1]) {
    add(`ink-density-${mode}-${value.toFixed(2).replace('.', '-')}`, 'ink-density', 2, {
      ...defaults,
      mode,
      ink_density: value,
    });
  }
  for (const value of [0.05, 0.08, 0.12, 0.18]) {
    add(`shadow-depth-${mode}-${value.toFixed(2).replace('.', '-')}`, 'shadow-depth', 2, {
      ...defaults,
      mode,
      shadow_depth: value,
    });
  }
  for (const value of [0.8, 1, 1.2]) {
    add(`highlight-intensity-${mode}-${value.toFixed(2).replace('.', '-')}`, 'highlight-intensity', 2, {
      ...defaults,
      mode,
      highlight_intensity: value,
    });
  }
  for (const value of [0.7, 1, 1.3]) {
    add(`metallic-response-${mode}-${value.toFixed(2).replace('.', '-')}`, 'metallic-response', 2, {
      ...defaults,
      mode,
      metallic_response: value,
    });
  }
}

for (const value of [0, 0.02, 0.04, 0.08]) {
  add(`transition-width-discrete-${value.toFixed(2).replace('.', '-')}`, 'transition-width', 2, {
    ...defaults,
    mode: 'discrete',
    transition_width: value,
  });
}

const source = fs.readFileSync(sourcePath);
const sourceHash = createHash('sha256').update(source).digest('hex').toUpperCase();
const copiedSource = fs.readFileSync(sourceCopyPath);
const copiedSourceHash = createHash('sha256').update(copiedSource).digest('hex').toUpperCase();
const verifiedSourceHash = '81DC25D8B2849C066373524A7791EF2D077BB9D6AF12DD0FE0CCD16329025969';
if (sourceHash !== verifiedSourceHash) {
  throw new Error(`The source image changed after verification: ${sourceHash}`);
}
if (!fs.existsSync(renderer)) throw new Error(`Rust pipeline renderer not found: ${renderer}`);
if (copiedSourceHash !== sourceHash || !copiedSource.equals(source)) {
  throw new Error('The saved original image copy does not match the verified source.');
}

const rawInput = fs.readFileSync(inputPath);
if (rawInput.readUInt32LE(0) !== width || rawInput.readUInt32LE(4) !== height) {
  throw new Error('Decoded image dimensions do not match the verified 640x1137 source.');
}
const inputRgba = rawInput.subarray(8);
if (inputRgba.length !== pixels * 4) throw new Error('Decoded input pixel buffer has an invalid length.');

function pngFromRgba(data: Uint8Array, imageWidth: number, imageHeight: number): PNG {
  const png = new PNG({ width: imageWidth, height: imageHeight });
  png.data = Buffer.from(data);
  return png;
}

function savePng(name: string, data: Uint8Array, imageWidth = width, imageHeight = height): void {
  fs.writeFileSync(path.join(outputDir, name), PNG.sync.write(pngFromRgba(data, imageWidth, imageHeight)));
}

function measure(data: Uint8Array): Record<string, number> {
  const samplePixels = data.length / 4;
  const colors = new Map<string, number>();
  const lumaHistogram = new Uint32Array(256);
  let lumaSum = 0;
  let lumaSquaredSum = 0;
  let backgroundPixels = 0;
  let fullWhitePixels = 0;
  let channelClippedPixels = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    colors.set(`${r},${g},${b}`, (colors.get(`${r},${g},${b}`) ?? 0) + 1);
    const luma = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    lumaHistogram[luma]++;
    lumaSum += luma;
    lumaSquaredSum += luma * luma;
    if (r === 15 && g === 13 && b === 10) backgroundPixels++;
    if (r === 255 && g === 255 && b === 255) fullWhitePixels++;
    if (r === 255 || g === 255 || b === 255) channelClippedPixels++;
  }
  const percentile = (fraction: number) => {
    const target = Math.ceil(samplePixels * fraction);
    let count = 0;
    for (let i = 0; i < lumaHistogram.length; i++) {
      count += lumaHistogram[i];
      if (count >= target) return i;
    }
    return 255;
  };
  const mean = lumaSum / samplePixels;
  return {
    uniqueRgbColors: colors.size,
    meanLuminance8Bit: Number(mean.toFixed(3)),
    luminanceStdDev8Bit: Number(Math.sqrt(lumaSquaredSum / samplePixels - mean * mean).toFixed(3)),
    luminanceP05: percentile(0.05),
    luminanceP50: percentile(0.5),
    luminanceP95: percentile(0.95),
    exactDeepBlackPixels: backgroundPixels,
    exactWhitePixels: fullWhitePixels,
    pixelsWithAnyClippedChannel: channelClippedPixels,
  };
}

function crop(sourceRgba: Uint8Array, x: number, y: number, cropWidth: number, cropHeight: number): Uint8Array {
  const out = new Uint8Array(cropWidth * cropHeight * 4);
  for (let row = 0; row < cropHeight; row++) {
    const from = ((y + row) * width + x) * 4;
    out.set(sourceRgba.subarray(from, from + cropWidth * 4), row * cropWidth * 4);
  }
  return out;
}

const regions = [
  { name: 'white-body-panels', x: 230, y: 610, width: 380, height: 190 },
  { name: 'hood-area-carbon-not-distinct', x: 250, y: 590, width: 290, height: 125 },
  { name: 'headlights', x: 265, y: 610, width: 325, height: 105 },
  { name: 'front-grille', x: 325, y: 690, width: 275, height: 105 },
  { name: 'windshield', x: 195, y: 555, width: 270, height: 105 },
  { name: 'background-typography', x: 65, y: 345, width: 510, height: 270 },
  { name: 'floor-reflections', x: 25, y: 770, width: 590, height: 150 },
  { name: 'door-decals-no-clear-gt3rs-text', x: 110, y: 650, width: 150, height: 155 },
];

function render(experiment: Experiment): { data: Uint8Array; durationMs: number } {
  const configPath = path.join(outputDir, 'renderer-config.tmp.json');
  const rawOutputPath = path.join(outputDir, 'renderer-output.tmp.raw');
  fs.writeFileSync(configPath, JSON.stringify({
    quantization_levels: experiment.level,
    golden_tonal_config: experiment.config,
  }, null, 2));
  try {
    const durationMs = Number(execFileSync(renderer, [configPath, inputPath, rawOutputPath], {
      encoding: 'utf8',
    }).trim());
    const data = new Uint8Array(fs.readFileSync(rawOutputPath));
    if (data.length !== pixels * 4) throw new Error(`${experiment.name} returned an invalid output size.`);
    return { data, durationMs };
  } finally {
    if (fs.existsSync(configPath)) fs.unlinkSync(configPath);
    if (fs.existsSync(rawOutputPath)) fs.unlinkSync(rawOutputPath);
  }
}

const results = new Map<string, Uint8Array>();
const measurements: Record<string, unknown> = {};
const configurations = experiments.map((experiment) => ({
  name: experiment.name,
  group: experiment.group,
  quantizationLevels: experiment.level,
  goldenTonalConfig: experiment.config,
  pipeline: {
    api: 'Rust public dither() with Algorithm::GoldenTonal',
    colorMode: 'tonal',
    alphaMode: 'preserve',
    luminanceModel: 'bt601',
    patternScale: 1,
    adjustments: null,
  },
}));

for (const experiment of experiments) {
  const { data, durationMs } = render(experiment);
  results.set(experiment.name, data);
  savePng(`${experiment.name}.png`, data);
  measurements[experiment.name] = {
    config: configurations.find((config) => config.name === experiment.name),
    outputFilename: `${experiment.name}.png`,
    durationMs,
    ...measure(data),
  };
  console.log(`${experiment.name}: ${durationMs.toFixed(3)} ms`);
}

for (const level of [2, 4, 8, 16, 32, 64]) {
  const source = results.get(`quantization-continuous-${level}-levels`);
  if (!source) throw new Error(`Missing Continuous quantization result for ${level} levels.`);
  savePng(`best-${level}-levels.png`, source);
}

const regionMeasurements: Record<string, unknown> = {};
const regionVariants = [
  'continuous-baseline',
  'discrete-baseline',
  'quantization-continuous-8-levels',
];
for (const region of regions) {
  const regionDir = path.join(outputDir, 'regions', region.name);
  fs.mkdirSync(regionDir, { recursive: true });
  const inputCrop = crop(inputRgba, region.x, region.y, region.width, region.height);
  savePng(path.join('regions', region.name, 'original.png'), inputCrop, region.width, region.height);
  regionMeasurements[region.name] = {
    sourceRect: { x: region.x, y: region.y, width: region.width, height: region.height },
    note: region.name.includes('not-distinct') || region.name.includes('no-clear')
      ? 'The source does not show the named visual feature clearly; this crop is the nearest relevant area and is not evidence that the feature is present.'
      : undefined,
    variants: { original: measure(inputCrop) },
  };
  for (const name of regionVariants) {
    const variantData = results.get(name);
    if (!variantData) throw new Error(`Missing regional comparison image ${name}.`);
    const regionCrop = crop(variantData, region.x, region.y, region.width, region.height);
    savePng(path.join('regions', region.name, `${name}.png`), regionCrop, region.width, region.height);
    (regionMeasurements[region.name] as { variants: Record<string, unknown> }).variants[name] = measure(regionCrop);
  }
}

const levelEquivalence: Record<string, boolean> = {};
for (const mode of ['continuous', 'discrete'] as const) {
  const reference = results.get(`quantization-${mode}-2-levels`)!;
  for (const level of [4, 8, 16, 32, 64]) {
    levelEquivalence[`${mode}-2-vs-${level}`] =
      Buffer.from(reference).equals(Buffer.from(results.get(`quantization-${mode}-${level}-levels`)!));
  }
}

const metadata = {
  source: {
    path: 'ditherlab/assets/reference/porshe.jpg',
    copiedPath: 'porshe_original.jpg',
    format: 'JPEG',
    width,
    height,
    aspectRatio: '640:1137',
    sha256: sourceHash,
    copiedSha256: copiedSourceHash,
    sourceModified: false,
  },
  rendering: {
    backend: 'Rust native dither-engine via public dither() entry point',
    engine: 'Golden Tonal',
    resolution: `${width}x${height}`,
    fixedPipeline: {
      colorMode: 'tonal',
      alphaMode: 'preserve',
      luminanceModel: 'bt601',
      patternScale: 1,
      adjustments: null,
    },
    productionDefaults: defaults,
  },
  quantizationLevelByteEquivalence: levelEquivalence,
  configurations,
  measurements,
  regions: regionMeasurements,
};

fs.writeFileSync(path.join(outputDir, 'configurations.json'), JSON.stringify(metadata, null, 2));
console.log(`Rendered ${experiments.length} controlled configurations.`);
