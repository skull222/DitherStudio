/**
 * DitherLab Experiment Runner
 *
 * Automates the execution of experiments, evaluates metrics between
 * references and engine outputs, records parameters, observations,
 * and maintains reproducible experiment logs.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import {
  ExperimentRecord,
  ExperimentLog,
  createExperiment,
  createExperimentLog,
  validateExperiment,
} from './schema';
import { loadPNG, savePNG } from '../comparison/io';
import { compareImages, computeDiffImage } from '../comparison/metrics';
import { applyDither, DitherAlgorithm } from '../engine/rust-bridge';

/** Compute SHA-256 of a file */
export function hashFile(filePath: string): string {
  const fileBuffer = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(fileBuffer).digest('hex');
}

/** Load experiment log from disk or initialize a new one */
export function loadExperimentLog(logPath: string): ExperimentLog {
  if (!fs.existsSync(logPath)) {
    return createExperimentLog();
  }
  const content = fs.readFileSync(logPath, 'utf-8');
  return JSON.parse(content) as ExperimentLog;
}

/** Save experiment log to disk */
export function saveExperimentLog(log: ExperimentLog, logPath: string): void {
  log.updatedAt = new Date().toISOString();
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.writeFileSync(logPath, JSON.stringify(log, null, 2) + '\n', 'utf-8');
}

/** Append an experiment to the log file */
export function appendExperiment(logPath: string, experiment: ExperimentRecord): void {
  const log = loadExperimentLog(logPath);
  const existingIdx = log.experiments.findIndex((e) => e.id === experiment.id);
  if (existingIdx >= 0) {
    log.experiments[existingIdx] = experiment;
  } else {
    log.experiments.push(experiment);
  }
  saveExperimentLog(log, logPath);
}

export interface ComparisonConfig {
  id: string;
  name: string;
  description: string;
  referencePath: string;
  generatedPath: string;
  algorithm?: string;
  parameters?: Record<string, unknown>;
  tags?: string[];
  observations?: string[];
  provenance?: 'synthetic-corpus' | 'external-reference' | 'user-provided';
  sourceDescription?: string;
}

/** Run comparison experiment between reference image and generated image */
export function runComparisonExperiment(config: ComparisonConfig): ExperimentRecord {
  const startTime = performance.now();
  const exp = createExperiment(config.id, config.name, config.description);

  exp.tags = config.tags ?? ['visual-eval'];
  exp.parameters = {
    algorithm: config.algorithm ?? 'unknown',
    ...config.parameters,
  };

  const refHash = hashFile(config.referencePath);
  const genHash = hashFile(config.generatedPath);

  exp.inputs = [
    {
      corpusId: path.parse(config.referencePath).name,
      path: path.relative(process.cwd(), config.referencePath).replace(/\\/g, '/'),
      sha256: refHash,
      provenance: config.provenance ?? 'synthetic-corpus',
      sourceDescription: config.sourceDescription ?? 'Deterministic DitherLab synthetic benchmark',
    },
  ];

  exp.outputs = [
    {
      label: 'Dithered output',
      path: path.relative(process.cwd(), config.generatedPath).replace(/\\/g, '/'),
      sha256: genHash,
      producedBy: 'ditherlab-engine',
    },
  ];

  const imgA = loadPNG(config.referencePath);
  const imgB = loadPNG(config.generatedPath);

  const report = compareImages(imgA, imgB);

  exp.results = {
    mae: {
      overall: report.mae.overall,
      r: report.mae.r,
      g: report.mae.g,
      b: report.mae.b,
    },
    rmse: {
      overall: report.rmse.overall,
      r: report.rmse.r,
      g: report.rmse.g,
      b: report.rmse.b,
    },
    identicalRatio: report.identicalRatio,
    custom: {
      chiSquaredR: report.histogramDiff.chiSquaredR,
      chiSquaredG: report.histogramDiff.chiSquaredG,
      chiSquaredB: report.histogramDiff.chiSquaredB,
      totalPixels: report.totalPixels,
    },
  };

  exp.observations = config.observations ?? [];
  if (report.identicalRatio === 1) {
    exp.observations.push('Bit-for-bit identical to reference.');
  } else {
    exp.observations.push(
      `MAE=${report.mae.overall.toFixed(2)}, RMSE=${report.rmse.overall.toFixed(2)}, Identical=${(
        report.identicalRatio * 100
      ).toFixed(2)}%`
    );
  }

  exp.status = 'completed';
  exp.durationMs = performance.now() - startTime;

  return exp;
}

// ---------------------------------------------------------------------------
// CLI Execution
// ---------------------------------------------------------------------------

async function main() {
  const refDir = path.resolve('corpus/reference');
  const genDir = path.resolve('corpus/generated');
  const diffDir = path.resolve('corpus/diff');
  const logFile = path.resolve('experiments/experiment-log.json');

  fs.mkdirSync(genDir, { recursive: true });
  fs.mkdirSync(diffDir, { recursive: true });

  console.log('=== DitherLab Experiment Runner ===');
  console.log(`Reference directory: ${refDir}`);
  console.log(`Generated directory: ${genDir}`);

  // Test algorithms on key synthetic corpus images
  const testMatrix: Array<{
    imageId: string;
    algorithm: string;
    tag: string;
    config?: any;
  }> = [
    { imageId: 'horizontal-gradient', algorithm: 'high-density-mono', tag: 'specialized' },
    { imageId: 'radial-gradient', algorithm: 'golden-tonal', tag: 'specialized' },
    { imageId: 'color-bars', algorithm: 'floyd-steinberg', tag: 'retro-multicolor', config: { levels: 4 } },
    { imageId: 'rgb-gradient', algorithm: 'floyd-steinberg', tag: 'retro-multicolor', config: { levels: 8 } },
  ];

  const log = loadExperimentLog(logFile);

  for (let i = 0; i < testMatrix.length; i++) {
    const { imageId, algorithm, tag, config: algoConfig } = testMatrix[i];
    const refFile = path.join(refDir, `${imageId}.png`);

    if (!fs.existsSync(refFile)) {
      console.warn(`Reference image ${refFile} not found. Skipping.`);
      continue;
    }

    const inputImg = loadPNG(refFile);
    const engineRes = applyDither(inputImg, { algorithm: algorithm as any, ...algoConfig });

    const genFileName = `${imageId}_${algorithm}.png`;
    const genFilePath = path.join(genDir, genFileName);
    savePNG(engineRes.output, genFilePath);

    // Also generate amplified difference image
    const diffImg = computeDiffImage(inputImg, engineRes.output, 5);
    const diffFileName = `${imageId}_${algorithm}_diff.png`;
    const diffFilePath = path.join(diffDir, diffFileName);
    savePNG(diffImg, diffFilePath);

    const expId = `EXP-${String(i + 1).padStart(3, '0')}-${imageId}-${algorithm}`;
    const exp = runComparisonExperiment({
      id: expId,
      name: `Evaluate ${algorithm} on ${imageId}`,
      description: `Evaluation of ${algorithm} against synthetic deterministic input ${imageId}`,
      referencePath: refFile,
      generatedPath: genFilePath,
      algorithm,
      tags: [tag, algorithm, imageId],
      provenance: 'synthetic-corpus',
      observations: [
        `Executed via ${engineRes.engineBackend} in ${engineRes.durationMs.toFixed(2)} ms`,
      ],
    });

    const valErrors = validateExperiment(exp);
    if (valErrors.length > 0) {
      console.error(`Validation error in ${expId}:`, valErrors);
    }

    appendExperiment(logFile, exp);
    console.log(
      `✓ [${expId}] MAE: ${exp.results.mae?.overall.toFixed(2)} | RMSE: ${exp.results.rmse?.overall.toFixed(
        2
      )} | Duration: ${engineRes.durationMs.toFixed(2)}ms`
    );
  }

  console.log(`\nAll experiments saved to ${logFile}`);
}

const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  (process.argv[1].endsWith('runner.ts') || process.argv[1].endsWith('runner.js'));

if (isMain) {
  main().catch((err) => {
    console.error('Experiment execution error:', err);
    process.exit(1);
  });
}
