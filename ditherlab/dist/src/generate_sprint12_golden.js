import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(scriptDir, '..');
const outputDir = path.resolve(projectDir, 'experiments/sprint12_golden');
const executable = path.resolve(projectDir, `rust-engine/target/release/examples/golden_tonal_render${process.platform === 'win32' ? '.exe' : ''}`);
function fixture(name, width, height, pixel) {
    const data = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4;
            const [r, g, b] = pixel(x, y);
            data[i] = r;
            data[i + 1] = g;
            data[i + 2] = b;
            data[i + 3] = 255;
        }
    }
    return { name, width, height, data };
}
const fixtures = [
    fixture('horizontal-grayscale', 1024, 256, (x) => {
        const value = Math.round(x * 255 / 1023);
        return [value, value, value];
    }),
    fixture('vertical-grayscale', 256, 1024, (_, y) => {
        const value = Math.round(y * 255 / 1023);
        return [value, value, value];
    }),
    fixture('radial-grayscale', 512, 512, (x, y) => {
        const distance = Math.hypot(x - 255.5, y - 255.5) / Math.hypot(255.5, 255.5);
        const value = Math.round(Math.max(0, Math.min(1, distance)) * 255);
        return [value, value, value];
    }),
    fixture('smooth-photo-like-ramp', 1024, 256, (x, y) => {
        const horizontal = x / 1023;
        const vertical = y / 255;
        const shaped = 0.5 - 0.5 * Math.cos(Math.PI * horizontal);
        const value = Math.round(Math.max(0, Math.min(1, shaped * 0.82 + vertical * 0.18)) * 255);
        return [value, value, value];
    }),
    fixture('color-gradient', 512, 256, (x, y) => [
        Math.round(x * 255 / 511),
        Math.round(y * 255 / 255),
        Math.round((x + y) * 255 / 766),
    ]),
    fixture('threshold-crossings', 1024, 256, (x) => {
        const effectiveTarget = [0.15, 0.4, 0.68, 0.88][Math.min(3, Math.floor(x / 256))];
        const within = (x % 256) / 255;
        const effective = effectiveTarget + (within - 0.5) * 0.12;
        const value = Math.round(Math.max(0, Math.min(1, 0.08 + effective * 0.92)) * 255);
        return [value, value, value];
    }),
];
const configs = [
    {
        name: 'discrete-hard-baseline',
        config: {
            mode: 'discrete',
            gamma: 1,
            contrast: 1,
            ink_density: 1,
            shadow_depth: 0.08,
            highlight_intensity: 1,
            metallic_response: 1,
            transition_width: 0,
        },
    },
    {
        name: 'discrete-smooth-002',
        config: {
            mode: 'discrete',
            gamma: 1,
            contrast: 1,
            ink_density: 1,
            shadow_depth: 0.08,
            highlight_intensity: 1,
            metallic_response: 1,
            transition_width: 0.02,
        },
    },
    {
        name: 'discrete-smooth-004',
        config: {
            mode: 'discrete',
            gamma: 1,
            contrast: 1,
            ink_density: 1,
            shadow_depth: 0.08,
            highlight_intensity: 1,
            metallic_response: 1,
            transition_width: 0.04,
        },
    },
    {
        name: 'discrete-smooth-008',
        config: {
            mode: 'discrete',
            gamma: 1,
            contrast: 1,
            ink_density: 1,
            shadow_depth: 0.08,
            highlight_intensity: 1,
            metallic_response: 1,
            transition_width: 0.08,
        },
    },
    {
        name: 'continuous-reference',
        config: {
            mode: 'continuous',
            gamma: 1,
            contrast: 1,
            ink_density: 1,
            shadow_depth: 0.08,
            highlight_intensity: 1,
            metallic_response: 1,
            transition_width: 0.04,
        },
    },
];
function savePng(file, width, height, data) {
    const png = new PNG({ width, height });
    png.data = Buffer.from(data);
    fs.writeFileSync(file, PNG.sync.write(png));
}
function maxNeighborLuminanceStep(data, width, height) {
    let max = 0;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4;
            const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            for (const [nx, ny] of [[x + 1, y], [x, y + 1]]) {
                if (nx >= width || ny >= height)
                    continue;
                const j = (ny * width + nx) * 4;
                const other = 0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2];
                max = Math.max(max, Math.abs(lum - other));
            }
        }
    }
    return max;
}
function render(fixture, configPath, suffix) {
    const inputPath = path.join(outputDir, `${fixture.name}.raw`);
    const outputPath = path.join(outputDir, `${fixture.name}-${suffix}.raw`);
    const header = Buffer.alloc(8);
    header.writeUInt32LE(fixture.width, 0);
    header.writeUInt32LE(fixture.height, 4);
    fs.writeFileSync(inputPath, Buffer.concat([header, Buffer.from(fixture.data)]));
    const durationMs = Number(execFileSync(executable, [configPath, inputPath, outputPath], { encoding: 'utf8' }).trim());
    const output = new Uint8Array(fs.readFileSync(outputPath));
    fs.unlinkSync(inputPath);
    fs.unlinkSync(outputPath);
    return { data: output, durationMs };
}
fs.mkdirSync(outputDir, { recursive: true });
for (const variant of configs) {
    fs.writeFileSync(path.join(outputDir, `${variant.name}.json`), JSON.stringify(variant.config, null, 2));
}
const measurements = {};
for (const input of fixtures) {
    savePng(path.join(outputDir, `${input.name}-input.png`), input.width, input.height, input.data);
    const record = {};
    for (const variant of configs) {
        const rendered = render(input, path.join(outputDir, `${variant.name}.json`), variant.name);
        savePng(path.join(outputDir, `${input.name}-${variant.name}.png`), input.width, input.height, rendered.data);
        record[variant.name] = {
            maxNeighborLuminanceStep: maxNeighborLuminanceStep(rendered.data, input.width, input.height),
            durationMs: rendered.durationMs,
        };
    }
    measurements[input.name] = record;
}
const benchmarkVariants = configs.filter((variant) => ['discrete-hard-baseline', 'discrete-smooth-004', 'continuous-reference'].includes(variant.name));
const benchmarkSizes = [
    [600, 600],
    [1920, 1080],
    [3840, 2160],
];
const benchmarks = {};
for (const [width, height] of benchmarkSizes) {
    const input = fixture(`benchmark-${width}x${height}`, width, height, (x) => {
        const value = Math.round(x * 255 / Math.max(1, width - 1));
        return [value, value, value];
    });
    const record = {};
    for (const variant of benchmarkVariants) {
        const configPath = path.join(outputDir, `${variant.name}.json`);
        render(input, configPath, 'warmup');
        const samplesMs = Array.from({ length: 5 }, () => render(input, configPath, 'benchmark').durationMs).sort((a, b) => a - b);
        record[variant.name] = {
            medianMs: samplesMs[Math.floor(samplesMs.length / 2)],
            samplesMs,
        };
    }
    benchmarks[`${width}x${height}`] = record;
}
measurements.benchmarks = benchmarks;
fs.writeFileSync(path.join(outputDir, 'measurements.json'), JSON.stringify(measurements, null, 2));
console.log(JSON.stringify(measurements, null, 2));
//# sourceMappingURL=generate_sprint12_golden.js.map