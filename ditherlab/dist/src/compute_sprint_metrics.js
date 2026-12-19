import * as fs from 'fs';
import * as path from 'path';
import { computeMAE, computeRMSE } from './comparison/metrics';
import { loadPNG } from './comparison/io';
/**
 * Standard luminance extraction
 */
function getLuminance(r, g, b) {
    return 0.299 * r + 0.587 * g + 0.114 * b;
}
/**
 * Simplified SSIM calculation for luminance channel
 */
function calculateSSIM(a, b) {
    const totalPixels = a.width * a.height;
    let meanA = 0;
    let meanB = 0;
    for (let i = 0; i < totalPixels; i++) {
        const idx = i * 4;
        meanA += getLuminance(a.data[idx], a.data[idx + 1], a.data[idx + 2]);
        meanB += getLuminance(b.data[idx], b.data[idx + 1], b.data[idx + 2]);
    }
    meanA /= totalPixels;
    meanB /= totalPixels;
    let varA = 0;
    let varB = 0;
    let covar = 0;
    for (let i = 0; i < totalPixels; i++) {
        const idx = i * 4;
        const lumA = getLuminance(a.data[idx], a.data[idx + 1], a.data[idx + 2]);
        const lumB = getLuminance(b.data[idx], b.data[idx + 1], b.data[idx + 2]);
        const diffA = lumA - meanA;
        const diffB = lumB - meanB;
        varA += diffA * diffA;
        varB += diffB * diffB;
        covar += diffA * diffB;
    }
    varA /= (totalPixels - 1);
    varB /= (totalPixels - 1);
    covar /= (totalPixels - 1);
    const c1 = (0.01 * 255) ** 2;
    const c2 = (0.03 * 255) ** 2;
    const numerator = (2 * meanA * meanB + c1) * (2 * covar + c2);
    const denominator = (meanA * meanA + meanB * meanB + c1) * (varA + varB + c2);
    return denominator === 0 ? 1 : numerator / denominator;
}
/**
 * Measures ink density (% pixels below mid-luminance)
 */
function calculateInkDensity(img) {
    let blackCount = 0;
    const totalPixels = img.width * img.height;
    for (let i = 0; i < totalPixels; i++) {
        const idx = i * 4;
        const lum = getLuminance(img.data[idx], img.data[idx + 1], img.data[idx + 2]);
        if (lum < 128) {
            blackCount++;
        }
    }
    return totalPixels > 0 ? (blackCount / totalPixels) * 100 : 0;
}
/**
 * Shannon entropy of 8x8 spatial block densities as a measure of spatial dot distribution
 */
function calculateSpatialDistributionEntropy(img) {
    const blockSize = 8;
    const blocksX = Math.floor(img.width / blockSize);
    const blocksY = Math.floor(img.height / blockSize);
    if (blocksX === 0 || blocksY === 0)
        return 0;
    const totalBlocks = blocksX * blocksY;
    const blockDensities = [];
    for (let by = 0; by < blocksY; by++) {
        for (let bx = 0; bx < blocksX; bx++) {
            let darkPixels = 0;
            for (let y = 0; y < blockSize; y++) {
                for (let x = 0; x < blockSize; x++) {
                    const px = bx * blockSize + x;
                    const py = by * blockSize + y;
                    const idx = (py * img.width + px) * 4;
                    if (getLuminance(img.data[idx], img.data[idx + 1], img.data[idx + 2]) < 128) {
                        darkPixels++;
                    }
                }
            }
            blockDensities.push(darkPixels / (blockSize * blockSize));
        }
    }
    // Quantize densities into 10 bins to compute entropy
    const bins = new Array(10).fill(0);
    for (const d of blockDensities) {
        const binIdx = Math.min(9, Math.floor(d * 10));
        bins[binIdx]++;
    }
    let entropy = 0;
    for (const count of bins) {
        if (count > 0) {
            const p = count / totalBlocks;
            entropy -= p * Math.log2(p);
        }
    }
    return Number(entropy.toFixed(4));
}
async function main() {
    const rootDir = process.cwd().endsWith('ditherlab') ? path.resolve(process.cwd(), '..') : process.cwd();
    const corpusRefDir = path.join(rootDir, 'ditherlab', 'corpus', 'reference');
    const corpusGenDir = path.join(rootDir, 'ditherlab', 'corpus', 'generated');
    const outputDir = path.join(rootDir, 'output');
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }
    const records = [];
    if (fs.existsSync(corpusGenDir)) {
        const genFiles = fs.readdirSync(corpusGenDir).filter(f => f.endsWith('.png'));
        for (const genFile of genFiles) {
            const parts = genFile.replace('.png', '').split('_');
            const refBaseName = parts[0];
            const algoName = parts.slice(1).join('_');
            const refFile = `${refBaseName}.png`;
            const refPath = path.join(corpusRefDir, refFile);
            const genPath = path.join(corpusGenDir, genFile);
            if (fs.existsSync(refPath)) {
                try {
                    const refImg = loadPNG(refPath);
                    const genImg = loadPNG(genPath);
                    if (refImg.width === genImg.width && refImg.height === genImg.height) {
                        const maeRes = computeMAE(refImg, genImg);
                        const rmseRes = computeRMSE(refImg, genImg);
                        const ssimVal = calculateSSIM(refImg, genImg);
                        const inkDensity = calculateInkDensity(genImg);
                        const entropy = calculateSpatialDistributionEntropy(genImg);
                        records.push({
                            experimentId: `CORPUS-${refBaseName}-${algoName}`,
                            referenceName: refFile,
                            referencePath: path.relative(rootDir, refPath).replace(/\\/g, '/'),
                            processedName: genFile,
                            processedPath: path.relative(rootDir, genPath).replace(/\\/g, '/'),
                            algorithm: algoName,
                            category: 'Corpus Test',
                            validationStatus: 'Validado (Interno)',
                            width: refImg.width,
                            height: refImg.height,
                            mae_overall: Number(maeRes.overall.toFixed(3)),
                            mae_percent: Number(((maeRes.overall / 255) * 100).toFixed(2)),
                            rmse_overall: Number(rmseRes.overall.toFixed(3)),
                            rmse_percent: Number(((rmseRes.overall / 255) * 100).toFixed(2)),
                            ssim_estimated: Number(ssimVal.toFixed(4)),
                            inkDensityPercent: Number(inkDensity.toFixed(2)),
                            spatialEntropy: entropy
                        });
                    }
                }
                catch (err) {
                    console.error(`Error processing ${genFile}:`, err);
                }
            }
        }
    }
    // Export JSON
    const jsonPath = path.join(outputDir, 'metrics_summary.json');
    fs.writeFileSync(jsonPath, JSON.stringify(records, null, 2), 'utf-8');
    // Export CSV
    const csvHeaders = [
        'experimentId',
        'referenceName',
        'referencePath',
        'processedName',
        'processedPath',
        'algorithm',
        'category',
        'validationStatus',
        'width',
        'height',
        'mae_overall',
        'mae_percent',
        'rmse_overall',
        'rmse_percent',
        'ssim_estimated',
        'inkDensityPercent',
        'spatialEntropy'
    ];
    const csvRows = records.map(r => [
        r.experimentId,
        r.referenceName,
        r.referencePath,
        r.processedName,
        r.processedPath,
        r.algorithm,
        r.category,
        r.validationStatus,
        r.width,
        r.height,
        r.mae_overall,
        r.mae_percent,
        r.rmse_overall,
        r.rmse_percent,
        r.ssim_estimated,
        r.inkDensityPercent,
        r.spatialEntropy
    ].join(','));
    const csvContent = [csvHeaders.join(','), ...csvRows].join('\n');
    const csvPath = path.join(outputDir, 'metrics_summary.csv');
    fs.writeFileSync(csvPath, csvContent, 'utf-8');
    console.log(`Successfully generated:\n- ${csvPath} (${records.length} records)\n- ${jsonPath}`);
}
main().catch(console.error);
//# sourceMappingURL=compute_sprint_metrics.js.map