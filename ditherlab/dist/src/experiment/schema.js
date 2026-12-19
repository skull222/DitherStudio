/**
 * JSON Schema and types for DitherLab Experiments.
 *
 * Tracks parameters, input references, generated outputs,
 * comparison metrics, human observations and provenance.
 */
/** Helper: create a new initialized experiment record */
export function createExperiment(id, name, description) {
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
export function createExperimentLog() {
    const now = new Date().toISOString();
    return {
        projectName: 'DitherLab Visual Evaluation',
        createdAt: now,
        updatedAt: now,
        experiments: [],
    };
}
/** Helper: validate that required fields are present */
export function validateExperiment(exp) {
    const errors = [];
    if (!exp.id || exp.id.trim() === '')
        errors.push('Missing experiment id');
    if (!exp.name || exp.name.trim() === '')
        errors.push('Missing experiment name');
    if (!exp.timestamp)
        errors.push('Missing timestamp');
    if (!exp.status)
        errors.push('Missing status');
    if (!exp.inputs)
        errors.push('Missing inputs array');
    if (!exp.outputs)
        errors.push('Missing outputs array');
    if (!exp.reproducibility)
        errors.push('Missing reproducibility info');
    return errors;
}
//# sourceMappingURL=schema.js.map