/**
 * DitherStudio — Comparison Metrics Engine
 * Pure TypeScript pixel-math utilities for the Visual Comparison Lab.
 */

export interface ComparisonMetrics {
  mae: number;
  rmse: number;
  ssim: number;
  dotDensityRef: number;
  dotDensityStudio: number;
  contrastRef: number;
  contrastStudio: number;
  histogramRef: number[];
  histogramStudio: number[];
}

// ---------------------------------------------------------------------------
// Luminance helpers (inline, no imports)
// ---------------------------------------------------------------------------
function getLuminances(img: ImageData): Float32Array {
  const n = img.width * img.height;
  const lum = new Float32Array(n);
  const d = img.data;
  for (let i = 0; i < n; i++) {
    const base = i * 4;
    // ITU-R BT.601
    lum[i] = 0.299 * d[base] + 0.587 * d[base + 1] + 0.114 * d[base + 2];
  }
  return lum;
}

function mean(arr: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i];
  return sum / arr.length;
}

function stddev(arr: Float32Array, mu?: number): number {
  const m = mu !== undefined ? mu : mean(arr);
  let variance = 0;
  for (let i = 0; i < arr.length; i++) {
    const d = arr[i] - m;
    variance += d * d;
  }
  return Math.sqrt(variance / arr.length);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Compute dot density: percentage of "ink" pixels (luminance < 128).
 */
export function computeDotDensity(img: ImageData): number {
  const n = img.width * img.height;
  const d = img.data;
  let ink = 0;
  for (let i = 0; i < n; i++) {
    const base = i * 4;
    const lum = 0.299 * d[base] + 0.587 * d[base + 1] + 0.114 * d[base + 2];
    if (lum < 128) ink++;
  }
  return (ink / n) * 100;
}

/**
 * Compute a luminance histogram with a given number of equal-width buckets.
 * Default: 16 buckets covering [0, 256).
 */
export function computeHistogram(img: ImageData, buckets = 16): number[] {
  const hist = new Array<number>(buckets).fill(0);
  const n = img.width * img.height;
  const d = img.data;
  const bucketWidth = 256 / buckets;
  for (let i = 0; i < n; i++) {
    const base = i * 4;
    const lum = 0.299 * d[base] + 0.587 * d[base + 1] + 0.114 * d[base + 2];
    const bucket = Math.min(buckets - 1, Math.floor(lum / bucketWidth));
    hist[bucket]++;
  }
  return hist;
}

/**
 * Compute contrast as standard deviation of luminance.
 */
export function computeContrast(img: ImageData): number {
  return stddev(getLuminances(img));
}

/**
 * Generate a difference image: |ref[i] - studio[i]| * amplify, clamped to 255.
 * Images must be the same dimensions.
 */
export function diffImageData(
  ref: ImageData,
  studio: ImageData,
  amplify = 5
): ImageData {
  const w = ref.width;
  const h = ref.height;
  const out = new ImageData(w, h);
  const rd = ref.data;
  const sd = studio.data;
  const od = out.data;
  const n4 = w * h * 4;
  for (let i = 0; i < n4; i += 4) {
    od[i] = Math.min(255, Math.abs(rd[i] - sd[i]) * amplify);
    od[i + 1] = Math.min(255, Math.abs(rd[i + 1] - sd[i + 1]) * amplify);
    od[i + 2] = Math.min(255, Math.abs(rd[i + 2] - sd[i + 2]) * amplify);
    od[i + 3] = 255;
  }
  return out;
}

/**
 * Compute all comparison metrics between reference and studio images.
 * Images must share the same dimensions.
 */
export function computeMetrics(ref: ImageData, studio: ImageData): ComparisonMetrics {
  const n = ref.width * ref.height;
  const rd = ref.data;
  const sd = studio.data;

  // Luminance arrays
  const refLum = getLuminances(ref);
  const stuLum = getLuminances(studio);

  // MAE
  let maeSum = 0;
  for (let i = 0; i < n; i++) {
    maeSum += Math.abs(refLum[i] - stuLum[i]);
  }
  const mae = maeSum / n;

  // RMSE
  let rmseSum = 0;
  for (let i = 0; i < n; i++) {
    const d = refLum[i] - stuLum[i];
    rmseSum += d * d;
  }
  const rmse = Math.sqrt(rmseSum / n);

  // SSIM (simplified, global statistics, no sliding window)
  const mu1 = mean(refLum);
  const mu2 = mean(stuLum);
  const sigma1 = stddev(refLum, mu1);
  const sigma2 = stddev(stuLum, mu2);

  let cov = 0;
  for (let i = 0; i < n; i++) {
    cov += (refLum[i] - mu1) * (stuLum[i] - mu2);
  }
  const sigma12 = cov / n;

  const C1 = 0.0001;
  const C2 = 0.0009;
  const ssim =
    ((2 * mu1 * mu2 + C1) * (2 * sigma12 + C2)) /
    ((mu1 * mu1 + mu2 * mu2 + C1) * (sigma1 * sigma1 + sigma2 * sigma2 + C2));

  // Dot density
  let refInk = 0;
  let stuInk = 0;
  for (let i = 0; i < n; i++) {
    if (refLum[i] < 128) refInk++;
    if (stuLum[i] < 128) stuInk++;
  }
  const dotDensityRef = (refInk / n) * 100;
  const dotDensityStudio = (stuInk / n) * 100;

  // Contrast (stddev of luminance)
  const contrastRef = sigma1;
  const contrastStudio = sigma2;

  // Histograms (16 buckets)
  const BUCKETS = 16;
  const bucketWidth = 256 / BUCKETS;
  const histogramRef = new Array<number>(BUCKETS).fill(0);
  const histogramStudio = new Array<number>(BUCKETS).fill(0);
  for (let i = 0; i < n; i++) {
    const rb = Math.min(BUCKETS - 1, Math.floor(refLum[i] / bucketWidth));
    const sb = Math.min(BUCKETS - 1, Math.floor(stuLum[i] / bucketWidth));
    histogramRef[rb]++;
    histogramStudio[sb]++;
  }

  // Suppress unused rd/sd warnings (they're used by caller via diffImageData)
  void rd;
  void sd;

  return {
    mae,
    rmse,
    ssim,
    dotDensityRef,
    dotDensityStudio,
    contrastRef,
    contrastStudio,
    histogramRef,
    histogramStudio,
  };
}
