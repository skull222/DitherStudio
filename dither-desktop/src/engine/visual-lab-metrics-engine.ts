/**
 * DitherStudio — Visual Lab Metrics Engine
 *
 * Implements rigorous, reproducible, transparent mathematical metrics:
 * 1. MAE (Mean Absolute Error)
 * 2. RMSE (Root Mean Square Error)
 * 3. SSIM (Structural Similarity Index on Luminance)
 * 4. Luminance Histograms (16 bins) & Chi-Squared distance
 * 5. Ink Density (% of dark/ink coverage)
 * 6. Spatial Dot Distribution (Shannon Entropy of 8x8 blocks & dispersion variance)
 * 7. Contrast (Standard deviation of luminance)
 * 8. Edge Preservation (Sobel gradient magnitude retention ratio)
 * 9. Color Difference (Mean Euclidean RGB distance)
 *
 * Each metric includes explicit documentation of its formula and known limitations.
 * Internal comparisons evaluate DitherStudio variations against original inputs
 * or reference images without asserting equivalency to proprietary software.
 */

export interface MetricDefinition {
  name: string;
  key: string;
  unit: string;
  formula: string;
  limitations: string;
  idealDirection: 'lower' | 'higher' | 'target';
  targetValue?: number;
}

export interface ComprehensiveMetrics {
  mae: number;
  maePercent: number;
  rmse: number;
  rmsePercent: number;
  ssim: number;
  histogramRef: number[];
  histogramTarget: number[];
  histogramChiSquared: number;
  inkDensityRef: number;
  inkDensityTarget: number;
  inkDensityDelta: number;
  spatialEntropyRef: number;
  spatialEntropyTarget: number;
  spatialDispersionVariance: number;
  contrastRef: number;
  contrastTarget: number;
  contrastDelta: number;
  edgePreservationRatio: number;
  colorDifferenceRgb: number;
  definitions: Record<string, MetricDefinition>;
}

export const METRIC_DEFINITIONS: Record<string, MetricDefinition> = {
  mae: {
    name: 'MAE (Mean Absolute Error)',
    key: 'mae',
    unit: 'escala [0-255] y %',
    formula: 'MAE = (1/N) * Σ |L_ref(i) - L_target(i)|',
    limitations: 'Mide solo distancia punto a punto; promedia por igual diferencias imperceptibles y penaliza el grano de tramado inherente.',
    idealDirection: 'lower',
  },
  rmse: {
    name: 'RMSE (Root Mean Square Error)',
    key: 'rmse',
    unit: 'escala [0-255] y %',
    formula: 'RMSE = sqrt((1/N) * Σ (L_ref(i) - L_target(i))^2)',
    limitations: 'Sensible a desviaciones cuadráticas. En imágenes binarizadas o tramadas siempre será elevado debido al contraste 0/255.',
    idealDirection: 'lower',
  },
  ssim: {
    name: 'SSIM (Structural Similarity Index)',
    key: 'ssim',
    unit: '[-1, 1], típico [0, 1]',
    formula: 'SSIM = ((2*μ_x*μ_y + C1)*(2*σ_xy + C2)) / ((μ_x^2 + μ_y^2 + C1)*(σ_x^2 + σ_y^2 + C2)) con C1=(0.01*255)^2, C2=(0.03*255)^2',
    limitations: 'Aproximación sobre luminancia continua. En tramados de alta frecuencia la textura estocástica o de semitono reduce el SSIM sin implicar pérdida perceptible de estructura visual.',
    idealDirection: 'higher',
  },
  inkDensity: {
    name: 'Densidad de Tinta (% Cobertura)',
    key: 'inkDensity',
    unit: '% de píxeles',
    formula: 'Densidad = (Píxeles con L < 128 / Total Píxeles) * 100%',
    limitations: 'Calcula porcentaje de cobertura oscura bajo umbral fijo de luminancia. No modela absorción física de papel ni ganancia de punto analógica.',
    idealDirection: 'target',
  },
  spatialEntropy: {
    name: 'Distribución Espacial de Puntos (Entropía Shannon)',
    key: 'spatialEntropy',
    unit: 'bits [0, 3.32]',
    formula: 'H = - Σ (p_i * log2(p_i)) sobre densidades locales agrupadas en bloques de 8x8 píxeles',
    limitations: 'Mide la uniformidad y dispersión estadística del tramado. Un valor alto indica dispersión suave sin cúmulos indeseados ni bandas espaciales.',
    idealDirection: 'higher',
  },
  contrast: {
    name: 'Contraste (Desviación Tonal)',
    key: 'contrast',
    unit: 'σ luminancia [0-128]',
    formula: 'Contraste = sqrt((1/N) * Σ (L(i) - μ)^2)',
    limitations: 'Cuantifica la dispersión tonal global de la imagen procesada frente a la original.',
    idealDirection: 'target',
  },
  edgePreservation: {
    name: 'Conservación de Bordes (Sobel Ratio)',
    key: 'edgePreservation',
    unit: 'ratio [0, 2+]',
    formula: 'Ratio = Media(|Gradiente_Target|) / Media(|Gradiente_Ref|), con núcleo Sobel 3x3',
    limitations: 'Valores cercanos a 1.0 indican preservación balanceada de contornos. Valores excesivos (>1.8) delatan ruido parásito en bordes.',
    idealDirection: 'target',
    targetValue: 1.0,
  },
  colorDifference: {
    name: 'Diferencia Cromática Promedio',
    key: 'colorDifference',
    unit: 'distancia RGB [0-255]',
    formula: 'ΔE_RGB = (1/N) * Σ sqrt((R1 - R2)^2 + (G1 - G2)^2 + (B1 - B2)^2)',
    limitations: 'Distancia Euclidiana en espacio sRGB no perceptual; útil para medir fidelidad de paletas indexadas y gradaciones tonales sin requerir conversión a LAB.',
    idealDirection: 'lower',
  },
};

// ---------------------------------------------------------------------------
// Helpers: Luminance & Basic Statistics
// ---------------------------------------------------------------------------
export function extractLuminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function getLuminanceArray(rgba: Uint8Array | Uint8ClampedArray, totalPixels: number): Float32Array {
  const lum = new Float32Array(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    const idx = i * 4;
    lum[i] = 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
  }
  return lum;
}

function computeMean(arr: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i];
  return sum / arr.length;
}

function computeVariance(arr: Float32Array, meanVal: number): number {
  let sum = 0;
  for (let i = 0; i < arr.length; i++) {
    const d = arr[i] - meanVal;
    sum += d * d;
  }
  return sum / (arr.length - 1 || 1);
}

// ---------------------------------------------------------------------------
// Spatial Block Entropy & Dispersion Variance (8x8 blocks)
// ---------------------------------------------------------------------------
export function computeSpatialEntropy(
  lum: Float32Array,
  width: number,
  height: number,
  blockSize: number = 8
): { entropy: number; dispersionVariance: number } {
  const blocksX = Math.floor(width / blockSize);
  const blocksY = Math.floor(height / blockSize);
  if (blocksX === 0 || blocksY === 0) return { entropy: 0, dispersionVariance: 0 };

  const totalBlocks = blocksX * blocksY;
  const blockDensities: number[] = new Array(totalBlocks);
  let blockIdx = 0;

  for (let by = 0; by < blocksY; by++) {
    for (let bx = 0; bx < blocksX; bx++) {
      let darkCount = 0;
      for (let y = 0; y < blockSize; y++) {
        for (let x = 0; x < blockSize; x++) {
          const px = bx * blockSize + x;
          const py = by * blockSize + y;
          if (lum[py * width + px] < 128) {
            darkCount++;
          }
        }
      }
      blockDensities[blockIdx++] = darkCount / (blockSize * blockSize);
    }
  }

  // 10-bin density distribution
  const bins = new Array(10).fill(0);
  let meanDensity = 0;
  for (let i = 0; i < totalBlocks; i++) {
    const d = blockDensities[i];
    meanDensity += d;
    const b = Math.min(9, Math.floor(d * 10));
    bins[b]++;
  }
  meanDensity /= totalBlocks;

  let variance = 0;
  for (let i = 0; i < totalBlocks; i++) {
    const diff = blockDensities[i] - meanDensity;
    variance += diff * diff;
  }
  variance /= totalBlocks;

  let entropy = 0;
  for (let i = 0; i < bins.length; i++) {
    if (bins[i] > 0) {
      const p = bins[i] / totalBlocks;
      entropy -= p * Math.log2(p);
    }
  }

  return {
    entropy: Number(entropy.toFixed(4)),
    dispersionVariance: Number(variance.toFixed(6)),
  };
}

// ---------------------------------------------------------------------------
// Sobel Edge Gradient Magnitude
// ---------------------------------------------------------------------------
export function computeMeanSobelGradient(lum: Float32Array, width: number, height: number): number {
  if (width < 3 || height < 3) return 0;

  let gradSum = 0;
  const count = (width - 2) * (height - 2);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      // 3x3 neighborhood
      const p00 = lum[(y - 1) * width + (x - 1)];
      const p01 = lum[(y - 1) * width + x];
      const p02 = lum[(y - 1) * width + (x + 1)];
      const p10 = lum[y * width + (x - 1)];
      const p12 = lum[y * width + (x + 1)];
      const p20 = lum[(y + 1) * width + (x - 1)];
      const p21 = lum[(y + 1) * width + x];
      const p22 = lum[(y + 1) * width + (x + 1)];

      const gx = -p00 + p02 - 2 * p10 + 2 * p12 - p20 + p22;
      const gy = -p00 - 2 * p01 - p02 + p20 + 2 * p21 + p22;

      gradSum += Math.sqrt(gx * gx + gy * gy);
    }
  }

  return count > 0 ? gradSum / count : 0;
}

// ---------------------------------------------------------------------------
// Histogram & Chi-Squared Distance (16 Bins)
// ---------------------------------------------------------------------------
export function computeLuminanceHistogram(lum: Float32Array, bins: number = 16): number[] {
  const hist = new Array(bins).fill(0);
  const bucketWidth = 256 / bins;
  for (let i = 0; i < lum.length; i++) {
    const bucket = Math.min(bins - 1, Math.floor(lum[i] / bucketWidth));
    hist[bucket]++;
  }
  return hist;
}

export function computeChiSquared(histA: number[], histB: number[]): number {
  let chi = 0;
  for (let i = 0; i < histA.length; i++) {
    const a = histA[i];
    const b = histB[i];
    const sum = a + b;
    if (sum > 0) {
      const diff = a - b;
      chi += (diff * diff) / sum;
    }
  }
  return Number(chi.toFixed(4));
}

// ---------------------------------------------------------------------------
// Comprehensive Metrics Calculation
// ---------------------------------------------------------------------------
export function computeComprehensiveMetrics(
  refRgba: Uint8Array | Uint8ClampedArray,
  targetRgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number
): ComprehensiveMetrics {
  const totalPixels = width * height;
  const refLum = getLuminanceArray(refRgba, totalPixels);
  const targetLum = getLuminanceArray(targetRgba, totalPixels);

  // 1. MAE & RMSE & Color Difference
  let maeSum = 0;
  let rmseSum = 0;
  let colorDiffSum = 0;
  let refDarkPixels = 0;
  let targetDarkPixels = 0;

  for (let i = 0; i < totalPixels; i++) {
    const idx = i * 4;
    const lRef = refLum[i];
    const lTar = targetLum[i];
    const diff = Math.abs(lRef - lTar);

    maeSum += diff;
    rmseSum += diff * diff;

    if (lRef < 128) refDarkPixels++;
    if (lTar < 128) targetDarkPixels++;

    const dr = refRgba[idx] - targetRgba[idx];
    const dg = refRgba[idx + 1] - targetRgba[idx + 1];
    const db = refRgba[idx + 2] - targetRgba[idx + 2];
    colorDiffSum += Math.sqrt(dr * dr + dg * dg + db * db);
  }

  const mae = maeSum / totalPixels;
  const maePercent = (mae / 255) * 100;
  const rmse = Math.sqrt(rmseSum / totalPixels);
  const rmsePercent = (rmse / 255) * 100;
  const colorDifferenceRgb = colorDiffSum / totalPixels;

  const inkDensityRef = (refDarkPixels / totalPixels) * 100;
  const inkDensityTarget = (targetDarkPixels / totalPixels) * 100;
  const inkDensityDelta = inkDensityTarget - inkDensityRef;

  // 2. SSIM (Luminance)
  const meanRef = computeMean(refLum);
  const meanTar = computeMean(targetLum);
  const varRef = computeVariance(refLum, meanRef);
  const varTar = computeVariance(targetLum, meanTar);

  let covar = 0;
  for (let i = 0; i < totalPixels; i++) {
    covar += (refLum[i] - meanRef) * (targetLum[i] - meanTar);
  }
  covar /= (totalPixels - 1 || 1);

  const C1 = (0.01 * 255) ** 2;
  const C2 = (0.03 * 255) ** 2;
  const ssimNum = (2 * meanRef * meanTar + C1) * (2 * covar + C2);
  const ssimDen = (meanRef * meanRef + meanTar * meanTar + C1) * (varRef + varTar + C2);
  const ssim = ssimDen === 0 ? 1 : Math.max(-1, Math.min(1, ssimNum / ssimDen));

  // 3. Contrast (Standard Deviation)
  const contrastRef = Math.sqrt(varRef);
  const contrastTarget = Math.sqrt(varTar);
  const contrastDelta = contrastTarget - contrastRef;

  // 4. Histograms (16 bins)
  const histogramRef = computeLuminanceHistogram(refLum, 16);
  const histogramTarget = computeLuminanceHistogram(targetLum, 16);
  const histogramChiSquared = computeChiSquared(histogramRef, histogramTarget);

  // 5. Spatial Entropy & Dispersion
  const entropyRef = computeSpatialEntropy(refLum, width, height, 8);
  const entropyTarget = computeSpatialEntropy(targetLum, width, height, 8);

  // 6. Edge Preservation Ratio (Sobel)
  const edgeRef = computeMeanSobelGradient(refLum, width, height);
  const edgeTarget = computeMeanSobelGradient(targetLum, width, height);
  const edgePreservationRatio = edgeRef > 0 ? edgeTarget / edgeRef : 1.0;

  return {
    mae: Number(mae.toFixed(2)),
    maePercent: Number(maePercent.toFixed(2)),
    rmse: Number(rmse.toFixed(2)),
    rmsePercent: Number(rmsePercent.toFixed(2)),
    ssim: Number(ssim.toFixed(4)),
    histogramRef,
    histogramTarget,
    histogramChiSquared,
    inkDensityRef: Number(inkDensityRef.toFixed(2)),
    inkDensityTarget: Number(inkDensityTarget.toFixed(2)),
    inkDensityDelta: Number(inkDensityDelta.toFixed(2)),
    spatialEntropyRef: entropyRef.entropy,
    spatialEntropyTarget: entropyTarget.entropy,
    spatialDispersionVariance: entropyTarget.dispersionVariance,
    contrastRef: Number(contrastRef.toFixed(2)),
    contrastTarget: Number(contrastTarget.toFixed(2)),
    contrastDelta: Number(contrastDelta.toFixed(2)),
    edgePreservationRatio: Number(edgePreservationRatio.toFixed(3)),
    colorDifferenceRgb: Number(colorDifferenceRgb.toFixed(2)),
    definitions: METRIC_DEFINITIONS,
  };
}

// ---------------------------------------------------------------------------
// Multi-Criteria Weighted Ranking Utility (Explicit & Transparent)
// ---------------------------------------------------------------------------
export interface RankingWeights {
  ssimWeight: number;         // e.g. 0.35 (Structural fidelity)
  edgeWeight: number;         // e.g. 0.25 (Edge sharpness retention)
  entropyWeight: number;      // e.g. 0.20 (Dot distribution uniformity)
  inkDensityWeight: number;   // e.g. 0.20 (Ink density match vs reference)
}

export const DEFAULT_RANKING_WEIGHTS: RankingWeights = {
  ssimWeight: 0.35,
  edgeWeight: 0.25,
  entropyWeight: 0.20,
  inkDensityWeight: 0.20,
};

export interface VariantRankingScore {
  compositeScore: number; // 0 - 100
  ssimScore: number;
  edgeScore: number;
  entropyScore: number;
  inkDensityScore: number;
  weightsUsed: RankingWeights;
  note: string;
}

/**
 * Computes transparent composite ranking with explicit weights.
 * NOTE: This is an internal laboratory sorting tool, not an objective claim of equivalence to external software.
 */
export function calculateVariantRankingScore(
  m: ComprehensiveMetrics,
  weights: RankingWeights = DEFAULT_RANKING_WEIGHTS
): VariantRankingScore {
  // Normalize weights
  const totalWeight = weights.ssimWeight + weights.edgeWeight + weights.entropyWeight + weights.inkDensityWeight || 1.0;
  const wS = weights.ssimWeight / totalWeight;
  const wE = weights.edgeWeight / totalWeight;
  const wH = weights.entropyWeight / totalWeight;
  const wI = weights.inkDensityWeight / totalWeight;

  // 1. SSIM normalized [0, 1] -> [0, 100]
  const ssimScore = Math.max(0, Math.min(100, m.ssim * 100));

  // 2. Edge score: ideal ratio is 1.0; penalized symmetrically if < 1.0 (blurred) or > 1.8 (harsh noise)
  const edgeDist = Math.abs(m.edgePreservationRatio - 1.0);
  const edgeScore = Math.max(0, Math.min(100, 100 - edgeDist * 60));

  // 3. Spatial Entropy: max theoretical for 10 bins is log2(10) ≈ 3.322
  const entropyScore = Math.max(0, Math.min(100, (m.spatialEntropyTarget / 3.322) * 100));

  // 4. Ink Density Match: delta of 0 is ideal
  const inkDist = Math.abs(m.inkDensityDelta);
  const inkDensityScore = Math.max(0, Math.min(100, 100 - inkDist * 3));

  const compositeScore = Number(
    (sScore(ssimScore, wS) + sScore(edgeScore, wE) + sScore(entropyScore, wH) + sScore(inkDensityScore, wI)).toFixed(1)
  );

  return {
    compositeScore,
    ssimScore: Number(ssimScore.toFixed(1)),
    edgeScore: Number(edgeScore.toFixed(1)),
    entropyScore: Number(entropyScore.toFixed(1)),
    inkDensityScore: Number(inkDensityScore.toFixed(1)),
    weightsUsed: { ...weights },
    note: 'Puntaje ponderado relativo para exploración interna de laboratorio. No representa equivalencia oficial con software externo.',
  };
}

function sScore(score: number, weight: number): number {
  return score * weight;
}
