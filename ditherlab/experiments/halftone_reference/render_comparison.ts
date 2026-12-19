import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { PNG } from 'pngjs';
import { processDotHalftone } from '../../../dither-desktop/src/engine/halftone';
import type { HalftoneConfig } from '../../../dither-desktop/src/types';

const outputDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(outputDir, '..', '..');
const priorDir = path.join(projectDir, 'experiments', 'gt3rs_golden');
const sourcePath = path.join(projectDir, 'assets', 'reference', 'porshe.jpg');
const inputPath = path.join(priorDir, 'porshe_original_rgba.raw');
const renderer = path.resolve(
  projectDir,
  `rust-engine/target/release/examples/halftone_pipeline_render${process.platform === 'win32' ? '.exe' : ''}`,
);
const expectedHash = '81DC25D8B2849C066373524A7791EF2D077BB9D6AF12DD0FE0CCD16329025969';
const sourceHash = createHash('sha256').update(fs.readFileSync(sourcePath)).digest('hex').toUpperCase();
if (sourceHash !== expectedHash) throw new Error(`GT3 RS source hash changed: ${sourceHash}`);
if (!fs.existsSync(renderer)) throw new Error(`Rust renderer missing: ${renderer}`);

const raw = fs.readFileSync(inputPath);
const width = raw.readUInt32LE(0);
const height = raw.readUInt32LE(4);
const rgba = new Uint8Array(raw.subarray(8));
if (width !== 640 || height !== 1137 || rgba.length !== width * height * 4) {
  throw new Error('Unexpected image dimensions or decoded source length.');
}

const config: HalftoneConfig = {
  type: 'dot',
  frequency: 10,
  angle: 45,
  intensity: 1,
  dotShape: 'circle',
  aspectRatio: 1,
  minRadius: 0,
  maxRadius: Math.SQRT1_2,
};
const pngFromRgba = (data: Uint8Array, imageWidth = width, imageHeight = height) => {
  const image = new PNG({ width: imageWidth, height: imageHeight });
  image.data = Buffer.from(data);
  return PNG.sync.write(image);
};
const savePng = (name: string, data: Uint8Array) =>
  fs.writeFileSync(path.join(outputDir, name), pngFromRgba(data));
const pixelHash = (data: Uint8Array) => createHash('sha256').update(data).digest('hex').toUpperCase();
const configFile = path.join(outputDir, 'halftone-config.tmp.json');
const rawOutput = path.join(outputDir, 'halftone-output.tmp.raw');
fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
const rustElapsedMs = Number(execFileSync(renderer, [configFile, inputPath, rawOutput], {
  encoding: 'utf8',
}).trim());
const rustRgba = new Uint8Array(fs.readFileSync(rawOutput));
fs.rmSync(configFile, { force: true });
fs.rmSync(rawOutput, { force: true });

const tsStart = performance.now();
const tsRgba = processDotHalftone({
  width,
  height,
  preprocessed: rgba,
  config,
  colorMode: 'mono',
  levels: 2,
  alphaConfig: { mode: 'preserve', threshold: 128 },
  luminanceModel: 'bt601',
});
const tsElapsedMs = performance.now() - tsStart;
if (rustRgba.length !== tsRgba.length) throw new Error('Rust and TypeScript output sizes differ.');

const label = process.argv[2] || 'current';
savePng(`${label}-rust.png`, rustRgba);
savePng(`${label}-typescript.png`, tsRgba);
const original = PNG.sync.read(fs.readFileSync(path.join(priorDir, 'original.png')));
if (original.width !== width || original.height !== height) throw new Error('Original PNG dimensions differ.');
fs.writeFileSync(path.join(outputDir, 'original.png'), PNG.sync.write(original));
const jsonPath = path.join(outputDir, `${label}-measurements.json`);
fs.writeFileSync(jsonPath, `${JSON.stringify({
  source: 'ditherlab/assets/reference/porshe.jpg',
  sourceSha256: sourceHash,
  width,
  height,
  aspectRatio: `${width}:${height}`,
  config,
  engine: 'Halftone Dot / monochrome, native Rust public API and TypeScript worker',
  rustElapsedMs,
  typescriptElapsedMs: Number(tsElapsedMs.toFixed(3)),
  rustPixelSha256: pixelHash(rustRgba),
  typescriptPixelSha256: pixelHash(tsRgba),
  rustAndTypeScriptByteIdentical: Buffer.from(rustRgba).equals(Buffer.from(tsRgba)),
}, null, 2)}\n`);
console.log(`Rendered ${label} at ${width}x${height}; Rust/TypeScript exact match: ${Buffer.from(rustRgba).equals(Buffer.from(tsRgba))}`);
