/**
 * DitherStudio — Visual Lab CLI Runner (Sprint 6)
 *
 * Executes systematic experiments (Exp 01 High Density, Exp 02 Golden Tonal, Exp 03 Retro Multicolor),
 * computes mathematical metrics, writes output PNGs, comparative difference maps, and JSON/CSV reports.
 */

import * as fs from 'fs';
import * as path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const req = createRequire(path.join(ROOT_DIR, 'ditherlab/package.json'));
const { PNG } = req('pngjs');

// Import from desktop engine
import { processDither } from '../../dither-desktop/src/engine/dither-algorithms';
import { resolveEffectivePalette } from '../../dither-desktop/src/engine/palettes';
import {
  createHighDensityMonoExperiment,
  createGoldenTonalExperiment,
  createRetroMulticolorExperiment,
  type LabExperimentPlan,
} from '../../dither-desktop/src/engine/visual-lab-parameter-engine';
import {
  computeComprehensiveMetrics,
  calculateVariantRankingScore,
  type ComprehensiveMetrics,
} from '../../dither-desktop/src/engine/visual-lab-metrics-engine';

const CORPUS_DIR = path.join(ROOT_DIR, 'ditherlab/corpus/reference');
const RESULTS_DIR = path.join(__dirname, 'results');

interface ImageBuffer {
  width: number;
  height: number;
  data: Uint8Array;
}

function loadPNG(filePath: string): ImageBuffer {
  const fileData = fs.readFileSync(filePath);
  const png = PNG.sync.read(fileData);
  return {
    width: png.width,
    height: png.height,
    data: new Uint8Array(png.data.buffer, png.data.byteOffset, png.data.byteLength),
  };
}

function savePNG(filePath: string, width: number, height: number, data: Uint8Array): void {
  const png = new PNG({ width, height });
  png.data = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  const buffer = PNG.sync.write(png);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, buffer);
}

function generateDiffPNG(
  refData: Uint8Array,
  targetData: Uint8Array,
  width: number,
  height: number,
  amplify = 5
): Uint8Array {
  const out = new Uint8Array(width * height * 4);
  const n = width * height * 4;
  for (let i = 0; i < n; i += 4) {
    out[i] = Math.min(255, Math.abs(refData[i] - targetData[i]) * amplify);
    out[i + 1] = Math.min(255, Math.abs(refData[i + 1] - targetData[i + 1]) * amplify);
    out[i + 2] = Math.min(255, Math.abs(refData[i + 2] - targetData[i + 2]) * amplify);
    out[i + 3] = 255;
  }
  return out;
}

interface RunSummaryRecord {
  experimentId: string;
  variantId: string;
  name: string;
  category: string;
  inputImage: string;
  width: number;
  height: number;
  durationMs: number;
  ssim: number;
  maePercent: number;
  rmsePercent: number;
  inkDensityTarget: number;
  inkDensityDelta: number;
  spatialEntropyTarget: number;
  contrastTarget: number;
  edgePreservationRatio: number;
  colorDifferenceRgb: number;
  compositeScore: number;
  isWinner: boolean;
  outputPath: string;
  diffPath: string;
}

export async function runAllExperiments(): Promise<void> {
  console.log('================================================================');
  console.log(' 🔬 DITHERSTUDIO VISUAL LAB — BATCH EXPERIMENT RUNNER (SPRINT 6)');
  console.log('================================================================\n');

  fs.mkdirSync(RESULTS_DIR, { recursive: true });

  // Load sample reference images
  const sampleRefPath = path.join(CORPUS_DIR, 'horizontal-gradient.png');
  const portraitLikePath = path.join(CORPUS_DIR, 'radial-gradient.png');
  const inputImg = fs.existsSync(sampleRefPath) ? loadPNG(sampleRefPath) : loadPNG(portraitLikePath);
  console.log(`[Input] Cargada imagen de prueba: ${inputImg.width}x${inputImg.height}px`);

  const experiments: LabExperimentPlan[] = [
    createHighDensityMonoExperiment(12),
    createGoldenTonalExperiment(10),
    createRetroMulticolorExperiment(12),
  ];

  const allRecords: RunSummaryRecord[] = [];
  const winningConfigs: Record<string, any> = {};

  for (const exp of experiments) {
    console.log(`\n----------------------------------------------------------------`);
    console.log(`▶ Ejecutando: ${exp.name} (${exp.variants.length} variantes)`);
    console.log(`  Hipótesis: ${exp.hypothesis}`);
    console.log(`----------------------------------------------------------------`);

    const expDir = path.join(RESULTS_DIR, exp.category);
    fs.mkdirSync(expDir, { recursive: true });

    let bestScore = -1;
    let bestRecord: RunSummaryRecord | null = null;
    let bestVariantSpec: any = null;

    for (let i = 0; i < exp.variants.length; i++) {
      const v = exp.variants[i];
      const start = performance.now();

      const palette = resolveEffectivePalette(v.config);
      const outRgba = processDither({
        width: inputImg.width,
        height: inputImg.height,
        rgba: inputImg.data,
        algorithm: v.config.algorithm,
        levels: v.config.levels,
        colorMode: v.config.colorMode,
        palette,
        alphaConfig: v.config.alphaConfig,
        luminanceModel: v.config.luminanceModel,
        adjustments: v.config.adjustments,
        patternScale: v.config.patternScale,
        halftoneConfig: v.config.halftoneConfig,
        tonalMapping: v.config.tonalMapping,
      });

      const durationMs = Math.round((performance.now() - start) * 10) / 10;
      const metrics: ComprehensiveMetrics = computeComprehensiveMetrics(
        inputImg.data,
        outRgba,
        inputImg.width,
        inputImg.height
      );

      const score = calculateVariantRankingScore(metrics);

      // Save processed PNG
      const outFileName = `${v.id}.png`;
      const outFilePath = path.join(expDir, outFileName);
      savePNG(outFilePath, inputImg.width, inputImg.height, outRgba);

      // Save Diff PNG
      const diffFileName = `${v.id}_diff_x5.png`;
      const diffFilePath = path.join(expDir, diffFileName);
      const diffRgba = generateDiffPNG(inputImg.data, outRgba, inputImg.width, inputImg.height, 5);
      savePNG(diffFilePath, inputImg.width, inputImg.height, diffRgba);

      const record: RunSummaryRecord = {
        experimentId: exp.id,
        variantId: v.id,
        name: v.name,
        category: exp.category,
        inputImage: path.basename(sampleRefPath),
        width: inputImg.width,
        height: inputImg.height,
        durationMs,
        ssim: metrics.ssim,
        maePercent: metrics.maePercent,
        rmsePercent: metrics.rmsePercent,
        inkDensityTarget: metrics.inkDensityTarget,
        inkDensityDelta: metrics.inkDensityDelta,
        spatialEntropyTarget: metrics.spatialEntropyTarget,
        contrastTarget: metrics.contrastTarget,
        edgePreservationRatio: metrics.edgePreservationRatio,
        colorDifferenceRgb: metrics.colorDifferenceRgb,
        compositeScore: score.compositeScore,
        isWinner: false,
        outputPath: path.relative(ROOT_DIR, outFilePath).replace(/\\/g, '/'),
        diffPath: path.relative(ROOT_DIR, diffFilePath).replace(/\\/g, '/'),
      };

      allRecords.push(record);

      if (score.compositeScore > bestScore) {
        bestScore = score.compositeScore;
        bestRecord = record;
        bestVariantSpec = v;
      }

      console.log(
        `  [${i + 1}/${exp.variants.length}] ${v.name.padEnd(40)} | SSIM: ${metrics.ssim.toFixed(4)} | Bordes: ${metrics.edgePreservationRatio.toFixed(2)}x | Tinta: ${metrics.inkDensityTarget.toFixed(1)}% | Score: ${score.compositeScore}`
      );
    }

    if (bestRecord && bestVariantSpec) {
      bestRecord.isWinner = true;
      winningConfigs[exp.id] = {
        name: bestRecord.name,
        variantId: bestRecord.variantId,
        score: bestRecord.compositeScore,
        metrics: {
          ssim: bestRecord.ssim,
          edgePreservation: bestRecord.edgePreservationRatio,
          inkDensity: bestRecord.inkDensityTarget,
          spatialEntropy: bestRecord.spatialEntropyTarget,
        },
        winningParams: bestVariantSpec.changedParams,
        config: bestVariantSpec.config,
      };
      console.log(`  ⭐ Configuración Ganadora de ${exp.name}: "${bestRecord.name}" (Score: ${bestRecord.compositeScore})`);
    }
  }

  // Export JSON Summary
  const jsonSummaryPath = path.join(RESULTS_DIR, 'experiments_summary.json');
  fs.writeFileSync(
    jsonSummaryPath,
    JSON.stringify(
      {
        timestamp: new Date().toISOString(),
        totalExperiments: experiments.length,
        totalVariantsEvaluated: allRecords.length,
        winningConfigs,
        results: allRecords,
      },
      null,
      2
    )
  );
  console.log(`\n[Export] Resumen JSON guardado en: ${jsonSummaryPath}`);

  // Export CSV Summary
  const csvHeaders = [
    'experimentId',
    'variantId',
    'name',
    'category',
    'durationMs',
    'ssim',
    'maePercent',
    'rmsePercent',
    'inkDensityTarget',
    'inkDensityDelta',
    'spatialEntropyTarget',
    'contrastTarget',
    'edgePreservationRatio',
    'colorDifferenceRgb',
    'compositeScore',
    'isWinner',
  ].join(',');

  const csvRows = allRecords.map((r) =>
    [
      `"${r.experimentId}"`,
      `"${r.variantId}"`,
      `"${r.name}"`,
      `"${r.category}"`,
      r.durationMs,
      r.ssim,
      r.maePercent,
      r.rmsePercent,
      r.inkDensityTarget,
      r.inkDensityDelta,
      r.spatialEntropyTarget,
      r.contrastTarget,
      r.edgePreservationRatio,
      r.colorDifferenceRgb,
      r.compositeScore,
      r.isWinner,
    ].join(',')
  );

  const csvSummaryPath = path.join(RESULTS_DIR, 'experiments_summary.csv');
  fs.writeFileSync(csvSummaryPath, [csvHeaders, ...csvRows].join('\n'));
  console.log(`[Export] Resumen CSV guardado en: ${csvSummaryPath}`);
}

// Auto-run if executed directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runAllExperiments().catch((err) => {
    console.error('Fatal execution error:', err);
    process.exit(1);
  });
}
