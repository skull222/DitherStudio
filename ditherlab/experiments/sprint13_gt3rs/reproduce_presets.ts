import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { PNG } from 'pngjs';

const outputDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(outputDir, '..', '..');
const priorDir = path.join(projectDir, 'experiments', 'gt3rs_golden');
const renderer = path.resolve(
  projectDir,
  `rust-engine/target/release/examples/golden_tonal_pipeline_render${process.platform === 'win32' ? '.exe' : ''}`,
);
const expectedSourceHash = '81DC25D8B2849C066373524A7791EF2D077BB9D6AF12DD0FE0CCD16329025969';
const priorIndex = JSON.parse(fs.readFileSync(path.join(priorDir, 'configurations.json'), 'utf8'));
const input = fs.readFileSync(path.join(priorDir, 'porshe_original_rgba.raw'));
const width = input.readUInt32LE(0);
const height = input.readUInt32LE(4);
const inputRgba = input.subarray(8);

const requested = [
  'continuous-baseline',
  'gamma-continuous-0-80',
  'discrete-baseline',
  'ink-density-discrete-0-85',
  'contrast-discrete-1-20',
];
const configs = requested.map((name) => {
  const entry = priorIndex.configurations.find((item: { name: string }) => item.name === name);
  if (!entry) throw new Error(`Missing documented configuration: ${name}`);
  return entry;
});

const sourcePath = path.join(projectDir, 'assets', 'reference', 'porshe.jpg');
const sourceBytes = fs.readFileSync(sourcePath);
const sourceHash = createHash('sha256').update(sourceBytes).digest('hex').toUpperCase();
if (sourceHash !== expectedSourceHash) throw new Error(`Source hash changed: ${sourceHash}`);
if (width !== 640 || height !== 1137 || inputRgba.length !== width * height * 4) {
  throw new Error(`Unexpected decoded image dimensions or buffer length: ${width}x${height}`);
}
if (!fs.existsSync(renderer)) throw new Error(`Native renderer not found: ${renderer}`);

const pngFromRgba = (data: Uint8Array, imageWidth: number, imageHeight: number): PNG => {
  const image = new PNG({ width: imageWidth, height: imageHeight });
  image.data = Buffer.from(data);
  return image;
};
const savePng = (name: string, data: Uint8Array, imageWidth = width, imageHeight = height) => {
  fs.writeFileSync(path.join(outputDir, name), PNG.sync.write(pngFromRgba(data, imageWidth, imageHeight)));
};
const pixelHash = (data: Uint8Array) => createHash('sha256').update(data).digest('hex').toUpperCase();
function measure(data: Uint8Array) {
  const histogram = new Uint32Array(256);
  const colors = new Set<string>();
  let lumaSum = 0;
  let deepBackgroundPixels = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    colors.add(`${r},${g},${b}`);
    histogram[luma]++;
    lumaSum += luma;
    if (r === 15 && g === 13 && b === 10) deepBackgroundPixels++;
  }
  const percentile = (fraction: number) => {
    const target = Math.ceil(data.length / 4 * fraction);
    let count = 0;
    for (let value = 0; value < histogram.length; value++) {
      count += histogram[value];
      if (count >= target) return value;
    }
    return 255;
  };
  const pixelCount = data.length / 4;
  return {
    uniqueRgbColors: colors.size,
    meanLuminance8Bit: Number((lumaSum / pixelCount).toFixed(3)),
    luminanceP05: percentile(0.05),
    luminanceP50: percentile(0.5),
    luminanceP95: percentile(0.95),
    exactDeepBlackPixels: deepBackgroundPixels,
  };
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

function crop(source: Uint8Array, region: (typeof regions)[number]): Uint8Array {
  const result = new Uint8Array(region.width * region.height * 4);
  for (let y = 0; y < region.height; y++) {
    const start = ((region.y + y) * width + region.x) * 4;
    result.set(source.subarray(start, start + region.width * 4), y * region.width * 4);
  }
  return result;
}

if (!fs.existsSync(path.join(outputDir, 'regions'))) fs.mkdirSync(path.join(outputDir, 'regions'));
const original = PNG.sync.read(fs.readFileSync(path.join(priorDir, 'original.png')));
if (original.width !== width || original.height !== height) throw new Error('Prior decoded original dimensions differ.');
fs.copyFileSync(path.join(priorDir, 'original.png'), path.join(outputDir, 'original.png'));
const results = [];

for (const config of configs) {
  const configPath = path.join(outputDir, 'renderer-config.tmp.json');
  const rawPath = path.join(outputDir, 'renderer-output.tmp.raw');
  const fileStem = config.name;
  fs.writeFileSync(configPath, JSON.stringify({
    quantization_levels: config.quantizationLevels,
    golden_tonal_config: config.goldenTonalConfig,
  }, null, 2));
  const runRenderer = () => {
    try {
      const elapsedMs = Number(execFileSync(renderer, [configPath, path.join(priorDir, 'porshe_original_rgba.raw'), rawPath], {
        encoding: 'utf8',
      }).trim());
      const rendered = fs.readFileSync(rawPath);
      return { elapsedMs, rendered };
    } finally {
      fs.rmSync(configPath, { force: true });
      fs.rmSync(rawPath, { force: true });
    }
  };
  const { elapsedMs, rendered } = runRenderer();
  if (rendered.length !== inputRgba.length) throw new Error(`${fileStem}: rendered buffer length mismatch`);
  const priorPng = PNG.sync.read(fs.readFileSync(path.join(priorDir, `${fileStem}.png`)));
  if (priorPng.width !== width || priorPng.height !== height) throw new Error(`${fileStem}: prior dimensions mismatch`);
  const exactMatch = Buffer.from(rendered).equals(priorPng.data);
  savePng(`${fileStem}.png`, rendered);
  const configFile = `${fileStem}.config.json`;
  fs.writeFileSync(path.join(outputDir, configFile), JSON.stringify({
    source: 'ditherlab/assets/reference/porshe.jpg',
    sourceSha256: sourceHash,
    dimensions: { width, height },
    backend: 'Rust native public dither() via golden_tonal_pipeline_render example',
    engine: 'Golden Tonal',
    genericLevels: config.quantizationLevels,
    colorMode: 'tonal',
    alphaMode: 'preserve',
    luminanceModel: 'bt601',
    patternScale: 1,
    adjustments: null,
    goldenTonalConfig: config.goldenTonalConfig,
  }, null, 2));
  const roiPixelHashes: Record<string, string> = {};
  for (const region of regions) {
    const regionDir = path.join(outputDir, 'regions', region.name);
    if (!fs.existsSync(regionDir)) fs.mkdirSync(regionDir, { recursive: true });
    savePng(path.join('regions', region.name, `${fileStem}.png`), crop(rendered, region), region.width, region.height);
    roiPixelHashes[region.name] = pixelHash(crop(rendered, region));
  }
  results.push({
    name: fileStem,
    output: `${fileStem}.png`,
    config: configFile,
    dimensions: { width, height },
    elapsedMs,
    pixelSha256: pixelHash(rendered),
    matchesPriorOutputByteForByte: exactMatch,
    measurements: measure(rendered),
    priorOutput: `../gt3rs_golden/${fileStem}.png`,
    roiPixelSha256: roiPixelHashes,
    goldenTonalConfig: config.goldenTonalConfig,
    genericLevels: config.quantizationLevels,
  });
}

for (const region of regions) {
  const regionDir = path.join(outputDir, 'regions', region.name);
  savePng(path.join('regions', region.name, 'original.png'), crop(original.data, region), region.width, region.height);
}
const report = {
  source: {
    path: 'ditherlab/assets/reference/porshe.jpg',
    format: 'JPEG',
    width,
    height,
    aspectRatio: `${width}:${height}`,
    sha256: sourceHash,
    sourceModified: false,
  },
  engine: 'Golden Tonal',
  backend: 'Rust native public dither()',
  results,
  originalMeasurements: measure(original.data),
  allOutputsMatchPriorByteForByte: results.every((result) => result.matchesPriorOutputByteForByte),
  regions,
};
fs.writeFileSync(path.join(outputDir, 'reproduction.json'), `${JSON.stringify(report, null, 2)}\n`);
if (!report.allOutputsMatchPriorByteForByte) {
  throw new Error('One or more regenerated outputs differ from the documented prior outputs.');
}
console.log(`Reproduced ${results.length} configurations; all match previous output pixels exactly.`);
