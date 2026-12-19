/**
 * DitherStudio core type definitions
 */

export type DitherAlgorithm =
  | 'floyd-steinberg'
  | 'atkinson'
  | 'jarvis-judice-ninke'
  | 'burkes'
  | 'stucki'
  | 'sierra'
  | 'sierra-2'
  | 'sierra-lite'
  | 'stevenson-arce'
  | 'ascii'
  | 'crt-scanline'
  | 'fm-contour'
  | 'print-ink'
  | 'bayer-2x2'
  | 'bayer-4x4'
  | 'bayer-8x8'
  | 'bayer-16x16'
  | 'threshold'
  | 'halftone-dot'
  | 'halftone-line'
  | 'halftone-clustered'
  | 'halftone-cross-hatch'
  | 'halftone-stochastic'
  | 'halftone-xerox-grain'
  | 'halftone-rosette'
<<<<<<< HEAD
  | 'golden-tonal';

=======
  | 'bitmap-bars'
  | 'golden-tonal';

export interface BitmapBarsConfig {
  spacing: number;
  thickness: number;
  angle: number;
  contrast: number;
  threshold: number;
  style: 'parallel' | 'cross';
  invert: boolean;
}

>>>>>>> d1c9028 (Preparar release 0.1.2)
export type HalftoneType =
  | 'dot'
  | 'line'
  | 'clustered-dot'
  | 'cross-hatch'
  | 'stochastic'
  | 'xerox-grain'
  | 'rosette';

export type AsciiStyle = 'classic' | 'edge' | 'blocks' | 'digits' | 'symbols' | 'custom';

export interface AsciiConfig {
  style: AsciiStyle;
  cellSize: number;
  edges: boolean;
  weight: number;
  invert: boolean;
  inkColor: string;
  backgroundColor: string;
  customText: string;
<<<<<<< HEAD
=======
  dither?: boolean;
>>>>>>> d1c9028 (Preparar release 0.1.2)
}

export type HalftoneDotShape = 'circle' | 'ellipse';

export interface HalftoneConfig {
  type: HalftoneType;
  frequency: number;          // Legacy cell spacing in pixels
  angle: number;              // Screen rotation angle in degrees (e.g. 0, 22.5, 45, default 45)
  intensity: number;          // Scale / dot gain multiplier (0.1 to 2.0, default 1.0)
  documentDpi?: number;       // Document pixel density for print geometry
  screenLpi?: number;         // Screen lines per inch
  dotDiameterMm?: number;     // Maximum printed dot diameter
  dotGain?: number;           // Additional ink area in percent
  jitter?: number;            // Deterministic screen displacement in percent of a cell
  seed?: number;              // Stable seed for stochastic screens
  dotShape?: HalftoneDotShape; // 'circle' | 'ellipse' (default 'circle')
  aspectRatio?: number;       // Ellipse aspect ratio a/b (0.2 to 5.0, default 1.0)
  minRadius?: number;         // Normalized minimum radius relative to cell size [0.0, 0.5], default 0.0
  maxRadius?: number;         // Normalized maximum radius relative to cell size [0.1, 0.7071], default 0.7071
  phase?: number;             // Phase offset in pixels (default 0)
}

export type ColorMode = 'mono' | 'tonal' | 'indexed' | 'rgb' | 'one-color';

export type AlphaModeType = 'preserve' | 'opaque' | 'mask';

export interface AlphaConfig {
  mode: AlphaModeType;
  threshold: number; // 0..255 for mask mode
}

export type LuminanceModel = 'bt601' | 'bt709';

export interface PreprocessingAdjustments {
  brightness: number; // -100 to 100
  contrast: number;   // -100 to 100
  gamma: number;      // 0.2 to 3.0, default 1.0
  invert: boolean;
<<<<<<< HEAD
=======
  // Tonal & Color Pre-filters
  exposure?: number;    // -2.0 to 2.0 EV, default 0
  shadows?: number;     // -100 to 100, default 0
  highlights?: number;  // -100 to 100, default 0
  saturation?: number;  // -100 to 100, default 0
  temperature?: number; // -100 to 100, default 0
  posterize?: number;   // 0 (off) or 2..16 levels, default 0
>>>>>>> d1c9028 (Preparar release 0.1.2)
  // Phase 1 — DPI & Resampling
  inputDpi: number;                                // 72 to 1200, default 150 (neutral = no resample)
  resampleMethod: 'nearest' | 'bilinear' | 'preserve-details'; // default 'nearest'
  // Phase 2 — Image Effects
  sharpenStrength: number; // 0 to 200, default 0 (neutral = 0)
  sharpenRadius: number;   // 0.5 to 3.0, default 1.0
  noise: number;           // 0 to 100, default 0
  denoise: number;         // 0 to 100, default 0
  blur: number;            // 0 to 10.0, default 0
}

// Phase 3 — Tonal Mapping
export interface TonalMapping {
  enabled: boolean;
  inkColor: string;           // hex color for 1-color mode ink (default '#000000')
  bgColor: string;            // hex color for background (default '#ffffff')
  highlights: string;         // hex color for highlights (default '#ffffff')
  midtones: string;           // hex color for midtones (default '#888888')
  shadows: string;            // hex color for shadows (default '#000000')
  highlightThreshold: number; // 0-255, default 192
  shadowThreshold: number;    // 0-255, default 64
}

export type GoldenTonalMode = 'continuous' | 'discrete';

export interface GoldenTonalConfig {
  mode: GoldenTonalMode;
  gamma: number;
  contrast: number;
  inkDensity: number;
  shadowDepth: number;
  highlightIntensity: number;
  metallicResponse: number;
  transitionWidth: number;
}

export interface ColorPalette {
  id: string;
  name: string;
  category: 'monochrome' | 'retro' | 'artistic' | 'custom';
  colors: [number, number, number][]; // RGB values
}

export interface DitherConfig {
  algorithm: DitherAlgorithm;
  levels: number; // 2..256
  colorMode: ColorMode;
  paletteId?: string;
  customPalette?: [number, number, number][];
  alphaConfig: AlphaConfig;
  luminanceModel: LuminanceModel;
  adjustments: PreprocessingAdjustments;
  patternScale?: number; // 1, 2, 3, 4, 6, 8 (default 1)
  asciiConfig?: AsciiConfig;
  halftoneConfig?: HalftoneConfig;
<<<<<<< HEAD
=======
  bitmapBarsConfig?: BitmapBarsConfig;
>>>>>>> d1c9028 (Preparar release 0.1.2)
  goldenTonalConfig?: GoldenTonalConfig;
  diffusionStrength?: number;
  serpentine?: boolean;
  seed?: number;
  tonalMapping?: TonalMapping; // Phase 3 — optional post-processing tonal mapping
}

export interface Preset {
  id: string;
  name: string;
  description: string;
  isBuiltin: boolean;
  createdAt: number;
  config: DitherConfig;
}

export interface HistoryItem {
  id: string;
  label: string;
  timestamp: number;
  config: DitherConfig;
}

export interface ExportSettings {
  format: 'png' | 'jpeg' | 'webp' | 'tiff';
  exportLayers: boolean;
  quality: number; // 0.1 to 1.0
  scale: number;   // 0.25, 0.5, 1, 2, 4, 8
  customWidth: number;
  customHeight: number;
  keepAspectRatio: boolean;
  useCustomDimensions: boolean;
}

export interface EngineStats {
  durationMs: number;
  backend: 'rust-native' | 'web-worker';
  width: number;
  height: number;
  algorithm: string;
}

export interface AppError {
  id: string;
  message: string;
  timestamp: number;
  type: 'error' | 'warning' | 'info';
}
