/**
 * JSON Schema and types for DitherLab Experiments.
 *
 * Tracks parameters, input references, generated outputs,
 * comparison metrics, human observations and provenance.
 */

export interface ExperimentRecord {
  /** Unique experiment ID (e.g., "EXP-2026-001") */
  id: string;
  /** Human-readable name */
  name: string;
  /** What this experiment tests */
  description: string;
  /** ISO 8601 timestamp */
  timestamp: string;
  /** Version of the evaluation framework */
  frameworkVersion: string;
  /** Parameters used in this experiment */
  parameters: ExperimentParameters;
  /** Input images used (provenance tracking) */
  inputs: ExperimentInput[];
  /** Output images produced */
  outputs: ExperimentOutput[];
  /** Quantitative results */
  results: ExperimentResults;
  /** Human or automated observations */
  observations: string[];
  /** Tags for filtering */
  tags: string[];
  /** Status of the experiment */
  status: 'planned' | 'running' | 'completed' | 'failed';
  /** Duration in milliseconds */
  durationMs?: number;
  /** Reproducibility info */
  reproducibility: ReproducibilityInfo;
}

export interface ExperimentParameters {
  /** Algorithm name (e.g., "floyd-steinberg", "bayer-8x8") */
  algorithm?: string;
  /** Color mode */
  colorMode?: 'mono' | 'tonal' | 'indexed' | 'rgb';
  /** Number of output levels/colors */
  levels?: number;
  /** Pre-processing settings */
  preprocessing?: Record<string, number>;
  /** Post-processing settings */
  postprocessing?: Record<string, number>;
  /** Arbitrary engine settings */
  [key: string]: unknown;
}

export interface ExperimentInput {
  /** Reference to corpus image ID */
  corpusId: string;
  /** File path relative to project root */
  path: string;
  /** SHA-256 hash of the input file */
  sha256: string;
  /** Provenance tag: separates synthetic benchmarks from external reference images */
  provenance: 'synthetic-corpus' | 'external-reference' | 'user-provided';
  /** If external, label source (e.g., 'DitherTone Pro v1.2 tutorial export', 'Standard Lena') */
  sourceDescription?: string;
}

export interface ExperimentOutput {
  /** Descriptive label */
  label: string;
  /** File path relative to project root */
  path: string;
  /** SHA-256 hash of the output file */
  sha256: string;
  /** Which engine generated this output */
  producedBy: 'ditherlab-engine' | 'rust-engine' | 'external-tool';
}

export interface ExperimentResults {
  /** MAE metrics */
  mae?: {
    overall: number;
    r: number;
    g: number;
    b: number;
  };
  /** RMSE metrics */
  rmse?: {
    overall: number;
    r: number;
    g: number;
    b: number;
  };
  /** Percentage of identical pixels */
  identicalRatio?: number;
  /** Additional custom statistics */
  custom?: Record<string, number>;
}

export interface ReproducibilityInfo {
  /** Command to reproduce this experiment */
  command: string;
  /** Git commit or framework version */
  version: string;
  /** OS platform */
  platform: string;
  /** Node.js runtime version */
  nodeVersion: string;
  /** Whether the algorithm run is deterministic */
  deterministic: boolean;
}

/** Collection of experiments log */
export interface ExperimentLog {
  projectName: string;
  createdAt: string;
  updatedAt: string;
  experiments: ExperimentRecord[];
}

/** Helper: create a new initialized experiment record */
export function createExperiment(id: string, name: string, description: string): ExperimentRecord {
  return {
    id,
    name,
    description,
    timestamp: new Date().toISOString(),
    frameworkVersion: '0.1.0',
    parameters: {},
    inputs: [],
    outputs: [],
    results: {},
    observations: [],
    tags: [],
    status: 'planned',
    reproducibility: {
      command: `npm run run-experiment -- --id ${id}`,
      version: '0.1.0',
      platform: process.platform,
      nodeVersion: process.version,
      deterministic: true,
    },
  };
}

/** Helper: create a new experiment log */
export function createExperimentLog(): ExperimentLog {
  const now = new Date().toISOString();
  return {
    projectName: 'DitherLab Visual Evaluation',
    createdAt: now,
    updatedAt: now,
    experiments: [],
  };
}

/** Helper: validate that required fields are present */
export function validateExperiment(exp: ExperimentRecord): string[] {
  const errors: string[] = [];
  if (!exp.id || exp.id.trim() === '') errors.push('Missing experiment id');
  if (!exp.name || exp.name.trim() === '') errors.push('Missing experiment name');
  if (!exp.timestamp) errors.push('Missing timestamp');
  if (!exp.status) errors.push('Missing status');
  if (!exp.inputs) errors.push('Missing inputs array');
  if (!exp.outputs) errors.push('Missing outputs array');
  if (!exp.reproducibility) errors.push('Missing reproducibility info');
  return errors;
}
