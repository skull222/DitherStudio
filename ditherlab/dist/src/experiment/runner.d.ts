/**
 * DitherLab Experiment Runner
 *
 * Automates the execution of experiments, evaluates metrics between
 * references and engine outputs, records parameters, observations,
 * and maintains reproducible experiment logs.
 */
import { ExperimentRecord, ExperimentLog } from './schema';
/** Compute SHA-256 of a file */
export declare function hashFile(filePath: string): string;
/** Load experiment log from disk or initialize a new one */
export declare function loadExperimentLog(logPath: string): ExperimentLog;
/** Save experiment log to disk */
export declare function saveExperimentLog(log: ExperimentLog, logPath: string): void;
/** Append an experiment to the log file */
export declare function appendExperiment(logPath: string, experiment: ExperimentRecord): void;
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
export declare function runComparisonExperiment(config: ComparisonConfig): ExperimentRecord;
//# sourceMappingURL=runner.d.ts.map