/**
 * DitherStudio — Visual Lab Parameter Engine
 *
 * Responsibilities:
 * - Generate deterministic parameter combinations (linear sweep, grid, randomized LHS/PRNG).
 * - Avoid duplicates via canonical fingerprinting.
 * - Provide template configurations for Sprint 6 core experiments:
 *   1. High Density Monochrome
 *   2. Golden Tonal
 *   3. Retro Multicolor
 * - Enforce batch safety limits to protect system memory and execution time.
 */

import type { DitherConfig } from '../types';

// ---------------------------------------------------------------------------
// PRNG (Mulberry32) for reproducible, deterministic experiments
// ---------------------------------------------------------------------------
export class Mulberry32PRNG {
  private state: number;

  constructor(seed: number = 1337) {
    this.state = seed >>> 0;
  }

  /** Return next pseudo-random float in [0, 1) */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Return next pseudo-random integer in [min, max] inclusive */
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  /** Return next pseudo-random float in [min, max] rounded to decimals */
  nextFloat(min: number, max: number, decimals: number = 2): number {
    const factor = Math.pow(10, decimals);
    const val = min + this.next() * (max - min);
    return Math.round(val * factor) / factor;
  }
}

// ---------------------------------------------------------------------------
// Parameter Dimension and Range Types
// ---------------------------------------------------------------------------
export interface ParameterDimension<T = number | string | boolean> {
  path: string; // e.g. 'halftoneConfig.frequency', 'adjustments.contrast', 'algorithm'
  label: string;
  values: T[];
}

export interface ParameterRange {
  path: string;
  label: string;
  min: number;
  max: number;
  step: number;
  decimals?: number;
}

export interface LabVariantSpec {
  id: string;
  name: string;
  description: string;
  changedParams: Record<string, any>;
  config: DitherConfig;
}

export interface LabExperimentPlan {
  id: string;
  name: string;
  category: 'high-density-mono' | 'golden-tonal' | 'retro-multicolor' | 'custom-sweep';
  description: string;
  hypothesis: string;
  baseConfig: DitherConfig;
  variants: LabVariantSpec[];
  totalVariants: number;
  seed?: number;
}

// ---------------------------------------------------------------------------
// Deep Config Helper (Immutable Setter & Cloner)
// ---------------------------------------------------------------------------
export function cloneDitherConfig(cfg: DitherConfig): DitherConfig {
  return JSON.parse(JSON.stringify(cfg));
}

/** Set nested property by dot path (e.g. 'adjustments.contrast' or 'halftoneConfig.frequency') */
export function setNestedConfigValue(config: DitherConfig, path: string, value: any): DitherConfig {
  const cloned = cloneDitherConfig(config);
  const parts = path.split('.');
  let current: any = cloned;

  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (current[key] === undefined || current[key] === null) {
      current[key] = {};
    }
    current = current[key];
  }

  current[parts[parts.length - 1]] = value;
  return cloned;
}

/** Get nested property by dot path */
export function getNestedConfigValue(config: DitherConfig, path: string): any {
  const parts = path.split('.');
  let current: any = config;
  for (const part of parts) {
    if (current === undefined || current === null) return undefined;
    current = current[part];
  }
  return current;
}

/**
 * Generate a canonical fingerprint for a config to eliminate duplicate combinations
 */
export function computeConfigFingerprint(config: DitherConfig): string {
  const norm = {
    algorithm: config.algorithm,
    levels: config.levels,
    colorMode: config.colorMode,
    paletteId: config.paletteId ?? '',
    patternScale: config.patternScale ?? 1,
    alpha: `${config.alphaConfig.mode}:${config.alphaConfig.threshold}`,
    luminance: config.luminanceModel,
    adj: config.adjustments ? {
      br: config.adjustments.brightness,
      co: config.adjustments.contrast,
      ga: config.adjustments.gamma,
      inv: config.adjustments.invert,
      dpi: config.adjustments.inputDpi,
      res: config.adjustments.resampleMethod,
      shS: config.adjustments.sharpenStrength,
      shR: config.adjustments.sharpenRadius,
      noi: config.adjustments.noise,
      den: config.adjustments.denoise,
      blu: config.adjustments.blur,
    } : {},
    ht: config.halftoneConfig ? {
      type: config.halftoneConfig.type,
      freq: config.halftoneConfig.frequency,
      ang: config.halftoneConfig.angle,
      int: config.halftoneConfig.intensity,
      shape: config.halftoneConfig.dotShape ?? 'circle',
      asp: config.halftoneConfig.aspectRatio ?? 1.0,
      minR: config.halftoneConfig.minRadius ?? 0.0,
      maxR: config.halftoneConfig.maxRadius ?? 0.7071,
      phs: config.halftoneConfig.phase ?? 0,
    } : {},
    gt: config.goldenTonalConfig ? {
      mode: config.goldenTonalConfig.mode,
      gamma: config.goldenTonalConfig.gamma,
      contrast: config.goldenTonalConfig.contrast,
      inkDensity: config.goldenTonalConfig.inkDensity,
      shadowDepth: config.goldenTonalConfig.shadowDepth,
      highlightIntensity: config.goldenTonalConfig.highlightIntensity,
      metallicResponse: config.goldenTonalConfig.metallicResponse,
      transitionWidth: config.goldenTonalConfig.transitionWidth,
    } : {},
    tm: config.tonalMapping?.enabled ? {
      ink: config.tonalMapping.inkColor,
      bg: config.tonalMapping.bgColor,
      hi: config.tonalMapping.highlights,
      mid: config.tonalMapping.midtones,
      sha: config.tonalMapping.shadows,
      hiTh: config.tonalMapping.highlightThreshold,
      shTh: config.tonalMapping.shadowThreshold,
    } : {},
  };
  return JSON.stringify(norm);
}

// ---------------------------------------------------------------------------
// Linear Sweep Generator
// ---------------------------------------------------------------------------
export function generateLinearSweep<T = number>(
  baseConfig: DitherConfig,
  path: string,
  label: string,
  values: T[],
  prefix: string = 'var'
): LabVariantSpec[] {
  const seenFingerprints = new Set<string>();
  const variants: LabVariantSpec[] = [];

  for (let i = 0; i < values.length; i++) {
    const val = values[i];
    const cfg = setNestedConfigValue(baseConfig, path, val);
    const fp = computeConfigFingerprint(cfg);

    if (seenFingerprints.has(fp)) continue;
    seenFingerprints.add(fp);

    variants.push({
      id: `${prefix}-${i + 1}`,
      name: `${label}: ${String(val)}`,
      description: `Linear sweep variation with ${label} = ${String(val)}`,
      changedParams: { [path]: val },
      config: cfg,
    });
  }

  return variants;
}

// ---------------------------------------------------------------------------
// Multi-Dimensional Grid Sweep Generator
// ---------------------------------------------------------------------------
export function generateGridSweep(
  baseConfig: DitherConfig,
  dimensions: ParameterDimension[],
  maxLimit: number = 36,
  prefix: string = 'grid'
): LabVariantSpec[] {
  if (dimensions.length === 0) return [];

  // Compute Cartesian product
  let combinations: Record<string, any>[] = [{}];

  for (const dim of dimensions) {
    const nextCombos: Record<string, any>[] = [];
    for (const combo of combinations) {
      for (const val of dim.values) {
        nextCombos.push({
          ...combo,
          [dim.path]: val,
        });
      }
    }
    combinations = nextCombos;
    if (combinations.length >= maxLimit * 4) {
      // Guard against unbounded explosion early
      combinations = combinations.slice(0, maxLimit * 4);
    }
  }

  const seenFingerprints = new Set<string>();
  const variants: LabVariantSpec[] = [];

  for (let i = 0; i < combinations.length; i++) {
    if (variants.length >= maxLimit) break;

    const combo = combinations[i];
    let cfg = cloneDitherConfig(baseConfig);
    for (const [path, val] of Object.entries(combo)) {
      cfg = setNestedConfigValue(cfg, path, val);
    }

    const fp = computeConfigFingerprint(cfg);
    if (seenFingerprints.has(fp)) continue;
    seenFingerprints.add(fp);

    const desc = Object.entries(combo)
      .map(([k, v]) => `${k.split('.').pop()}=${v}`)
      .join(', ');

    variants.push({
      id: `${prefix}-${variants.length + 1}`,
      name: `Combo #${variants.length + 1} (${desc})`,
      description: `Grid combination: ${desc}`,
      changedParams: combo,
      config: cfg,
    });
  }

  return variants;
}

// ---------------------------------------------------------------------------
// Random Sampling / PRNG Generator with Reproducible Seed
// ---------------------------------------------------------------------------
export function generateRandomVariants(
  baseConfig: DitherConfig,
  ranges: ParameterRange[],
  count: number,
  seed: number = 42,
  prefix: string = 'rand'
): LabVariantSpec[] {
  const prng = new Mulberry32PRNG(seed);
  const seenFingerprints = new Set<string>();
  const variants: LabVariantSpec[] = [];
  let attempts = 0;
  const maxAttempts = count * 20;

  while (variants.length < count && attempts < maxAttempts) {
    attempts++;
    const chosenParams: Record<string, number> = {};
    let cfg = cloneDitherConfig(baseConfig);

    for (const r of ranges) {
      const decimals = r.decimals ?? 0;
      const rawVal = prng.nextFloat(r.min, r.max, decimals);
      // Snap to step if step > 0
      const snapped = r.step > 0
        ? Math.round((rawVal - r.min) / r.step) * r.step + r.min
        : rawVal;
      const finalVal = Number(snapped.toFixed(decimals));
      chosenParams[r.path] = finalVal;
      cfg = setNestedConfigValue(cfg, r.path, finalVal);
    }

    const fp = computeConfigFingerprint(cfg);
    if (seenFingerprints.has(fp)) continue;
    seenFingerprints.add(fp);

    const desc = Object.entries(chosenParams)
      .map(([k, v]) => `${k.split('.').pop()}=${v}`)
      .join(', ');

    variants.push({
      id: `${prefix}-${variants.length + 1}`,
      name: `Variant #${variants.length + 1} (Seed ${seed})`,
      description: `Random exploration: ${desc}`,
      changedParams: chosenParams,
      config: cfg,
    });
  }

  return variants;
}

// ---------------------------------------------------------------------------
// Base Neutral Configuration
// ---------------------------------------------------------------------------
export function getNeutralConfig(): DitherConfig {
  return {
    algorithm: 'floyd-steinberg',
    levels: 2,
    colorMode: 'mono',
    alphaConfig: { mode: 'preserve', threshold: 128 },
    luminanceModel: 'bt601',
    adjustments: {
      brightness: 0,
      contrast: 0,
      gamma: 1.0,
      invert: false,
      inputDpi: 150,
      resampleMethod: 'nearest',
      sharpenStrength: 0,
      sharpenRadius: 1.0,
      noise: 0,
      denoise: 0,
      blur: 0,
    },
    patternScale: 1,
  };
}

// ---------------------------------------------------------------------------
// TEMPLATE 1: EXPERIMENTO 01 — HIGH DENSITY MONOCHROME (Prioridad Principal)
// ---------------------------------------------------------------------------
export function createHighDensityMonoExperiment(maxBatch: number = 18): LabExperimentPlan {
  const base: DitherConfig = {
    ...getNeutralConfig(),
    algorithm: 'halftone-dot',
    colorMode: 'mono',
    halftoneConfig: {
      type: 'dot',
      frequency: 24, // Fine cell pitch for high photographic density
      angle: 45,
      intensity: 1.0,
      dotShape: 'circle',
      aspectRatio: 1.0,
      minRadius: 0.0,
      maxRadius: 0.7071,
      phase: 0,
    },
    adjustments: {
      ...getNeutralConfig().adjustments,
      contrast: 15,
      gamma: 1.05,
      sharpenStrength: 40,
      sharpenRadius: 1.0,
    },
  };

  // Phase A: Controlled linear sweeps across critical parameters
  // 1. Frequency sweep (dot density & pitch)
  const freqVariants = generateLinearSweep(
    base,
    'halftoneConfig.frequency',
    'Frecuencia (Pitch)',
    [8, 12, 16, 24, 32, 48],
    'freq'
  );

  // 2. Sharpen Strength sweep (edge & detail preservation)
  const sharpenVariants = generateLinearSweep(
    base,
    'adjustments.sharpenStrength',
    'Sharpen Strength',
    [0, 25, 50, 75, 100],
    'sharp'
  );

  // 3. Contrast & Gamma combinations for shadow detail vs highlight retention
  const toneDims: ParameterDimension[] = [
    { path: 'adjustments.contrast', label: 'Contraste', values: [0, 15, 30] },
    { path: 'adjustments.gamma', label: 'Gamma', values: [0.85, 1.0, 1.2] },
  ];
  const toneVariants = generateGridSweep(base, toneDims, 6, 'tone');

  // 4. Algorithm comparison at high density
  const algVariants: LabVariantSpec[] = [
    {
      id: 'alg-clustered-dot',
      name: 'Halftone Clustered Dot (Densidad Fina)',
      description: 'Clustered dot screening with 45° rotation',
      changedParams: { algorithm: 'halftone-clustered', 'halftoneConfig.frequency': 20 },
      config: {
        ...base,
        algorithm: 'halftone-clustered',
        halftoneConfig: { ...base.halftoneConfig!, type: 'clustered-dot', frequency: 20 },
      },
    },
    {
      id: 'alg-atkinson-hd',
      name: 'Atkinson HD (1-bit)',
      description: 'Atkinson error diffusion with moderate sharpening',
      changedParams: { algorithm: 'atkinson', 'adjustments.contrast': 20 },
      config: {
        ...base,
        algorithm: 'atkinson',
        adjustments: { ...base.adjustments, contrast: 20, sharpenStrength: 30 },
      },
    },
    {
      id: 'alg-bayer8-hd',
      name: 'Bayer 8x8 HD',
      description: 'Ordered 8x8 Bayer matrix with gamma calibration',
      changedParams: { algorithm: 'bayer-8x8', 'adjustments.gamma': 1.1 },
      config: {
        ...base,
        algorithm: 'bayer-8x8',
        adjustments: { ...base.adjustments, gamma: 1.1 },
      },
    },
  ];

  const combined = [...freqVariants, ...sharpenVariants, ...toneVariants, ...algVariants];
  const uniqueVariants = filterUniqueVariants(combined).slice(0, maxBatch);

  return {
    id: 'EXP-01-HIGH-DENSITY-MONO',
    name: 'Experimento 01 — High Density Monochrome',
    category: 'high-density-mono',
    description: 'Investigación sistemática de fotografías monocromáticas de alta densidad: micro-puntos uniformes, detalle fino en sombras y retención de altas luces.',
    hypothesis: 'Frecuencias de celda de 24-32 px combinadas con unsharp mask moderado (30-50%) y gamma de 1.05 preservan la máxima nitidez fotográfica minimizando artefactos de agrupamiento.',
    baseConfig: base,
    variants: uniqueVariants,
    totalVariants: uniqueVariants.length,
  };
}

// ---------------------------------------------------------------------------
// TEMPLATE 2: EXPERIMENTO 02 — GOLDEN TONAL
// ---------------------------------------------------------------------------
export function createGoldenTonalExperiment(maxBatch: number = 16): LabExperimentPlan {
  const base: DitherConfig = {
    ...getNeutralConfig(),
    algorithm: 'atkinson',
    colorMode: 'tonal',
    tonalMapping: {
      enabled: true,
      inkColor: '#D4AF37',       // Metallic Gold
      bgColor: '#0A0A0A',        // Deep Black canvas
      highlights: '#FFF2B2',     // Pale gold / warm highlight
      midtones: '#D4AF37',       // Classic gold
      shadows: '#3D2F0A',        // Dark bronze shadow
      highlightThreshold: 192,
      shadowThreshold: 64,
    },
    adjustments: {
      ...getNeutralConfig().adjustments,
      contrast: 20,
      gamma: 0.95,
      sharpenStrength: 35,
    },
  };

  // 1. Tonal response curve (Gamma variation)
  const gammaVariants = generateLinearSweep(
    base,
    'adjustments.gamma',
    'Curva Gamma (Tonal)',
    [0.75, 0.90, 1.0, 1.15, 1.30],
    'gold-gamma'
  );

  // 2. Threshold variations for Highlights & Shadows
  const thresholdDims: ParameterDimension[] = [
    { path: 'tonalMapping.highlightThreshold', label: 'Umbral Luces', values: [160, 192, 220] },
    { path: 'tonalMapping.shadowThreshold', label: 'Umbral Sombras', values: [48, 64, 96] },
  ];
  const thresholdVariants = generateGridSweep(base, thresholdDims, 6, 'gold-thresh');

  // 3. Gold ink palette nuances
  const goldPaletteVariants: LabVariantSpec[] = [
    {
      id: 'gold-warm-amber',
      name: 'Oro Ámbar Cálido',
      description: 'Tinta oro rojiza / ámbar (#E5A93C) sobre negro (#0F0D0A)',
      changedParams: { 'tonalMapping.inkColor': '#E5A93C', 'tonalMapping.highlights': '#FFE099' },
      config: {
        ...base,
        tonalMapping: {
          ...base.tonalMapping!,
          inkColor: '#E5A93C',
          highlights: '#FFE099',
          midtones: '#E5A93C',
          shadows: '#402B05',
        },
      },
    },
    {
      id: 'gold-champagne-light',
      name: 'Oro Champagne Metálico',
      description: 'Tono claro y brillante (#F3E5AB) con mayor rango dinámico en luces',
      changedParams: { 'tonalMapping.inkColor': '#F3E5AB' },
      config: {
        ...base,
        tonalMapping: {
          ...base.tonalMapping!,
          inkColor: '#F3E5AB',
          highlights: '#FFFFFF',
          midtones: '#F3E5AB',
          shadows: '#332E1C',
        },
      },
    },
    {
      id: 'gold-halftone-dot',
      name: 'Semitono Halftone Dot Dorado',
      description: 'Tramado circular con modulación de tinta dorada',
      changedParams: { algorithm: 'halftone-dot', 'halftoneConfig.frequency': 20 },
      config: {
        ...base,
        algorithm: 'halftone-dot',
        halftoneConfig: {
          type: 'dot',
          frequency: 20,
          angle: 45,
          intensity: 1.1,
        },
      },
    },
  ];

  const combined = [...gammaVariants, ...thresholdVariants, ...goldPaletteVariants];
  const uniqueVariants = filterUniqueVariants(combined).slice(0, maxBatch);

  return {
    id: 'EXP-02-GOLDEN-TONAL',
    name: 'Experimento 02 — Golden Tonal',
    category: 'golden-tonal',
    description: 'Exploración de respuesta tonal cálida y metálica con tinta oro sobre fondo negro, preservando medios tonos y detalles profundos.',
    hypothesis: 'Curvas con ligera compresión en bajas luces (gamma 0.90-0.95) y umbral de sombra en 64 retienen mayor relieve metálico sin empastar los negros.',
    baseConfig: base,
    variants: uniqueVariants,
    totalVariants: uniqueVariants.length,
  };
}

// ---------------------------------------------------------------------------
// TEMPLATE 3: EXPERIMENTO 03 — RETRO MULTICOLOR
// ---------------------------------------------------------------------------
export function createRetroMulticolorExperiment(maxBatch: number = 18): LabExperimentPlan {
  const base: DitherConfig = {
    ...getNeutralConfig(),
    algorithm: 'bayer-4x4',
    levels: 4,
    colorMode: 'indexed',
    paletteId: 'gameboy-classic',
    adjustments: {
      ...getNeutralConfig().adjustments,
      contrast: 15,
      gamma: 1.0,
    },
  };

  const variants: LabVariantSpec[] = [
    // 3 & 4 Colors (GameBoy & CGA)
    {
      id: 'cga-bayer-4x4',
      name: 'CGA Mode 1 (Bayer 4x4, 4 Colores)',
      description: 'Negro, Cian, Magenta, Blanco con matriz clásica 4x4',
      changedParams: { paletteId: 'cga-mode1', algorithm: 'bayer-4x4' },
      config: { ...base, paletteId: 'cga-mode1', algorithm: 'bayer-4x4' },
    },
    {
      id: 'cga-floyd-steinberg',
      name: 'CGA Mode 1 (Floyd-Steinberg, 4 Colores)',
      description: 'Difusión de error suave sobre paleta CGA de 4 colores',
      changedParams: { paletteId: 'cga-mode1', algorithm: 'floyd-steinberg' },
      config: { ...base, paletteId: 'cga-mode1', algorithm: 'floyd-steinberg' },
    },
    {
      id: 'gameboy-bayer-8x8',
      name: 'Game Boy (Bayer 8x8, 4 Tonos)',
      description: 'Verde DMG clásico con trama ordenada 8x8',
      changedParams: { paletteId: 'gameboy-classic', algorithm: 'bayer-8x8' },
      config: { ...base, paletteId: 'gameboy-classic', algorithm: 'bayer-8x8' },
    },
    {
      id: 'cyberpunk-atkinson',
      name: 'Cyberpunk Neon (Atkinson, Paleta Dual)',
      description: 'Atkinson con contraste acentuado y colores contrastantes',
      changedParams: { paletteId: 'cyberpunk-neon', algorithm: 'atkinson' },
      config: { ...base, paletteId: 'cyberpunk-neon', algorithm: 'atkinson' },
    },
    // 8 Colors (Pastel / Retro PC)
    {
      id: 'pastel-bayer-4x4',
      name: 'Retro Pastel (Bayer 4x4, 8 Colores)',
      description: 'Paleta pastel de 8 colores con tramado ordenado',
      changedParams: { paletteId: 'pastel-dream', algorithm: 'bayer-4x4', levels: 8 },
      config: { ...base, paletteId: 'pastel-dream', algorithm: 'bayer-4x4', levels: 8 },
    },
    {
      id: 'pastel-floyd-steinberg',
      name: 'Retro Pastel (Floyd-Steinberg, 8 Colores)',
      description: 'Gradación suave en 8 colores pastel',
      changedParams: { paletteId: 'pastel-dream', algorithm: 'floyd-steinberg', levels: 8 },
      config: { ...base, paletteId: 'pastel-dream', algorithm: 'floyd-steinberg', levels: 8 },
    },
    // 16 Colors (Amber CRT & Quantized)
    {
      id: 'amber-bayer-16x16',
      name: 'Ámbar CRT (Bayer 16x16, 8-16 Tonos)',
      description: 'Matriz fina de 16x16 sobre fósforo ámbar',
      changedParams: { paletteId: 'amber-crt', algorithm: 'bayer-16x16', levels: 8 },
      config: { ...base, paletteId: 'amber-crt', algorithm: 'bayer-16x16', levels: 8 },
    },
    // Halftone with Color Modes
    {
      id: 'halftone-dot-cga',
      name: 'Halftone Dot con Paleta CGA',
      description: 'Semitono analógico cuantizado a paleta retro de 4 colores',
      changedParams: { algorithm: 'halftone-dot', paletteId: 'cga-mode1' },
      config: {
        ...base,
        algorithm: 'halftone-dot',
        paletteId: 'cga-mode1',
        halftoneConfig: { type: 'dot', frequency: 16, angle: 45, intensity: 1.0 },
      },
    },
  ];

  const uniqueVariants = filterUniqueVariants(variants).slice(0, maxBatch);

  return {
    id: 'EXP-03-RETRO-MULTICOLOR',
    name: 'Experimento 03 — Retro Multicolor',
    category: 'retro-multicolor',
    description: 'Investigación de cuantización cromática y dispersión espacial en paletas de 3, 4, 8 y 16 colores sin depender de modelos CMYK.',
    hypothesis: 'La difusión Floyd-Steinberg optimiza la gradación continua entre colores complementarios, mientras Bayer 4x4 y 8x8 producen texturas más fieles al hardware arcade de los 80.',
    baseConfig: base,
    variants: uniqueVariants,
    totalVariants: uniqueVariants.length,
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function filterUniqueVariants(variants: LabVariantSpec[]): LabVariantSpec[] {
  const seen = new Set<string>();
  const result: LabVariantSpec[] = [];
  for (const v of variants) {
    const fp = computeConfigFingerprint(v.config);
    if (!seen.has(fp)) {
      seen.add(fp);
      result.push(v);
    }
  }
  return result;
}
