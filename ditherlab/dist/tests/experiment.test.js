import { describe, it, expect } from 'vitest';
import { createExperiment, createExperimentLog, validateExperiment, } from '../src/experiment/schema';
describe('Experiment Schema and Tracking', () => {
    it('creates an experiment with default metadata and reproducibility config', () => {
        const exp = createExperiment('EXP-001', 'Test Run', 'Verifying gradient fidelity');
        expect(exp.id).toBe('EXP-001');
        expect(exp.name).toBe('Test Run');
        expect(exp.status).toBe('planned');
        expect(exp.reproducibility.deterministic).toBe(true);
        expect(exp.reproducibility.platform).toBe(process.platform);
    });
    it('validates incomplete experiment records', () => {
        const invalidExp = {};
        const errors = validateExperiment(invalidExp);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors).toContain('Missing experiment id');
        expect(errors).toContain('Missing experiment name');
    });
    it('validates a complete experiment record with no errors', () => {
        const exp = createExperiment('EXP-002', 'Valid Run', 'Checks valid run');
        const errors = validateExperiment(exp);
        expect(errors).toEqual([]);
    });
    it('creates experiment log and serializes cleanly to JSON', () => {
        const log = createExperimentLog();
        log.experiments.push(createExperiment('EXP-003', 'Sub Test', 'Testing serialization'));
        const json = JSON.stringify(log, null, 2);
        const parsed = JSON.parse(json);
        expect(parsed.projectName).toBe('DitherLab Visual Evaluation');
        expect(parsed.experiments.length).toBe(1);
        expect(parsed.experiments[0].id).toBe('EXP-003');
    });
});
//# sourceMappingURL=experiment.test.js.map