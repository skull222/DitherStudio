import React, { useState } from 'react';
import {
  Sliders,
  Layers,
  Palette,
  Sun,
  Shield,
  Eye,
  RefreshCw,
  Grid,
  Circle,
  Search,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  DitherConfig,
  DitherAlgorithm,
  ColorMode,
  AlphaModeType,
  LuminanceModel,
  HalftoneConfig,
  HalftoneDotShape,
  HalftoneType,
<<<<<<< HEAD
=======
  BitmapBarsConfig,
>>>>>>> d1c9028 (Preparar release 0.1.2)
  GoldenTonalConfig,
  AsciiConfig,
} from '../types';
import { DEFAULT_ASCII_CONFIG } from '../engine/ascii-config';
import {
  DEFAULT_DOCUMENT_DPI,
  DEFAULT_SCREEN_LPI,
  getHalftonePrintGeometry,
  resolveHalftoneUiConfig,
} from '../engine/print-geometry';
import {
  BUILTIN_PALETTES,
  generateMultiStopGradientPalette,
  parseHexColor,
  parseHexPalette,
  resolveEffectivePalette,
  extractColorsFromImageData,
} from '../engine/palettes';

interface SidebarProps {
  config: DitherConfig;
  originalImage: ImageData | null;
  onChangeConfig: (updater: Partial<DitherConfig> | ((prev: DitherConfig) => DitherConfig), label?: string) => void;
  onResetAdjustments: () => void;
}

<<<<<<< HEAD
const ALGORITHMS: { id: DitherAlgorithm; name: string; group: 'Diffusion' | 'Ordered' | 'Binary' | 'Halftone' | 'Golden' }[] = [
=======
const ALGORITHMS: { id: DitherAlgorithm; name: string; group: 'Diffusion' | 'Ordered' | 'Binary' | 'Halftone' | 'Bitmap' | 'Golden' }[] = [
>>>>>>> d1c9028 (Preparar release 0.1.2)
  { id: 'floyd-steinberg', name: 'Floyd–Steinberg', group: 'Diffusion' },
  { id: 'atkinson', name: 'Atkinson (MacPaint)', group: 'Diffusion' },
  { id: 'jarvis-judice-ninke', name: 'Jarvis–Judice–Ninke', group: 'Diffusion' },
  { id: 'burkes', name: 'Burkes', group: 'Diffusion' },
  { id: 'stucki', name: 'Stucki', group: 'Diffusion' },
  { id: 'sierra', name: 'Sierra 3-row', group: 'Diffusion' },
  { id: 'sierra-2', name: 'Sierra 2-row', group: 'Diffusion' },
  { id: 'sierra-lite', name: 'Sierra Lite', group: 'Diffusion' },
  { id: 'stevenson-arce', name: 'Stevenson–Arce', group: 'Diffusion' },
  { id: 'ascii', name: 'ASCII / Terminal', group: 'Binary' },
  { id: 'crt-scanline', name: 'CRT Scanlines', group: 'Binary' },
  { id: 'fm-contour', name: 'FM Contour', group: 'Binary' },
  { id: 'print-ink', name: 'Print Ink / Bleed', group: 'Binary' },
  { id: 'bayer-2x2', name: 'Bayer 2×2 (Grueso)', group: 'Ordered' },
  { id: 'bayer-4x4', name: 'Bayer 4×4 (Medio)', group: 'Ordered' },
  { id: 'bayer-8x8', name: 'Bayer 8×8 (Estándar)', group: 'Ordered' },
  { id: 'bayer-16x16', name: 'Bayer 16×16 (Fino)', group: 'Ordered' },
  { id: 'threshold', name: 'Threshold (Directo)', group: 'Binary' },
  { id: 'halftone-dot', name: 'Punto (Dot)', group: 'Halftone' },
  { id: 'halftone-line', name: 'Línea (Line)', group: 'Halftone' },
  { id: 'halftone-clustered', name: 'Punto Agrupado', group: 'Halftone' },
  { id: 'halftone-cross-hatch', name: 'Cross-hatch', group: 'Halftone' },
  { id: 'halftone-stochastic', name: 'Stochastic / FM', group: 'Halftone' },
  { id: 'halftone-xerox-grain', name: 'Xerox Grain', group: 'Halftone' },
  { id: 'halftone-rosette', name: 'Rosette', group: 'Halftone' },
<<<<<<< HEAD
  { id: 'golden-tonal', name: 'Golden Tonal', group: 'Golden' },
];

=======
  { id: 'bitmap-bars', name: 'Bitmap — Barras', group: 'Bitmap' },
  { id: 'golden-tonal', name: 'Golden Tonal', group: 'Golden' },
];

const DEFAULT_BITMAP_BARS_CONFIG: BitmapBarsConfig = {
  spacing: 8,
  thickness: 0.12,
  angle: 0,
  contrast: 1,
  threshold: 128,
  style: 'parallel',
  invert: false,
};

>>>>>>> d1c9028 (Preparar release 0.1.2)
const DEFAULT_GOLDEN_CONFIG: GoldenTonalConfig = {
  mode: 'continuous',
  gamma: 1,
  contrast: 1,
  inkDensity: 1,
  shadowDepth: 0.08,
  highlightIntensity: 1,
  metallicResponse: 1,
  transitionWidth: 0.04,
};

const HALFTONE_TYPE_BY_ALGORITHM: Partial<Record<DitherAlgorithm, HalftoneType>> = {
  'halftone-dot': 'dot',
  'halftone-line': 'line',
  'halftone-clustered': 'clustered-dot',
  'halftone-cross-hatch': 'cross-hatch',
  'halftone-stochastic': 'stochastic',
  'halftone-xerox-grain': 'xerox-grain',
  'halftone-rosette': 'rosette',
};

const PALETTE_FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'retro', label: 'Retro' },
  { id: 'artistic', label: 'Artísticas' },
  { id: 'monochrome', label: 'Mono' },
] as const;

export const Sidebar: React.FC<SidebarProps> = ({
  config,
  originalImage,
  onChangeConfig,
  onResetAdjustments,
}) => {
  const [hexColors, setHexColors] = useState('#000000, #ffffff');
  const [gradientStops, setGradientStops] = useState<[number, number, number][]>([
    [0, 0, 0],
    [255, 255, 255],
  ]);
  const [gradientSteps, setGradientSteps] = useState(4);
  const [paletteError, setPaletteError] = useState('');
  const [paletteSearch, setPaletteSearch] = useState('');
  const [paletteFilter, setPaletteFilter] = useState<(typeof PALETTE_FILTERS)[number]['id']>('all');
  const [extractionCount, setExtractionCount] = useState(8);
<<<<<<< HEAD
=======
  const [filterTab, setFilterTab] = useState<'tone' | 'color' | 'effects' | 'dpi'>('tone');
>>>>>>> d1c9028 (Preparar release 0.1.2)
  const asciiConfig = { ...DEFAULT_ASCII_CONFIG, ...config.asciiConfig };

  const handleAlgorithmChange = (algo: DitherAlgorithm) => {
    const halftoneType = HALFTONE_TYPE_BY_ALGORITHM[algo];
    onChangeConfig(
      (prev) => ({
        ...prev,
        algorithm: algo,
        goldenTonalConfig: algo === 'golden-tonal'
          ? { ...DEFAULT_GOLDEN_CONFIG, ...prev.goldenTonalConfig }
          : prev.goldenTonalConfig,
        halftoneConfig: halftoneType
          ? {
              ...resolveHalftoneUiConfig(prev.halftoneConfig),
              type: halftoneType,
              maxRadius: algo === 'halftone-line'
                ? Math.min(prev.halftoneConfig?.maxRadius ?? 0.5, 0.5)
                : (prev.halftoneConfig?.maxRadius ?? 0.7071),
            }
          : prev.halftoneConfig,
      }),
      `Algoritmo: ${algo}`
    );
  };

  const handleLevelsChange = (levels: number) => {
    onChangeConfig({ levels }, `Niveles: ${levels}`);
  };

  const handlePatternScaleChange = (scale: number) => {
    onChangeConfig({ patternScale: scale }, `Escala de celda: ${scale}x`);
  };

  const handleAsciiConfigChange = (partial: Partial<AsciiConfig>, label?: string) => {
    onChangeConfig((prev) => ({
      ...prev,
      asciiConfig: { ...DEFAULT_ASCII_CONFIG, ...prev.asciiConfig, ...partial },
    }), label);
  };

  const handleColorModeChange = (mode: ColorMode) => {
    onChangeConfig(
      (prev) => ({
        ...prev,
        colorMode: mode,
        paletteId: mode === 'indexed' && !prev.paletteId ? BUILTIN_PALETTES[1].id : prev.paletteId,
      }),
      `Modo color: ${mode}`
    );
  };

  const handlePaletteSelect = (paletteId: string) => {
    onChangeConfig({ paletteId, customPalette: undefined, colorMode: 'indexed' }, `Paleta: ${paletteId}`);
    setPaletteError('');
  };

  const applyCustomPalette = (colors: [number, number, number][], label: string) => {
    onChangeConfig(
      { paletteId: undefined, customPalette: colors, colorMode: 'indexed' },
      label
    );
    setPaletteError('');
  };

  const handleImportPalette = () => {
    try {
      applyCustomPalette(parseHexPalette(hexColors), 'Paleta personalizada');
    } catch (error) {
      setPaletteError(error instanceof Error ? error.message : 'No se pudo importar la paleta.');
    }
  };

  const handlePaletteFile = async (file?: File) => {
    if (!file) return;
    try {
      const contents = await file.text();
      setHexColors(contents);
      applyCustomPalette(parseHexPalette(contents), `Paleta: ${file.name}`);
    } catch (error) {
      setPaletteError(error instanceof Error ? error.message : 'No se pudo leer el archivo.');
    }
  };

  const handleExtractPalette = () => {
    if (!originalImage) {
      setPaletteError('Carga una imagen antes de extraer una paleta.');
      return;
    }
    try {
      applyCustomPalette(
        extractColorsFromImageData(originalImage, extractionCount),
        `Paleta extraída (${extractionCount} colores)`,
      );
    } catch (error) {
      setPaletteError(error instanceof Error ? error.message : 'No se pudo extraer la paleta.');
    }
  };

  const handleGenerateGradient = () => {
    try {
      applyCustomPalette(
        generateMultiStopGradientPalette(gradientStops, gradientSteps),
        'Gradiente personalizado'
      );
    } catch (error) {
      setPaletteError(error instanceof Error ? error.message : 'No se pudo generar el gradiente.');
    }
  };

  const updateGradientStop = (index: number, color: [number, number, number]) => {
    setGradientStops((stops) => stops.map((stop, stopIndex) => (
      stopIndex === index ? color : stop
    )));
    setPaletteError('');
  };

  const addGradientStop = () => {
    setGradientStops((stops) => {
      const insertAt = Math.ceil(stops.length / 2);
      const before = stops[insertAt - 1];
      const after = stops[insertAt];
      const midpoint = before.map((channel, index) =>
        Math.round((channel + after[index]) / 2)
      ) as [number, number, number];
      return [...stops.slice(0, insertAt), midpoint, ...stops.slice(insertAt)];
    });
  };

  const removeGradientStop = (index: number) => {
    setGradientStops((stops) => stops.length > 2
      ? stops.filter((_, stopIndex) => stopIndex !== index)
      : stops);
  };

  const handleAlphaModeChange = (mode: AlphaModeType) => {
    onChangeConfig(
      (prev) => ({
        ...prev,
        alphaConfig: { ...prev.alphaConfig, mode },
      }),
      `Canal Alfa: ${mode}`
    );
  };

  const handleAlphaThreshold = (threshold: number) => {
    onChangeConfig(
      (prev) => ({
        ...prev,
        alphaConfig: { ...prev.alphaConfig, threshold },
      }),
      `Umbral Alfa: ${threshold}`
    );
  };

  const handleLuminanceChange = (model: LuminanceModel) => {
    onChangeConfig({ luminanceModel: model }, `Modelo Luminancia: ${model}`);
  };

<<<<<<< HEAD
  const handleAdjustmentChange = (key: keyof DitherConfig['adjustments'], val: number | boolean) => {
=======
  const handleAdjustmentChange = <K extends keyof DitherConfig['adjustments']>(
    key: K,
    val: DitherConfig['adjustments'][K]
  ) => {
>>>>>>> d1c9028 (Preparar release 0.1.2)
    onChangeConfig((prev) => ({
      ...prev,
      adjustments: {
        ...prev.adjustments,
        [key]: val,
      },
    }));
  };

  const handleAdjustmentCommit = (name: string) => {
    // Commit to history after slider release
    onChangeConfig((prev) => prev, `Ajuste: ${name}`);
  };

  const goldenConfig = { ...DEFAULT_GOLDEN_CONFIG, ...config.goldenTonalConfig };
  const showsLevelsControl = config.algorithm === 'ascii'
    || (config.algorithm !== 'golden-tonal'
      && !(config.colorMode === 'indexed' && (resolveEffectivePalette(config)?.length ?? 0) > 0));
  const handleGoldenConfigChange = (partial: Partial<GoldenTonalConfig>) => {
    onChangeConfig((prev) => ({
      ...prev,
      goldenTonalConfig: { ...DEFAULT_GOLDEN_CONFIG, ...prev.goldenTonalConfig, ...partial },
    }));
  };

<<<<<<< HEAD
=======
  const bitmapBarsConfig = { ...DEFAULT_BITMAP_BARS_CONFIG, ...config.bitmapBarsConfig };
  const handleBitmapBarsConfigChange = (partial: Partial<BitmapBarsConfig>, label?: string) => {
    onChangeConfig((prev) => ({
      ...prev,
      bitmapBarsConfig: {
        ...DEFAULT_BITMAP_BARS_CONFIG,
        ...prev.bitmapBarsConfig,
        ...partial,
      },
    }), label);
  };

>>>>>>> d1c9028 (Preparar release 0.1.2)
  // ── Halftone helpers ───────────────────────────────────────────────────────

  /** Merge a partial update into the current halftoneConfig, falling back to defaults. */
  const handleHalftoneConfigChange = (partial: Partial<HalftoneConfig>) => {
    onChangeConfig((prev) => {
      const merged = { ...resolveHalftoneUiConfig(prev.halftoneConfig), ...partial };
      const documentDpi = merged.documentDpi ?? DEFAULT_DOCUMENT_DPI;
      const screenLpi = merged.screenLpi ?? DEFAULT_SCREEN_LPI;
      return {
        ...prev,
        halftoneConfig: {
          ...merged,
          documentDpi,
          screenLpi,
          frequency: documentDpi / screenLpi,
        },
      };
    }, `Halftone: ${Object.keys(partial).join(', ')}`);
  };

  const isHalftone = config.algorithm.startsWith('halftone-');
  /** Active halftone config with fallback defaults */
  const htConfig = resolveHalftoneUiConfig(config.halftoneConfig);
  /** Sync halftone type to selected algorithm */
  const htType = HALFTONE_TYPE_BY_ALGORITHM[config.algorithm] ?? 'dot';
  const maxRadiusForPrintGeometry = ['line', 'cross-hatch', 'stochastic', 'xerox-grain'].includes(htType)
    ? 0.5
    : (htConfig.maxRadius ?? 0.7071);
  const printGeometry = getHalftonePrintGeometry(htConfig, maxRadiusForPrintGeometry);
  const maxPointDiameterMm = printGeometry.maxDotDiameterMm * (htType === 'xerox-grain' ? 0.65 : 1);
  const filteredPalettes = BUILTIN_PALETTES.filter((palette) => {
    const matchesFilter = paletteFilter === 'all' || palette.category === paletteFilter;
    const matchesSearch = palette.name.toLowerCase().includes(paletteSearch.trim().toLowerCase());
    return matchesFilter && matchesSearch;
  });
  const selectedPalette = resolveEffectivePalette(config);
  const selectedPaletteName = config.customPalette?.length
    ? `Personalizada · ${config.customPalette.length} colores`
    : BUILTIN_PALETTES.find((palette) => palette.id === config.paletteId)?.name;

  return (
    <aside className="ds-sidebar">
      <div className="ds-sidebar-scroll">
        {/* Section 1: Algoritmo de Tramado */}
        <div className="ds-section">
          <div className="ds-section-header">
            <Layers size={16} className="ds-accent-icon" />
            <h3>Algoritmo de Tramado</h3>
          </div>

          <div className="ds-algo-grid">
            {ALGORITHMS.map((algo) => {
              const active = config.algorithm === algo.id;
              return (
                <button
                  key={algo.id}
                  className={`ds-algo-card ${active ? 'active' : ''}`}
                  onClick={() => handleAlgorithmChange(algo.id)}
                >
                  <div className="ds-algo-card-top">
                    <span className="ds-algo-name">{algo.name}</span>
                    <span className="ds-algo-group">{algo.group}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {['floyd-steinberg', 'atkinson', 'jarvis-judice-ninke', 'burkes', 'stucki', 'sierra', 'sierra-2', 'sierra-lite', 'stevenson-arce'].includes(config.algorithm) && (
            <div className="ds-control-block">
              <div className="ds-slider-row">
                <span className="ds-slider-label">Fuerza de difusión</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={config.diffusionStrength ?? 1}
                  onChange={(event) => onChangeConfig({ diffusionStrength: Number(event.target.value) }, 'Fuerza de difusión')}
                  className="ds-range"
                />
                <span className="ds-val-box">{Math.round((config.diffusionStrength ?? 1) * 100)}%</span>
              </div>
              <label className="ds-checkbox-row">
                <input
                  type="checkbox"
                  checked={config.serpentine ?? false}
                  onChange={(event) => onChangeConfig({ serpentine: event.target.checked }, 'Barrido serpentina')}
                />
                Barrido serpentina
              </label>
              <label className="ds-field-label">
                Semilla
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={config.seed ?? 0}
                  onChange={(event) => onChangeConfig({ seed: Math.max(0, Math.trunc(Number(event.target.value) || 0)) }, 'Semilla')}
                />
              </label>
            </div>
          )}
        </div>

<<<<<<< HEAD
=======
        {config.algorithm === 'bitmap-bars' && (
          <div className="ds-section">
            <div className="ds-section-header">
              <Grid size={16} className="ds-accent-icon" />
              <h3>Bitmap de barras</h3>
              <button
                type="button"
                className="ds-btn-icon"
                onClick={() => handleBitmapBarsConfigChange(DEFAULT_BITMAP_BARS_CONFIG, 'Bitmap: restablecer valores')}
                aria-label="Restablecer bitmap de barras"
                title="Restablecer valores"
              >
                <RefreshCw size={14} />
              </button>
            </div>
            <div className="ds-control-block">
              <div className="ds-section-subheader">Orientación</div>
              <div className="ds-tab-pills">
                {([
                  { label: 'Horizontal', angle: 0, style: 'parallel' },
                  { label: 'Diagonal', angle: 45, style: 'parallel' },
                  { label: 'Vertical', angle: 90, style: 'parallel' },
                  { label: 'Cruce', angle: 45, style: 'cross' },
                ] as const).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className={`ds-tab-pill ${
                      bitmapBarsConfig.angle === preset.angle
                      && bitmapBarsConfig.style === preset.style ? 'active' : ''
                    }`}
                    onClick={() => handleBitmapBarsConfigChange({
                      angle: preset.angle,
                      style: preset.style,
                    }, `Bitmap: ${preset.label.toLowerCase()}`)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              {([
                ['spacing', 'Espaciado', 2, 32, 1, 'px'],
                ['thickness', 'Grosor mínimo', 0, 0.8, 0.01, ''],
                ['angle', 'Ángulo', 0, 180, 1, '°'],
                ['contrast', 'Contraste', 0.1, 2.5, 0.05, ''],
                ['threshold', 'Umbral tonal', 0, 255, 1, ''],
              ] as const).map(([key, label, min, max, step, unit]) => (
                <div className="ds-slider-row" key={key}>
                  <span className="ds-slider-label">{label}</span>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={bitmapBarsConfig[key]}
                    onChange={(event) => handleBitmapBarsConfigChange({
                      [key]: Number(event.target.value),
                    })}
                    onMouseUp={() => onChangeConfig((prev) => prev, `Bitmap: ${label}`)}
                    onKeyUp={() => onChangeConfig((prev) => prev, `Bitmap: ${label}`)}
                    className="ds-range"
                    aria-label={label}
                  />
                  <span className="ds-val-box">
                    {key === 'thickness'
                      ? `${Math.round(bitmapBarsConfig[key] * 100)}%`
                      : `${bitmapBarsConfig[key]}${unit}`}
                  </span>
                </div>
              ))}
              <label className="ds-checkbox-row">
                <input
                  type="checkbox"
                  checked={bitmapBarsConfig.invert}
                  onChange={(event) => handleBitmapBarsConfigChange(
                    { invert: event.target.checked },
                    'Bitmap: invertir tonos',
                  )}
                />
                Invertir tonos
              </label>
            </div>
          </div>
        )}

>>>>>>> d1c9028 (Preparar release 0.1.2)
        {config.algorithm !== 'ascii' && (
        <div className="ds-section">
          <div className="ds-section-header">
            <Grid size={16} className="ds-accent-icon" />
            <h3>Escala de Celda / Trama</h3>
            <span className="ds-badge-val">{config.patternScale || 1}x</span>
          </div>

          <div className="ds-control-block">
            <div className="ds-quick-pills">
              {[1, 2, 3, 4, 6, 8].map((scale) => (
                <button
                  key={scale}
                  className={`ds-pill-btn ${(config.patternScale || 1) === scale ? 'active' : ''}`}
                  onClick={() => handlePatternScaleChange(scale)}
                >
                  {scale}x
                </button>
              ))}
            </div>
          </div>
        </div>
        )}

        {config.algorithm === 'ascii' && (
          <div className="ds-section ds-ascii-config">
            <div className="ds-section-header">
              <Grid size={16} className="ds-accent-icon" />
              <h3>Configuración ASCII</h3>
              <span className="ds-badge-val">{asciiConfig.cellSize}px</span>
            </div>

            <div className="ds-control-block">
              <label className="ds-field-label">
                Estilo
                <select
                  className="ds-input"
                  value={asciiConfig.style}
                  onChange={(event) => handleAsciiConfigChange(
                    { style: event.target.value as AsciiConfig['style'] },
                    'Estilo ASCII'
                  )}
                >
                  <option value="classic">ASCII clásico</option>
                  <option value="edge">Edge ASCII</option>
                  <option value="blocks">Bloques</option>
                  <option value="digits">Dígitos</option>
                  <option value="symbols">Símbolos</option>
                  <option value="custom">Texto personalizado</option>
                </select>
              </label>

              {asciiConfig.style === 'custom' && (
                <label className="ds-field-label">
                  Caracteres (de claro a oscuro)
                  <input
                    className="ds-input"
                    type="text"
                    maxLength={64}
                    value={asciiConfig.customText}
                    onChange={(event) => handleAsciiConfigChange(
                      { customText: event.target.value }
                    )}
                    onBlur={() => onChangeConfig((prev) => prev, 'Texto ASCII personalizado')}
                    placeholder=" .:-=+*#%@"
                  />
                </label>
              )}

              <div className="ds-slider-row">
                <span className="ds-slider-label">Tamaño celda</span>
                <input
                  type="range"
                  min="1"
                  max="16"
                  step="1"
                  value={asciiConfig.cellSize}
                  onChange={(event) => handleAsciiConfigChange(
                    { cellSize: Number(event.target.value) }
                  )}
                  onMouseUp={() => onChangeConfig((prev) => prev, 'Tamaño de celda ASCII')}
                  className="ds-range"
                />
                <span className="ds-val-box">{asciiConfig.cellSize}px</span>
              </div>

              <div className="ds-slider-row">
                <span className="ds-slider-label">Peso</span>
                <input
                  type="range"
                  min="0.25"
                  max="2"
                  step="0.05"
                  value={asciiConfig.weight}
                  onChange={(event) => handleAsciiConfigChange(
                    { weight: Number(event.target.value) }
                  )}
                  onMouseUp={() => onChangeConfig((prev) => prev, 'Peso ASCII')}
                  className="ds-range"
                />
                <span className="ds-val-box">{asciiConfig.weight.toFixed(2)}</span>
              </div>

              <label className="ds-checkbox-row">
                <input
                  type="checkbox"
                  checked={asciiConfig.edges}
                  onChange={(event) => handleAsciiConfigChange(
                    { edges: event.target.checked },
                    'Realce de bordes ASCII'
                  )}
                />
                Realzar bordes
              </label>
              <label className="ds-checkbox-row">
                <input
                  type="checkbox"
                  checked={asciiConfig.invert}
                  onChange={(event) => handleAsciiConfigChange(
                    { invert: event.target.checked },
                    'Invertir ASCII'
                  )}
                />
                Invertir luminancia
              </label>
<<<<<<< HEAD

              <div className="ds-ascii-colors">
                <label className="ds-field-label">
                  Tinta
                  <input
                    type="color"
                    value={asciiConfig.inkColor}
                    onChange={(event) => handleAsciiConfigChange(
                      { inkColor: event.target.value }
                    )}
                    onBlur={() => onChangeConfig((prev) => prev, 'Color de tinta ASCII')}
                  />
                </label>
                <label className="ds-field-label">
                  Fondo
                  <input
                    type="color"
                    value={asciiConfig.backgroundColor}
                    onChange={(event) => handleAsciiConfigChange(
                      { backgroundColor: event.target.value }
                    )}
                    onBlur={() => onChangeConfig((prev) => prev, 'Color de fondo ASCII')}
                  />
                </label>
=======
              <label className="ds-checkbox-row">
                <input
                  type="checkbox"
                  checked={Boolean(asciiConfig.dither)}
                  onChange={(event) => handleAsciiConfigChange(
                    { dither: event.target.checked },
                    'Difuminado ASCII'
                  )}
                />
                Difuminado entre celdas
              </label>

              {config.colorMode === 'indexed' ? (
                <p className="ds-palette-help">
                  Coloreado con la paleta o gradiente activo en Color y Paleta.
                </p>
              ) : config.colorMode === 'rgb' ? (
                <p className="ds-palette-help">
                  Usando el color RGB original de cada celda sobre el fondo seleccionado.
                </p>
              ) : null}

              <div className="ds-ascii-colors">
                {config.colorMode !== 'indexed' && config.colorMode !== 'rgb' && (
                  <label className="ds-field-label">
                    Tinta
                    <input
                      type="color"
                      value={asciiConfig.inkColor}
                      onChange={(event) => handleAsciiConfigChange(
                        { inkColor: event.target.value }
                      )}
                      onBlur={() => onChangeConfig((prev) => prev, 'Color de tinta ASCII')}
                    />
                  </label>
                )}
                {config.colorMode !== 'indexed' && (
                  <label className="ds-field-label">
                    Fondo
                    <input
                      type="color"
                      value={asciiConfig.backgroundColor}
                      onChange={(event) => handleAsciiConfigChange(
                        { backgroundColor: event.target.value }
                      )}
                      onBlur={() => onChangeConfig((prev) => prev, 'Color de fondo ASCII')}
                    />
                  </label>
                )}
>>>>>>> d1c9028 (Preparar release 0.1.2)
              </div>
            </div>
          </div>
        )}

        {/* Section: Semitonos — shown only when a halftone algorithm is active */}
        {isHalftone && (
          <div className="ds-section">
            <div className="ds-section-header">
              <Circle size={16} className="ds-accent-icon" />
              <h3>Impresión profesional</h3>
              <span className="ds-badge-val">{htConfig.documentDpi} PPI · {htConfig.screenLpi} LPI</span>
            </div>

            <div className="ds-control-block">
              <label className="ds-field-label">
                DPI del documento (PPI)
                <input
                  className="ds-input"
                  type="number"
                  min="72"
                  max="2400"
                  step="1"
                  value={htConfig.documentDpi}
                  onChange={(event) => {
                    const dpi = Number(event.target.value);
                    if (Number.isFinite(dpi) && dpi >= 1 && dpi <= 2400) {
                      handleHalftoneConfigChange({ documentDpi: dpi, type: htType });
                    }
                  }}
                  onBlur={() => onChangeConfig((prev) => prev, 'Impresión: DPI del documento')}
                />
              </label>

              <div className="ds-slider-row">
                <span className="ds-slider-label">LPI</span>
                <input
                  type="range"
                  min="10"
                  max="200"
                  step="1"
                  value={htConfig.screenLpi}
                  onChange={(event) => handleHalftoneConfigChange({
                    screenLpi: Number(event.target.value),
                    type: htType,
                  })}
                  onMouseUp={() => onChangeConfig((prev) => prev, 'Impresión: LPI')}
                  className="ds-range"
                />
                <span className="ds-val-box">{htConfig.screenLpi}</span>
              </div>
              <div className="ds-quick-pills">
                {[30, 40, 50, 60, 75, 85, 100, 120].map((lpi) => (
                  <button
                    key={lpi}
                    className={`ds-pill-btn ${htConfig.screenLpi === lpi ? 'active' : ''}`}
                    onClick={() => handleHalftoneConfigChange({ screenLpi: lpi, type: htType })}
                  >
                    {lpi}
                  </button>
                ))}
              </div>

              <div className="ds-print-readout" aria-live="polite">
                <span>Celda derivada</span>
                <strong>{printGeometry.cellSizePx.toFixed(2)} px</strong>
                <small>
                  {(25.4 / printGeometry.screenLpi).toFixed(3)} mm por celda · punto máximo {maxPointDiameterMm.toFixed(2)} mm
                </small>
              </div>

              <div className="ds-slider-row">
                <span className="ds-slider-label">Punto máx.</span>
                <input
                  type="range"
                  min="0.1"
                  max="3"
                  step="0.05"
                  value={htConfig.dotDiameterMm}
                  onChange={(event) => handleHalftoneConfigChange({
                    dotDiameterMm: Number(event.target.value),
                    type: htType,
                  })}
                  onMouseUp={() => onChangeConfig((prev) => prev, 'Impresión: tamaño del punto')}
                  className="ds-range"
                />
                <span className="ds-val-box">{htConfig.dotDiameterMm.toFixed(2)} mm</span>
              </div>

              {htConfig.documentDpi < 300 && (
                <p className="ds-print-warning" role="status">
                  Resolución inferior a 300 PPI: la impresión puede perder detalle.
                </p>
              )}
              {maxPointDiameterMm < 0.5 && (
                <p className="ds-print-warning" role="status">
                  El punto máximo calculado es {maxPointDiameterMm.toFixed(2)} mm; por debajo de 0.5 mm puede no reproducirse de forma fiable.
                </p>
              )}
            </div>

            {/* Ángulo */}
            <div className="ds-control-block">
              <div className="ds-slider-row">
                <span className="ds-slider-label">Ángulo (°)</span>
                <input
                  type="range"
                  min="0"
                  max="179"
                  step="0.5"
                  value={htConfig.angle}
                  onChange={(e) => handleHalftoneConfigChange({ angle: parseFloat(e.target.value), type: htType })}
                  onMouseUp={() => onChangeConfig((prev) => prev, 'Halftone: ángulo')}
                  className="ds-range"
                />
                <span className="ds-val-box">{htConfig.angle}°</span>
              </div>
              <div className="ds-quick-pills">
                {[0, 15, 22.5, 45, 75, 90].map((a) => (
                  <button
                    key={a}
                    className={`ds-pill-btn ${htConfig.angle === a ? 'active' : ''}`}
                    onClick={() => handleHalftoneConfigChange({ angle: a, type: htType })}
                  >
                    {a}°
                  </button>
                ))}
              </div>
            </div>

            {/* Intensidad */}
            <div className="ds-control-block">
              <div className="ds-slider-row">
                <span className="ds-slider-label">Intensidad</span>
                <input
                  type="range"
                  min="0.2"
                  max="2.0"
                  step="0.05"
                  value={htConfig.intensity}
                  onChange={(e) => handleHalftoneConfigChange({ intensity: parseFloat(e.target.value), type: htType })}
                  onMouseUp={() => onChangeConfig((prev) => prev, 'Halftone: intensidad')}
                  className="ds-range"
                />
                <span className="ds-val-box">{htConfig.intensity.toFixed(2)}</span>
              </div>
            </div>

            <div className="ds-control-block">
              <div className="ds-slider-row">
                <span className="ds-slider-label">Dot gain</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={htConfig.dotGain ?? 0}
                  onChange={(event) => handleHalftoneConfigChange({
                    dotGain: Number(event.target.value),
                    type: htType,
                  })}
                  onMouseUp={() => onChangeConfig((prev) => prev, 'Impresión: dot gain')}
                  className="ds-range"
                />
                <span className="ds-val-box">{htConfig.dotGain ?? 0}%</span>
              </div>
              <div className="ds-slider-row">
                <span className="ds-slider-label">Jitter</span>
                <input
                  type="range"
                  min="0"
                  max="50"
                  step="1"
                  value={htConfig.jitter ?? 0}
                  onChange={(event) => handleHalftoneConfigChange({
                    jitter: Number(event.target.value),
                    type: htType,
                  })}
                  onMouseUp={() => onChangeConfig((prev) => prev, 'Impresión: jitter')}
                  className="ds-range"
                />
                <span className="ds-val-box">{htConfig.jitter ?? 0}%</span>
              </div>
              {(htType === 'stochastic' || htType === 'xerox-grain') && (
                <label className="ds-field-label">
                  Semilla de ruido
                  <input
                    className="ds-input"
                    type="number"
                    min="0"
                    step="1"
                    value={htConfig.seed ?? 0}
                    onChange={(event) => handleHalftoneConfigChange({
                      seed: Math.max(0, Math.trunc(Number(event.target.value) || 0)),
                      type: htType,
                    })}
                    onBlur={() => onChangeConfig((prev) => prev, 'Impresión: semilla de ruido')}
                  />
                </label>
              )}
            </div>

            {/* Forma del punto — only for Dot Halftone */}
            {config.algorithm === 'halftone-dot' && (
              <div className="ds-control-block">
                <div className="ds-section-subheader">Forma del Punto</div>
                <div className="ds-tab-pills">
                  <button
                    className={`ds-tab-pill ${htConfig.dotShape !== 'ellipse' ? 'active' : ''}`}
                    onClick={() => handleHalftoneConfigChange({ dotShape: 'circle' as HalftoneDotShape, type: htType })}
                  >
                    Circular
                  </button>
                  <button
                    className={`ds-tab-pill ${htConfig.dotShape === 'ellipse' ? 'active' : ''}`}
                    onClick={() => handleHalftoneConfigChange({ dotShape: 'ellipse' as HalftoneDotShape, type: htType })}
                  >
                    Elíptico
                  </button>
                </div>
                {htConfig.dotShape === 'ellipse' && (
                  <div className="ds-slider-row" style={{ marginTop: '0.5rem' }}>
                    <span className="ds-slider-label">Proporción a/b</span>
                    <input
                      type="range"
                      min="0.2"
                      max="5.0"
                      step="0.1"
                      value={htConfig.aspectRatio ?? 1.5}
                      onChange={(e) => handleHalftoneConfigChange({ aspectRatio: parseFloat(e.target.value), type: htType })}
                      onMouseUp={() => onChangeConfig((prev) => prev, 'Halftone: proporción')}
                      className="ds-range"
                    />
                    <span className="ds-val-box">{(htConfig.aspectRatio ?? 1.5).toFixed(1)}</span>
                  </div>
                )}
              </div>
            )}

            {/* Radio mínimo / máximo — only for Dot Halftone */}
            {config.algorithm === 'halftone-dot' && (
              <div className="ds-control-block">
                <div className="ds-section-subheader">Radio (normalizado)</div>
                <div className="ds-slider-row">
                  <span className="ds-slider-label">Radio mín.</span>
                  <input
                    type="range"
                    min="0.0"
                    max="0.4"
                    step="0.01"
                    value={htConfig.minRadius ?? 0.0}
                    onChange={(e) => handleHalftoneConfigChange({ minRadius: parseFloat(e.target.value), type: htType })}
                    onMouseUp={() => onChangeConfig((prev) => prev, 'Halftone: radio mín')}
                    className="ds-range"
                  />
                  <span className="ds-val-box">{(htConfig.minRadius ?? 0.0).toFixed(2)}</span>
                </div>
                <div className="ds-slider-row">
                  <span className="ds-slider-label">Radio máx.</span>
                  <input
                    type="range"
                    min="0.3"
                    max="0.85"
                    step="0.01"
                    value={htConfig.maxRadius ?? 0.7071}
                    onChange={(e) => handleHalftoneConfigChange({ maxRadius: parseFloat(e.target.value), type: htType })}
                    onMouseUp={() => onChangeConfig((prev) => prev, 'Halftone: radio máx')}
                    className="ds-range"
                  />
                  <span className="ds-val-box">{(htConfig.maxRadius ?? 0.7071).toFixed(2)}</span>
                </div>
              </div>
            )}

            {/* Fase — only for Line Halftone */}
            {config.algorithm === 'halftone-line' && (
              <div className="ds-control-block">
                <div className="ds-slider-row">
                  <span className="ds-slider-label">Fase (px)</span>
                  <input
                    type="range"
                    min="0"
                    max={htConfig.frequency}
                    step="0.5"
                    value={htConfig.phase ?? 0}
                    onChange={(e) => handleHalftoneConfigChange({ phase: parseFloat(e.target.value), type: htType })}
                    onMouseUp={() => onChangeConfig((prev) => prev, 'Halftone: fase')}
                    className="ds-range"
                  />
                  <span className="ds-val-box">{(htConfig.phase ?? 0).toFixed(1)}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {config.algorithm === 'golden-tonal' && (
          <div className="ds-section">
            <div className="ds-section-header">
              <Sun size={16} className="ds-accent-icon" />
              <h3>Golden Tonal</h3>
            </div>
            <div className="ds-tab-pills">
              <button
                className={`ds-tab-pill ${goldenConfig.mode === 'continuous' ? 'active' : ''}`}
                onClick={() => handleGoldenConfigChange({ mode: 'continuous' })}
              >
                Continuo
              </button>
              <button
                className={`ds-tab-pill ${goldenConfig.mode === 'discrete' ? 'active' : ''}`}
                onClick={() => handleGoldenConfigChange({ mode: 'discrete' })}
              >
                Discreto
              </button>
            </div>
            {([
              ['gamma', 'Gamma', 0.1, 4, 0.05],
              ['contrast', 'Contraste', 0, 3, 0.05],
              ['inkDensity', 'Densidad de tinta', 0, 2, 0.05],
              ['shadowDepth', 'Profundidad de sombra', 0, 0.5, 0.01],
              ['highlightIntensity', 'Intensidad de luces', 0, 2, 0.05],
              ['metallicResponse', 'Respuesta metálica', 0.1, 4, 0.05],
            ] as const)
              .filter(([key]) => key !== 'highlightIntensity' || goldenConfig.mode === 'continuous')
              .map(([key, label, min, max, step]) => (
              <div className="ds-slider-row" key={key}>
                <span className="ds-slider-label">{label}</span>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={goldenConfig[key]}
                  onChange={(event) => handleGoldenConfigChange({ [key]: Number(event.target.value) })}
                  onMouseUp={() => onChangeConfig((prev) => prev, `Golden Tonal: ${label}`)}
                  className="ds-range"
                />
                <span className="ds-val-box">{goldenConfig[key].toFixed(2)}</span>
              </div>
            ))}
            {goldenConfig.mode === 'discrete' && (
              <div className="ds-slider-row">
                <span className="ds-slider-label">Ancho de transición</span>
                <input
                  type="range"
                  min="0"
                  max="0.2"
                  step="0.005"
                  value={goldenConfig.transitionWidth}
                  onChange={(event) => handleGoldenConfigChange({ transitionWidth: Number(event.target.value) })}
                  onMouseUp={() => onChangeConfig((prev) => prev, 'Golden Tonal: transición')}
                  className="ds-range"
                />
                <span className="ds-val-box">{goldenConfig.transitionWidth.toFixed(3)}</span>
              </div>
            )}
          </div>
        )}

        {showsLevelsControl && (
          <div className="ds-section">
            <div className="ds-section-header">
              <Sliders size={16} className="ds-accent-icon" />
              <h3>Cuantización Tonal</h3>
              <span className="ds-badge-val">{config.levels} tonos</span>
            </div>

            <div className="ds-control-block">
              <div className="ds-slider-row">
                <span className="ds-slider-label">Niveles (2 - 64)</span>
                <input
                  type="range"
                  min="2"
                  max="64"
                  step="1"
                  value={config.levels}
                  onChange={(e) => handleLevelsChange(parseInt(e.target.value, 10))}
                  className="ds-range"
                />
                <span className="ds-val-box">{config.levels}</span>
              </div>
              <div className="ds-quick-pills">
                {[2, 4, 8, 16, 32].map((lvl) => (
                  <button
                    key={lvl}
                    className={`ds-pill-btn ${config.levels === lvl ? 'active' : ''}`}
                    onClick={() => handleLevelsChange(lvl)}
                  >
                    {lvl === 2 ? '1-Bit' : `${lvl}L`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Section 3: Modo de Color y Paletas */}
        <div className="ds-section">
          <div className="ds-section-header">
            <Palette size={16} className="ds-accent-icon" />
            <h3>Color y Paleta</h3>
          </div>

          <div className="ds-tab-pills ds-color-mode-pills" role="group" aria-label="Modo de color">
            <button
              className={`ds-tab-pill ${config.colorMode === 'mono' ? 'active' : ''}`}
              aria-pressed={config.colorMode === 'mono'}
              onClick={() => handleColorModeChange('mono')}
            >
              Monocromo
            </button>
            <button
              className={`ds-tab-pill ${config.colorMode === 'tonal' ? 'active' : ''}`}
              aria-pressed={config.colorMode === 'tonal'}
              onClick={() => handleColorModeChange('tonal')}
            >
              Escala de Grises
            </button>
            <button
              className={`ds-tab-pill ${config.colorMode === 'indexed' ? 'active' : ''}`}
              aria-pressed={config.colorMode === 'indexed'}
              onClick={() => handleColorModeChange('indexed')}
            >
              Paleta Indexada
            </button>
            <button
              className={`ds-tab-pill ${config.colorMode === 'rgb' ? 'active' : ''}`}
              aria-pressed={config.colorMode === 'rgb'}
              onClick={() => handleColorModeChange('rgb')}
              title="Conserva el color de la imagen y aplica el tramado por canal RGB"
            >
              RGB original
            </button>
            <button
              className={`ds-tab-pill ${config.colorMode === 'one-color' ? 'active' : ''}`}
              aria-pressed={config.colorMode === 'one-color'}
              onClick={() => handleColorModeChange('one-color')}
              title="Modo 1 Color: usa tinta/fondo del mapeo tonal para colorear el resultado"
            >
              1 Color
            </button>
          </div>

          {config.colorMode === 'indexed' && (
            <>
              {selectedPalette && selectedPaletteName && (
                <div className="ds-palette-current">
                  <div className="ds-palette-swatches">
                    {selectedPalette.slice(0, 8).map((color, index) => (
                      <span
                        key={index}
                        className="ds-swatch"
                        style={{ backgroundColor: `rgb(${color[0]}, ${color[1]}, ${color[2]})` }}
                        title={`RGB ${color.join(', ')}`}
                      />
                    ))}
                    {selectedPalette.length > 8 && (
                      <span className="ds-palette-overflow">+{selectedPalette.length - 8}</span>
                    )}
                  </div>
                  <div className="ds-palette-current-copy">
                    <strong>{selectedPaletteName}</strong>
                    <span>{selectedPalette.length} tonos · activa</span>
                  </div>
                </div>
              )}
              <div className="ds-custom-palette">
                <label className="ds-custom-palette-label" htmlFor="ds-hex-colors">
                  Importar colores HEX
                </label>
                <span className="ds-palette-help">#RGB o #RRGGBB · separados por espacios, comas o líneas</span>
                <textarea
                  id="ds-hex-colors"
                  className="ds-input ds-palette-textarea"
                  value={hexColors}
                  onChange={(event) => {
                    setHexColors(event.target.value);
                    setPaletteError('');
                  }}
                  rows={2}
                />
                <div className="ds-palette-actions">
                  <button className="ds-btn ds-btn-secondary" onClick={handleImportPalette}>
                    Aplicar colores
                  </button>
                  <label className="ds-btn ds-btn-secondary ds-file-button">
                    Cargar archivo
                    <input
                      type="file"
                      accept=".txt,.hex,.csv,text/plain,text/csv"
                      onChange={(event) => {
                        void handlePaletteFile(event.target.files?.[0]);
                        event.currentTarget.value = '';
                      }}
                    />
                  </label>
                </div>
                <div className="ds-palette-actions">
                  <label className="ds-custom-palette-label" htmlFor="ds-extract-count">Extraer desde imagen</label>
                  <input
                    id="ds-extract-count"
                    className="ds-input ds-gradient-count"
                    type="number"
                    min="2"
                    max="64"
                    value={extractionCount}
                    onChange={(event) => setExtractionCount(Math.max(2, Math.min(64, Number(event.target.value) || 2)))}
                  />
                  <button className="ds-btn ds-btn-secondary" onClick={handleExtractPalette} disabled={!originalImage}>
                    Extraer Median Cut
                  </button>
                </div>
                <div className="ds-gradient-controls">
                  <div className="ds-gradient-heading">
                    <label className="ds-custom-palette-label">Editor RGB de gradiente</label>
                    <button
                      type="button"
                      className="ds-btn ds-btn-secondary ds-gradient-add"
                      onClick={addGradientStop}
                    >
                      <Plus size={13} />
                      Añadir color
                    </button>
                  </div>
                  <div
                    className="ds-gradient-preview"
                    role="img"
                    aria-label={`Vista previa del gradiente con ${gradientStops.length} colores`}
                    style={{
                      backgroundImage: `linear-gradient(90deg, ${gradientStops
                        .map((color, index) => `rgb(${color.join(', ')}) ${(index / (gradientStops.length - 1)) * 100}%`)
                        .join(', ')})`,
                    }}
                  />
                  <div className="ds-gradient-stops">
                    {gradientStops.map((color, index) => {
                      const hex = `#${color.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
                      return (
                        <div className="ds-gradient-stop" key={index}>
                          <div className="ds-gradient-stop-heading">
                            <span className="ds-gradient-stop-title">Color {index + 1}</span>
                            <input
                              className="ds-gradient-color-picker"
                              aria-label={`Selector de color ${index + 1}`}
                              type="color"
                              value={hex}
                              onChange={(event) => updateGradientStop(index, parseHexColor(event.target.value))}
                            />
                            <code>{hex.toUpperCase()}</code>
                            <button
                              type="button"
                              className="ds-gradient-remove"
                              aria-label={`Eliminar color ${index + 1}`}
                              title={gradientStops.length <= 2 ? 'Se requieren al menos dos colores' : 'Eliminar color'}
                              disabled={gradientStops.length <= 2}
                              onClick={() => removeGradientStop(index)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                          <div className="ds-rgb-channels">
                            {(['R', 'G', 'B'] as const).map((channel, channelIndex) => (
                              <label className="ds-rgb-channel" key={channel}>
                                <span>{channel}</span>
                                <input
                                  type="range"
                                  min="0"
                                  max="255"
                                  value={color[channelIndex]}
                                  aria-label={`${channel === 'R' ? 'Rojo' : channel === 'G' ? 'Verde' : 'Azul'} del color ${index + 1}`}
                                  onChange={(event) => {
                                    const nextColor: [number, number, number] = [...color];
                                    nextColor[channelIndex] = Number(event.target.value);
                                    updateGradientStop(index, nextColor);
                                  }}
                                />
                                <output>{color[channelIndex]}</output>
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="ds-gradient-row">
                    <input
                      aria-label="Cantidad de colores del gradiente"
                      className="ds-input ds-gradient-count"
                      type="number"
                      min="2"
                      max="256"
                      value={gradientSteps}
                      onChange={(event) => setGradientSteps(Number(event.target.value))}
                    />
                  </div>
                  <span className="ds-palette-help">De 2 a 256 tonos</span>
                  <button className="ds-btn ds-btn-secondary" onClick={handleGenerateGradient}>
                    Crear gradiente
                  </button>
                </div>
                {paletteError && <p className="ds-palette-error" role="alert">{paletteError}</p>}
              </div>
              <div className="ds-palette-library">
                <div className="ds-palette-library-heading">
                  <div>
                    <span className="ds-custom-palette-label">Biblioteca</span>
                    <span className="ds-palette-library-count">{filteredPalettes.length} paletas</span>
                  </div>
                  <label className="ds-palette-search">
                    <Search size={14} aria-hidden="true" />
                    <input
                      type="search"
                      aria-label="Buscar paletas"
                      placeholder="Buscar paleta..."
                      value={paletteSearch}
                      onChange={(event) => setPaletteSearch(event.target.value)}
                    />
                  </label>
                </div>
                <div className="ds-palette-filters" role="group" aria-label="Filtrar paletas">
                  {PALETTE_FILTERS.map((filter) => (
                    <button
                      key={filter.id}
                      type="button"
                      className={`ds-palette-filter ${paletteFilter === filter.id ? 'active' : ''}`}
                      aria-pressed={paletteFilter === filter.id}
                      onClick={() => setPaletteFilter(filter.id)}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
                <div className="ds-palette-list">
                  {filteredPalettes.map((pal) => {
                    const isSelected = config.paletteId === pal.id;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        className={`ds-palette-item ${isSelected ? 'selected' : ''}`}
                        aria-pressed={isSelected}
                        onClick={() => handlePaletteSelect(pal.id)}
                      >
                        <div className="ds-palette-swatch-strip" aria-hidden="true">
                          {pal.colors.slice(0, 8).map((c, idx) => (
                            <span
                              key={idx}
                              className="ds-swatch"
                              style={{ backgroundColor: `rgb(${c[0]}, ${c[1]}, ${c[2]})` }}
                            />
                          ))}
                          {pal.colors.length > 8 && (
                            <span className="ds-palette-overflow">+{pal.colors.length - 8}</span>
                          )}
                        </div>
                        <span className="ds-palette-card-copy">
                          <span className="ds-palette-name">{pal.name}</span>
                          <span className="ds-palette-meta">{pal.colors.length} colores</span>
                        </span>
                        <span className="ds-palette-check" aria-hidden="true">{isSelected ? '✓' : ''}</span>
                      </button>
                    );
                  })}
                  {filteredPalettes.length === 0 && (
                    <p className="ds-palette-empty">No se encontraron paletas. Prueba otra búsqueda o categoría.</p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Section 4: Ajustes de Preprocesamiento */}
        <div className="ds-section">
          <div className="ds-section-header">
            <Sun size={16} className="ds-accent-icon" />
            <h3>Filtros de Entrada</h3>
            <button
              className="ds-btn-mini-reset"
              onClick={onResetAdjustments}
<<<<<<< HEAD
              title="Restablecer ajustes de brillo/contraste"
=======
              title="Restablecer todos los filtros de entrada"
>>>>>>> d1c9028 (Preparar release 0.1.2)
            >
              <RefreshCw size={12} />
            </button>
          </div>

<<<<<<< HEAD
          {/* Brightness */}
          <div className="ds-slider-row">
            <span className="ds-slider-label">Brillo</span>
            <input
              type="range"
              min="-100"
              max="100"
              value={config.adjustments.brightness}
              onChange={(e) => handleAdjustmentChange('brightness', parseInt(e.target.value, 10))}
              onMouseUp={() => handleAdjustmentCommit('Brillo')}
              className="ds-range"
            />
            <span className="ds-val-box">{config.adjustments.brightness}%</span>
          </div>

          {/* Contrast */}
          <div className="ds-slider-row">
            <span className="ds-slider-label">Contraste</span>
            <input
              type="range"
              min="-100"
              max="100"
              value={config.adjustments.contrast}
              onChange={(e) => handleAdjustmentChange('contrast', parseInt(e.target.value, 10))}
              onMouseUp={() => handleAdjustmentCommit('Contraste')}
              className="ds-range"
            />
            <span className="ds-val-box">{config.adjustments.contrast}%</span>
          </div>

          {/* Gamma */}
          <div className="ds-slider-row">
            <span className="ds-slider-label">Gamma</span>
            <input
              type="range"
              min="0.2"
              max="2.5"
              step="0.05"
              value={config.adjustments.gamma}
              onChange={(e) => handleAdjustmentChange('gamma', parseFloat(e.target.value))}
              onMouseUp={() => handleAdjustmentCommit('Gamma')}
              className="ds-range"
            />
            <span className="ds-val-box">{config.adjustments.gamma.toFixed(2)}</span>
          </div>

          {/* Invert */}
          <div className="ds-checkbox-row">
            <label className="ds-toggle-label">
              <input
                type="checkbox"
                checked={config.adjustments.invert}
                onChange={(e) => {
                  handleAdjustmentChange('invert', e.target.checked);
                  handleAdjustmentCommit('Invertir');
                }}
              />
              <span className="ds-toggle-custom" />
              <span>Invertir Valores (Negativo)</span>
            </label>
          </div>
=======
          <div className="ds-tab-pills" role="tablist" aria-label="Categorías de filtros de entrada">
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'tone'}
              className={`ds-tab-pill ${filterTab === 'tone' ? 'active' : ''}`}
              onClick={() => setFilterTab('tone')}
              title="Brillo, contraste, exposición, gamma, sombras y luces"
            >
              Tono{(config.adjustments.brightness !== 0 ||
                config.adjustments.contrast !== 0 ||
                config.adjustments.gamma !== 1.0 ||
                (config.adjustments.exposure ?? 0) !== 0 ||
                (config.adjustments.shadows ?? 0) !== 0 ||
                (config.adjustments.highlights ?? 0) !== 0) ? ' •' : ''}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'color'}
              className={`ds-tab-pill ${filterTab === 'color' ? 'active' : ''}`}
              onClick={() => setFilterTab('color')}
              title="Saturación, temperatura, posterización e inversión"
            >
              Color{((config.adjustments.saturation ?? 0) !== 0 ||
                (config.adjustments.temperature ?? 0) !== 0 ||
                (config.adjustments.posterize ?? 0) >= 2 ||
                config.adjustments.invert) ? ' •' : ''}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'effects'}
              className={`ds-tab-pill ${filterTab === 'effects' ? 'active' : ''}`}
              onClick={() => setFilterTab('effects')}
              title="Nitidez, desenfoque, reducción de ruido y grano"
            >
              Efectos{((config.adjustments.sharpenStrength ?? 0) > 0 ||
                (config.adjustments.blur ?? 0) > 0 ||
                (config.adjustments.denoise ?? 0) > 0 ||
                (config.adjustments.noise ?? 0) > 0) ? ' •' : ''}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'dpi'}
              className={`ds-tab-pill ${filterTab === 'dpi' ? 'active' : ''}`}
              onClick={() => setFilterTab('dpi')}
              title="DPI de entrada y método de remuestreo"
            >
              DPI{((config.adjustments.inputDpi ?? 150) !== 150 ||
                (config.adjustments.resampleMethod ?? 'nearest') !== 'nearest') ? ' •' : ''}
            </button>
          </div>

          {filterTab === 'tone' && (
            <>
              {/* Brightness */}
              <div className="ds-slider-row">
                <span className="ds-slider-label">Brillo</span>
                <input
                  type="range"
                  min="-100"
                  max="100"
                  value={config.adjustments.brightness}
                  onChange={(e) => handleAdjustmentChange('brightness', parseInt(e.target.value, 10))}
                  onMouseUp={() => handleAdjustmentCommit('Brillo')}
                  className="ds-range"
                />
                <span className="ds-val-box">{config.adjustments.brightness}%</span>
              </div>

              {/* Contrast */}
              <div className="ds-slider-row">
                <span className="ds-slider-label">Contraste</span>
                <input
                  type="range"
                  min="-100"
                  max="100"
                  value={config.adjustments.contrast}
                  onChange={(e) => handleAdjustmentChange('contrast', parseInt(e.target.value, 10))}
                  onMouseUp={() => handleAdjustmentCommit('Contraste')}
                  className="ds-range"
                />
                <span className="ds-val-box">{config.adjustments.contrast}%</span>
              </div>

              {/* Exposure */}
              <div className="ds-slider-row">
                <span className="ds-slider-label">Exposición</span>
                <input
                  type="range"
                  min="-2"
                  max="2"
                  step="0.05"
                  value={config.adjustments.exposure ?? 0}
                  onChange={(e) => handleAdjustmentChange('exposure', parseFloat(e.target.value))}
                  onMouseUp={() => handleAdjustmentCommit('Exposición')}
                  className="ds-range"
                />
                <span className="ds-val-box">
                  {(config.adjustments.exposure ?? 0) > 0 ? '+' : ''}
                  {(config.adjustments.exposure ?? 0).toFixed(2)} EV
                </span>
              </div>

              {/* Gamma */}
              <div className="ds-slider-row">
                <span className="ds-slider-label">Gamma</span>
                <input
                  type="range"
                  min="0.2"
                  max="3.0"
                  step="0.05"
                  value={config.adjustments.gamma}
                  onChange={(e) => handleAdjustmentChange('gamma', parseFloat(e.target.value))}
                  onMouseUp={() => handleAdjustmentCommit('Gamma')}
                  className="ds-range"
                />
                <span className="ds-val-box">{config.adjustments.gamma.toFixed(2)}</span>
              </div>

              {/* Shadows */}
              <div className="ds-slider-row">
                <span className="ds-slider-label">Sombras</span>
                <input
                  type="range"
                  min="-100"
                  max="100"
                  value={config.adjustments.shadows ?? 0}
                  onChange={(e) => handleAdjustmentChange('shadows', parseInt(e.target.value, 10))}
                  onMouseUp={() => handleAdjustmentCommit('Sombras')}
                  className="ds-range"
                />
                <span className="ds-val-box">{config.adjustments.shadows ?? 0}%</span>
              </div>

              {/* Highlights */}
              <div className="ds-slider-row">
                <span className="ds-slider-label">Luces</span>
                <input
                  type="range"
                  min="-100"
                  max="100"
                  value={config.adjustments.highlights ?? 0}
                  onChange={(e) => handleAdjustmentChange('highlights', parseInt(e.target.value, 10))}
                  onMouseUp={() => handleAdjustmentCommit('Luces')}
                  className="ds-range"
                />
                <span className="ds-val-box">{config.adjustments.highlights ?? 0}%</span>
              </div>
            </>
          )}

          {filterTab === 'color' && (
            <>
              {/* Saturation */}
              <div className="ds-slider-row">
                <span className="ds-slider-label">Saturación</span>
                <input
                  type="range"
                  min="-100"
                  max="100"
                  value={config.adjustments.saturation ?? 0}
                  onChange={(e) => handleAdjustmentChange('saturation', parseInt(e.target.value, 10))}
                  onMouseUp={() => handleAdjustmentCommit('Saturación')}
                  className="ds-range"
                />
                <span className="ds-val-box">{config.adjustments.saturation ?? 0}%</span>
              </div>

              {/* Temperature */}
              <div className="ds-slider-row">
                <span className="ds-slider-label">Temperatura</span>
                <input
                  type="range"
                  min="-100"
                  max="100"
                  value={config.adjustments.temperature ?? 0}
                  onChange={(e) => handleAdjustmentChange('temperature', parseInt(e.target.value, 10))}
                  onMouseUp={() => handleAdjustmentCommit('Temperatura')}
                  className="ds-range"
                />
                <span className="ds-val-box">{config.adjustments.temperature ?? 0}%</span>
              </div>

              {/* Posterize */}
              <div className="ds-slider-row">
                <span className="ds-slider-label">Posterizar</span>
                <input
                  type="range"
                  min="1"
                  max="16"
                  step="1"
                  value={(config.adjustments.posterize ?? 0) >= 2 ? config.adjustments.posterize : 1}
                  onChange={(e) => {
                    const raw = parseInt(e.target.value, 10);
                    handleAdjustmentChange('posterize', raw < 2 ? 0 : raw);
                  }}
                  onMouseUp={() => handleAdjustmentCommit('Posterizar')}
                  className="ds-range"
                />
                <span className="ds-val-box">
                  {(config.adjustments.posterize ?? 0) >= 2 ? `${config.adjustments.posterize} niv.` : 'Off'}
                </span>
              </div>

              {/* Invert */}
              <div className="ds-checkbox-row">
                <label className="ds-toggle-label">
                  <input
                    type="checkbox"
                    checked={config.adjustments.invert}
                    onChange={(e) => {
                      handleAdjustmentChange('invert', e.target.checked);
                      handleAdjustmentCommit('Invertir');
                    }}
                  />
                  <span className="ds-toggle-custom" />
                  <span>Invertir Valores (Negativo)</span>
                </label>
              </div>
            </>
          )}

          {filterTab === 'effects' && (
            <>
              {/* Sharpen Strength */}
              <div className="ds-slider-row">
                <span className="ds-slider-label">Nitidez</span>
                <input
                  type="range"
                  min="0"
                  max="200"
                  step="5"
                  value={config.adjustments.sharpenStrength ?? 0}
                  onChange={(e) => handleAdjustmentChange('sharpenStrength', parseInt(e.target.value, 10))}
                  onMouseUp={() => handleAdjustmentCommit('Nitidez')}
                  className="ds-range"
                />
                <span className="ds-val-box">{config.adjustments.sharpenStrength ?? 0}%</span>
              </div>

              {/* Sharpen Radius (only when sharpen > 0) */}
              {(config.adjustments.sharpenStrength ?? 0) > 0 && (
                <div className="ds-slider-row">
                  <span className="ds-slider-label">Radio Nit.</span>
                  <input
                    type="range"
                    min="0.5"
                    max="3.0"
                    step="0.1"
                    value={config.adjustments.sharpenRadius ?? 1.0}
                    onChange={(e) => handleAdjustmentChange('sharpenRadius', parseFloat(e.target.value))}
                    onMouseUp={() => handleAdjustmentCommit('Radio de Nitidez')}
                    className="ds-range"
                  />
                  <span className="ds-val-box">{(config.adjustments.sharpenRadius ?? 1.0).toFixed(1)} px</span>
                </div>
              )}

              {/* Blur */}
              <div className="ds-slider-row">
                <span className="ds-slider-label">Desenfoque</span>
                <input
                  type="range"
                  min="0"
                  max="10"
                  step="0.25"
                  value={config.adjustments.blur ?? 0}
                  onChange={(e) => handleAdjustmentChange('blur', parseFloat(e.target.value))}
                  onMouseUp={() => handleAdjustmentCommit('Desenfoque')}
                  className="ds-range"
                />
                <span className="ds-val-box">{(config.adjustments.blur ?? 0).toFixed(2)} px</span>
              </div>

              {/* Denoise */}
              <div className="ds-slider-row">
                <span className="ds-slider-label">Red. Ruido</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={config.adjustments.denoise ?? 0}
                  onChange={(e) => handleAdjustmentChange('denoise', parseInt(e.target.value, 10))}
                  onMouseUp={() => handleAdjustmentCommit('Reducción de Ruido')}
                  className="ds-range"
                />
                <span className="ds-val-box">{config.adjustments.denoise ?? 0}%</span>
              </div>

              {/* Noise */}
              <div className="ds-slider-row">
                <span className="ds-slider-label">Ruido</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={config.adjustments.noise ?? 0}
                  onChange={(e) => handleAdjustmentChange('noise', parseInt(e.target.value, 10))}
                  onMouseUp={() => handleAdjustmentCommit('Ruido')}
                  className="ds-range"
                />
                <span className="ds-val-box">{config.adjustments.noise ?? 0}%</span>
              </div>
            </>
          )}

          {filterTab === 'dpi' && (
            <>
              {/* Input DPI */}
              <div className="ds-slider-row">
                <span className="ds-slider-label">DPI Entrada</span>
                <input
                  type="range"
                  min="72"
                  max="600"
                  step="1"
                  value={config.adjustments.inputDpi ?? 150}
                  onChange={(e) => handleAdjustmentChange('inputDpi', parseInt(e.target.value, 10))}
                  onMouseUp={() => handleAdjustmentCommit('DPI de Entrada')}
                  className="ds-range"
                />
                <span className="ds-val-box">{config.adjustments.inputDpi ?? 150}</span>
              </div>

              <div className="ds-quick-pills">
                {[72, 150, 300, 600].map((dpi) => (
                  <button
                    key={dpi}
                    type="button"
                    className={`ds-tab-pill ${(config.adjustments.inputDpi ?? 150) === dpi ? 'active' : ''}`}
                    onClick={() => {
                      handleAdjustmentChange('inputDpi', dpi);
                      handleAdjustmentCommit(`DPI: ${dpi}`);
                    }}
                    title={dpi === 150 ? '150 DPI (1:1 neutral)' : `Remuestrear entrada a ${dpi} DPI`}
                  >
                    {dpi}
                  </button>
                ))}
              </div>

              {/* Resample Method */}
              <div className="ds-section-subheader" style={{ marginTop: '0.5rem' }}>
                Método de Remuestreo
              </div>
              <div className="ds-tab-pills">
                {(
                  [
                    { id: 'nearest', label: 'Vecino', title: 'Vecino más cercano (píxeles nítidos)' },
                    { id: 'bilinear', label: 'Bilineal', title: 'Interpolación bilineal suave' },
                    { id: 'preserve-details', label: 'Detalle', title: 'Preservar detalles (bordes nítidos)' },
                  ] as const
                ).map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    className={`ds-tab-pill ${(config.adjustments.resampleMethod ?? 'nearest') === method.id ? 'active' : ''}`}
                    onClick={() => {
                      handleAdjustmentChange('resampleMethod', method.id);
                      handleAdjustmentCommit(`Remuestreo: ${method.label}`);
                    }}
                    title={method.title}
                  >
                    {method.label}
                  </button>
                ))}
              </div>
            </>
          )}
>>>>>>> d1c9028 (Preparar release 0.1.2)
        </div>

        {/* Section 5: Canal Alfa y Máscara */}
        <div className="ds-section">
          <div className="ds-section-header">
            <Shield size={16} className="ds-accent-icon" />
            <h3>Tratamiento de Alfa</h3>
          </div>

          <div className="ds-tab-pills">
            <button
              className={`ds-tab-pill ${config.alphaConfig.mode === 'preserve' ? 'active' : ''}`}
              onClick={() => handleAlphaModeChange('preserve')}
              title="Preservar transparencia original del píxel"
            >
              Preservar
            </button>
            <button
              className={`ds-tab-pill ${config.alphaConfig.mode === 'opaque' ? 'active' : ''}`}
              onClick={() => handleAlphaModeChange('opaque')}
              title="Forzar opacidad completa (255)"
            >
              Opaco
            </button>
            <button
              className={`ds-tab-pill ${config.alphaConfig.mode === 'mask' ? 'active' : ''}`}
              onClick={() => handleAlphaModeChange('mask')}
              title="Enmascarar por debajo de un umbral alfa"
            >
              Máscara
            </button>
          </div>

          {config.alphaConfig.mode === 'mask' && (
            <div className="ds-slider-row" style={{ marginTop: '0.75rem' }}>
              <span className="ds-slider-label">Umbral de Máscara</span>
              <input
                type="range"
                min="0"
                max="255"
                value={config.alphaConfig.threshold}
                onChange={(e) => handleAlphaThreshold(parseInt(e.target.value, 10))}
                className="ds-range"
              />
              <span className="ds-val-box">{config.alphaConfig.threshold}</span>
            </div>
          )}
        </div>

        {/* Section 6: Modelo de Luminancia */}
        <div className="ds-section">
          <div className="ds-section-header">
            <Eye size={16} className="ds-accent-icon" />
            <h3>Modelo de Luminancia</h3>
          </div>

          <div className="ds-tab-pills">
            <button
              className={`ds-tab-pill ${config.luminanceModel === 'bt601' ? 'active' : ''}`}
              onClick={() => handleLuminanceChange('bt601')}
              title="ITU-R BT.601: Estándar para CRT y video SD (0.299R + 0.587G + 0.114B)"
            >
              ITU-R BT.601
            </button>
            <button
              className={`ds-tab-pill ${config.luminanceModel === 'bt709' ? 'active' : ''}`}
              onClick={() => handleLuminanceChange('bt709')}
              title="ITU-R BT.709: HDTV moderno y sRGB (0.2126R + 0.7152G + 0.0722B)"
            >
              ITU-R BT.709
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
