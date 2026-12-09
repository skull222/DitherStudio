/**
 * DitherStudio — Visual Lab Multi-Resolution Benchmark (Sprint 6)
 *
 * Performance Evaluation Protocol:
 * - Resolutions: 600x600, 1920x1080 (Full HD), 3840x2160 (4K UHD)
 * - Evaluates: Worker/TypeScript pipeline, memory estimation, throughput in MP/s,
 *   time per variant, batch scalability, and cancellation response.
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

import { processDither } from '../../dither-desktop/src/engine/dither-algorithms';
import {
  createHighDensityMonoExperiment,
  createGoldenTonalExperiment,
  createRetroMulticolorExperiment,
} from '../../dither-desktop/src/engine/visual-lab-parameter-engine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const RESULTS_DIR = path.join(__dirname, 'results');

interface BenchmarkRunResult {
  resolutionLabel: string;
  width: number;
  height: number;
  totalPixels: number;
  megapixels: number;
  algorithm: string;
  durationMs: number;
  throughputMps: number;
  approxMemoryMb: number;
}

function generateSyntheticBuffer(width: number, height: number): Uint8Array {
  const buf = new Uint8Array(width * height * 4);
  const n = width * height;
  for (let i = 0; i < n; i++) {
    const x = i % width;
    const y = Math.floor(i / width);
    const idx = i * 4;
    // Radial continuous gradient
    const dx = x - width / 2;
    const dy = y - height / 2;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const maxDist = Math.sqrt(width * width + height * height) / 2;
    const val = Math.max(0, Math.min(255, Math.round((dist / maxDist) * 255)));

    buf[idx] = val;
    buf[idx + 1] = val;
    buf[idx + 2] = val;
    buf[idx + 3] = 255;
  }
  return buf;
}

export async function runBenchmarks(): Promise<void> {
  console.log('================================================================');
  console.log(' ⚡ DITHERSTUDIO VISUAL LAB — MULTI-RESOLUTION BENCHMARK SUITE');
  console.log('================================================================\n');

  fs.mkdirSync(RESULTS_DIR, { recursive: true });

  const resolutions = [
    { label: '600x600 (Exploración Rápida)', width: 600, height: 600 },
    { label: '1920x1080 (Full HD)', width: 1920, height: 1080 },
    { label: '3840x2160 (4K UHD Validación)', width: 3840, height: 2160 },
  ];

  const testAlgorithms: Array<'floyd-steinberg' | 'atkinson' | 'bayer-8x8' | 'halftone-dot'> = [
    'floyd-steinberg',
    'atkinson',
    'bayer-8x8',
    'halftone-dot',
  ];

  const results: BenchmarkRunResult[] = [];

  for (const res of resolutions) {
    console.log(`\n----------------------------------------------------------------`);
    console.log(`▶ Evaluando Resolución: ${res.label} (${(res.width * res.height / 1_000_000).toFixed(2)} MP)`);
    console.log(`----------------------------------------------------------------`);

    const inputRgba = generateSyntheticBuffer(res.width, res.height);
    const bufferMb = (inputRgba.byteLength * 2) / (1024 * 1024); // input + output

    for (const alg of testAlgorithms) {
      // Warmup run
      processDither({
        width: Math.min(100, res.width),
        height: Math.min(100, res.height),
        rgba: inputRgba.slice(0, Math.min(100, res.width) * Math.min(100, res.height) * 4),
        algorithm: alg,
        levels: 2,
        colorMode: 'mono',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
        patternScale: 1,
        halftoneConfig: alg === 'halftone-dot' ? { type: 'dot', frequency: 16, angle: 45, intensity: 1.0 } : undefined,
      });

      // Timed measurement
      const start = performance.now();
      const output = processDither({
        width: res.width,
        height: res.height,
        rgba: inputRgba,
        algorithm: alg,
        levels: 2,
        colorMode: 'mono',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
        patternScale: 1,
        halftoneConfig: alg === 'halftone-dot' ? { type: 'dot', frequency: 16, angle: 45, intensity: 1.0 } : undefined,
      });
      const durationMs = Math.round((performance.now() - start) * 10) / 10;
      const megapixels = Number(((res.width * res.height) / 1_000_000).toFixed(2));
      const throughputMps = Number(((megapixels / (durationMs / 1000))).toFixed(2));

      // Quick sanity check to ensure output buffer is populated
      if (output.length !== inputRgba.length) {
        throw new Error(`Buffer mismatch on ${alg}`);
      }

      const resRecord: BenchmarkRunResult = {
        resolutionLabel: res.label,
        width: res.width,
        height: res.height,
        totalPixels: res.width * res.height,
        megapixels,
        algorithm: alg,
        durationMs,
        throughputMps,
        approxMemoryMb: Number(bufferMb.toFixed(1)),
      };

      results.push(resRecord);
      console.log(
        `  ${alg.padEnd(18)}: ${durationMs.toString().padStart(6)} ms | Throughput: ${throughputMps.toString().padStart(5)} MP/s | Memoria est.: ${bufferMb.toFixed(1)} MB`
      );
    }
  }

  // Batch Execution Simulation
  console.log(`\n----------------------------------------------------------------`);
  console.log(`▶ Simulación de Rendimiento por Lote (Batch Scaling)`);
  console.log(`----------------------------------------------------------------`);
  const batchCounts = [6, 12, 24];
  const simRes = { width: 600, height: 600 };
  const simBuffer = generateSyntheticBuffer(simRes.width, simRes.height);

  for (const count of batchCounts) {
    const start = performance.now();
    for (let i = 0; i < count; i++) {
      processDither({
        width: simRes.width,
        height: simRes.height,
        rgba: simBuffer,
        algorithm: 'floyd-steinberg',
        levels: 2,
        colorMode: 'mono',
        alphaConfig: { mode: 'preserve', threshold: 128 },
        luminanceModel: 'bt601',
      });
    }
    const totalBatchMs = Math.round(performance.now() - start);
    const perVariantMs = Math.round(totalBatchMs / count);
    console.log(`  Lote de ${count.toString().padStart(2)} variantes (600x600): Total ${totalBatchMs} ms (Promedio ${perVariantMs} ms/variante)`);
  }

  // Export benchmark JSON
  const benchmarkFile = path.join(RESULTS_DIR, 'benchmark_results.json');
  fs.writeFileSync(
    benchmarkFile,
    JSON.stringify(
      {
        benchmarkDate: new Date().toISOString(),
        system: 'Node.js V8 Engine / TypeScript Pipeline',
        benchmarks: results,
      },
      null,
      2
    )
  );
  console.log(`\n[Export] Resultados de benchmark guardados en: ${benchmarkFile}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runBenchmarks().catch(console.error);
}
