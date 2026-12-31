/**
 * DitherStudio — Visual Lab (Sprint 6)
 *
 * Standalone scientific visual experimentation laboratory:
 * - Parameter Engine: Automated linear/grid parameter sweeps and PRNG exploration
 * - Experiment Render Engine: Non-blocking, cancelable batch rendering with real-time progress
 * - Metrics Engine: MAE, RMSE, SSIM, Histograms, Ink Density, Spatial Entropy, Contrast, Sobel Edge Preservation, Color Delta
 * - Comparison Engine: Side-by-side, interactive Split Slider, Overlay, Amplified Difference (x1/x5/x10), Synchronized 100%/400% Zoom
 * - Experiment Storage: Save to history, export JSON/PNG, convert any variant to Preset
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  FlaskConical,
  Play,
  Square,
  Sliders,
  Columns2,
  Layers,
  ZoomIn,
  ZoomOut,
  Download,
  Sparkles,
  X,
  Search,
  Award,
  HelpCircle,
  FileJson,
  CheckCircle2,
  Trash2,
  Clock,
  ArrowRight,
} from 'lucide-react';

import type { DitherConfig, Preset } from '../types';
import {
  createHighDensityMonoExperiment,
  createGoldenTonalExperiment,
  createRetroMulticolorExperiment,
  generateLinearSweep,
  generateRandomVariants,
  type LabExperimentPlan,
} from '../engine/visual-lab-parameter-engine';

import {
  calculateVariantRankingScore,
  DEFAULT_RANKING_WEIGHTS,
  type RankingWeights,
} from '../engine/visual-lab-metrics-engine';

import {
  executeLabBatch,
  rgbaToDataURL,
  type RenderedVariantResult,
  type RenderProgressUpdate,
} from '../engine/visual-lab-render-engine';

import {
  loadStoredExperiments,
  saveExperimentToStorage,
  deleteStoredExperiment,
  convertVariantToPreset,
  exportExperimentAsJson,
  downloadVariantPng,
  type StoredExperiment,
  type StoredVariant,
} from '../engine/visual-lab-storage';

import './VisualLab.css';
import { useModalAccessibility } from '../hooks/useModalAccessibility';

export interface VisualLabProps {
  isOpen: boolean;
  onClose: () => void;
  originalImage: ImageData | null;
  currentDitheredImage?: ImageData | null;
  onSavePreset?: (preset: Preset) => void;
  onApplyConfigToMain?: (config: DitherConfig) => void;
}

type LabTab = 'planner' | 'gallery' | 'inspector' | 'storage';
type ComparisonMode = 'side-by-side' | 'split-slider' | 'overlay' | 'diff-amplified';

export const VisualLab: React.FC<VisualLabProps> = ({
  isOpen,
  onClose,
  originalImage,
  onSavePreset,
  onApplyConfigToMain,
}) => {
  const dialogRef = useModalAccessibility<HTMLDivElement>(isOpen, onClose);
  // Navigation State
  const [activeTab, setActiveTab] = useState<LabTab>('planner');

  // Experiment Planning State
  const [selectedExperimentId, setSelectedExperimentId] = useState<string>('EXP-01-HIGH-DENSITY-MONO');
  const [batchLimit, setBatchLimit] = useState<number>(18);
  const [useFastPreview, setUseFastPreview] = useState<boolean>(true);
  const [customSweepMode, setCustomSweepMode] = useState<'linear' | 'random'>('linear');
  const [customSweepParam, setCustomSweepParam] = useState<string>('adjustments.contrast');
  const [customSweepMin, setCustomSweepMin] = useState<number>(-20);
  const [customSweepMax, setCustomSweepMax] = useState<number>(40);
  const [customSweepStep, setCustomSweepStep] = useState<number>(10);
  const [customSeed, setCustomSeed] = useState<number>(1337);

  // Execution & Batch State
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [progress, setProgress] = useState<RenderProgressUpdate | null>(null);
  const [results, setResults] = useState<RenderedVariantResult[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Comparison & Inspector State
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [comparisonMode, setComparisonMode] = useState<ComparisonMode>('split-slider');
  const [splitPos, setSplitPos] = useState<number>(50); // percentage 0-100
  const [overlayOpacity, setOverlayOpacity] = useState<number>(50); // percentage 0-100
  const [diffMultiplier, setDiffMultiplier] = useState<number>(5);
  const [zoomLevel, setZoomLevel] = useState<number>(1.0); // 1.0 = 100%, 4.0 = 400%
  const [showFormulaModal, setShowFormulaModal] = useState<string | null>(null);

  // Gallery Filters & Multi-Criteria Ranking
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [rankingWeights, setRankingWeights] = useState<RankingWeights>(DEFAULT_RANKING_WEIGHTS);
  const [showWeightsConfig, setShowWeightsConfig] = useState<boolean>(false);

  // Storage State
  const [storedExperiments, setStoredExperiments] = useState<StoredExperiment[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const splitContainerRef = useRef<HTMLDivElement>(null);
  const isDraggingSplitRef = useRef<boolean>(false);

  // Load stored experiments on mount
  useEffect(() => {
    setStoredExperiments(loadStoredExperiments());
  }, []);

  // Flash toast helper
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  }, []);

  // Compute available experiment plan
  const currentPlan: LabExperimentPlan = useMemo(() => {
    if (selectedExperimentId === 'EXP-01-HIGH-DENSITY-MONO') {
      return createHighDensityMonoExperiment(batchLimit);
    }
    if (selectedExperimentId === 'EXP-02-GOLDEN-TONAL') {
      return createGoldenTonalExperiment(batchLimit);
    }
    if (selectedExperimentId === 'EXP-03-RETRO-MULTICOLOR') {
      return createRetroMulticolorExperiment(batchLimit);
    }

    // Custom sweep
    const base = createHighDensityMonoExperiment().baseConfig;
    let variants;
    if (customSweepMode === 'random') {
      variants = generateRandomVariants(
        base,
        [{ path: customSweepParam, label: customSweepParam, min: customSweepMin, max: customSweepMax, step: customSweepStep }],
        batchLimit,
        customSeed,
        'rnd'
      );
    } else {
      const values: number[] = [];
      for (let v = customSweepMin; v <= customSweepMax; v += customSweepStep) {
        values.push(v);
      }
      variants = generateLinearSweep(base, customSweepParam, customSweepParam, values, 'custom');
    }
    return {
      id: 'EXP-CUSTOM-SWEEP',
      name: customSweepMode === 'random' ? 'Exploración Aleatoria (PRNG)' : 'Barrido Personalizado',
      category: 'custom-sweep',
      description: customSweepMode === 'random'
        ? `Muestreo pseudoaleatorio reproducible (Semilla ${customSeed}) de ${customSweepParam} en [${customSweepMin}, ${customSweepMax}].`
        : `Barrido lineal del parámetro ${customSweepParam} de ${customSweepMin} a ${customSweepMax} en pasos de ${customSweepStep}.`,
      hypothesis: 'Evaluación de sensibilidad y linealidad visual del parámetro seleccionado.',
      baseConfig: base,
      variants: variants.slice(0, batchLimit),
      totalVariants: Math.min(variants.length, batchLimit),
    };
  }, [selectedExperimentId, batchLimit, customSweepMode, customSweepParam, customSweepMin, customSweepMax, customSweepStep, customSeed]);

  // Original Image Data URL memo
  const originalDataUrl = useMemo(() => {
    if (!originalImage) return '';
    return rgbaToDataURL(originalImage.data, originalImage.width, originalImage.height);
  }, [originalImage]);

  // Selected Variant memo
  const selectedVariant = useMemo(() => {
    if (!results.length) return null;
    if (selectedVariantId) {
      return results.find((r) => r.variantId === selectedVariantId) || results[0];
    }
    return results[0];
  }, [results, selectedVariantId]);

  // Ranked Results Memo with explicit configurable weights
  const rankedResults = useMemo(() => {
    return results.map((item) => {
      const score = calculateVariantRankingScore(item.metrics, rankingWeights);
      return {
        ...item,
        score,
      };
    }).sort((a, b) => b.score.compositeScore - a.score.compositeScore);
  }, [results, rankingWeights]);

  // Filtered gallery variants
  const filteredVariants = useMemo(() => {
    if (!searchQuery.trim()) return rankedResults;
    const q = searchQuery.toLowerCase();
    return rankedResults.filter((v) =>
      v.name.toLowerCase().includes(q) ||
      v.description.toLowerCase().includes(q) ||
      Object.keys(v.changedParams).some((k) => k.toLowerCase().includes(q))
    );
  }, [rankedResults, searchQuery]);

  // Amplified difference image generator memo
  const diffDataUrl = useMemo(() => {
    if (!originalImage || !selectedVariant) return '';
    const w = selectedVariant.width;
    const h = selectedVariant.height;
    const originalArr = originalImage.data;
    const targetArr = selectedVariant.outputRgba;

    const diffArr = new Uint8Array(w * h * 4);
    const n = w * h * 4;

    for (let i = 0; i < n; i += 4) {
      // Channel absolute difference * multiplier
      diffArr[i] = Math.min(255, Math.abs(originalArr[i] - targetArr[i]) * diffMultiplier);
      diffArr[i + 1] = Math.min(255, Math.abs(originalArr[i + 1] - targetArr[i + 1]) * diffMultiplier);
      diffArr[i + 2] = Math.min(255, Math.abs(originalArr[i + 2] - targetArr[i + 2]) * diffMultiplier);
      diffArr[i + 3] = 255;
    }

    return rgbaToDataURL(diffArr, w, h);
  }, [originalImage, selectedVariant, diffMultiplier]);

  // Start Batch Execution
  const handleStartBatch = useCallback(async () => {
    if (!originalImage) {
      showToast('Por favor carga una imagen en el viewport principal antes de ejecutar experimentos.');
      return;
    }

    setIsExecuting(true);
    setProgress(null);
    setResults([]);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const batchResults = await executeLabBatch({
        originalImage,
        variants: currentPlan.variants,
        maxDimension: useFastPreview ? 600 : undefined,
        abortSignal: controller.signal,
        onProgress: (p) => setProgress(p),
        onVariantCompleted: (variant) => {
          setResults((prev) => [...prev, variant]);
        },
      });

      setResults(batchResults);
      if (batchResults.length > 0) {
        setSelectedVariantId(batchResults[0].variantId);
        setActiveTab('gallery');
        showToast(`¡Lote completado! ${batchResults.length} variantes procesadas con éxito.`);
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        showToast('Ejecución detenida por el usuario.');
      } else {
        showToast(`Error al procesar lote: ${String(err)}`);
      }
    } finally {
      setIsExecuting(false);
      abortControllerRef.current = null;
    }
  }, [originalImage, currentPlan, useFastPreview, showToast]);

  // Cancel Batch Execution
  const handleCancelBatch = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  // Save current results as an Experiment session
  const handleSaveCurrentExperiment = useCallback(() => {
    if (!results.length || !originalImage) return;

    const winning = rankedResults[0];
    const experimentToStore: StoredExperiment = {
      id: `${currentPlan.id}-${Date.now().toString(36)}`,
      name: currentPlan.name,
      category: currentPlan.category,
      description: currentPlan.description,
      timestamp: Date.now(),
      isoDate: new Date().toISOString(),
      inputImage: {
        name: 'Workspace Input',
        width: originalImage.width,
        height: originalImage.height,
      },
      baseConfig: currentPlan.baseConfig,
      backend: 'Web Worker Pipeline',
      totalVariants: results.length,
      winningVariantId: winning?.variantId,
      variants: results.map((r) => {
        const spec = currentPlan.variants.find((v) => v.id === r.variantId);
        return {
          id: r.variantId,
          name: r.name,
          description: r.description,
          changedParams: r.changedParams,
          config: spec ? spec.config : currentPlan.baseConfig,
          metrics: r.metrics,
          durationMs: r.durationMs,
          dataUrl: r.dataUrl,
        };
      }),
    };

    saveExperimentToStorage(experimentToStore);
    setStoredExperiments(loadStoredExperiments());
    showToast('Experimento guardado en el historial de almacenamiento local.');
  }, [results, originalImage, currentPlan, rankedResults, showToast]);

  // Convert variant to Preset
  const handleCreatePresetFromVariant = useCallback(
    (variantResult: RenderedVariantResult) => {
      const spec = currentPlan.variants.find((v) => v.id === variantResult.variantId);
      if (!spec) return;

      const storedVar: StoredVariant = {
        id: variantResult.variantId,
        name: variantResult.name,
        description: variantResult.description,
        changedParams: variantResult.changedParams,
        config: spec.config,
        metrics: variantResult.metrics,
        durationMs: variantResult.durationMs,
      };

      const preset = convertVariantToPreset(storedVar);

      if (onSavePreset) {
        onSavePreset(preset);
        showToast(`Preset "${preset.name}" creado y guardado en tu biblioteca.`);
      } else {
        // Fallback to localStorage directly
        try {
          const raw = localStorage.getItem('ditherstudio_user_presets');
          const list = raw ? JSON.parse(raw) : [];
          list.unshift(preset);
          localStorage.setItem('ditherstudio_user_presets', JSON.stringify(list));
          showToast(`Preset "${preset.name}" guardado exitosamente.`);
        } catch (e) {
          showToast('Error al guardar preset: ' + String(e));
        }
      }
    },
    [currentPlan, onSavePreset, showToast]
  );

  // Split Slider drag handler
  const handleSplitMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDraggingSplitRef.current || !splitContainerRef.current) return;
    const rect = splitContainerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSplitPos(pct);
  }, []);

  const handleSplitMouseUp = useCallback(() => {
    isDraggingSplitRef.current = false;
  }, []);

  if (!isOpen) return null;

  return (
    <div className="vl-modal-backdrop" onMouseMove={handleSplitMouseMove} onMouseUp={handleSplitMouseUp}>
      <div ref={dialogRef} className="vl-container" role="dialog" aria-modal="true" aria-label="Visual Lab" tabIndex={-1}>
        {/* Header */}
        <header className="vl-header">
          <div className="vl-title-group">
            <div className="vl-title">
              <FlaskConical size={20} color="var(--ds-accent-cyan, #00f0ff)" />
              <span>VISUAL LAB</span>
              <span className="vl-badge">Sprint 6</span>
            </div>
            <div className="vl-subtitle">
              Laboratorio de experimentación visual sistemática, métricas reproducibles y calibración
            </div>
          </div>

          {/* Tab Navigation */}
          <nav className="vl-tab-nav">
            <button
              className={`vl-tab-btn ${activeTab === 'planner' ? 'active' : ''}`}
              onClick={() => setActiveTab('planner')}
            >
              <Sliders size={15} />
              <span>1. Diseñar Barrido</span>
            </button>
            <button
              className={`vl-tab-btn ${activeTab === 'gallery' ? 'active' : ''}`}
              onClick={() => setActiveTab('gallery')}
            >
              <Award size={15} />
              <span>2. Galería & Ranking ({results.length})</span>
            </button>
            <button
              className={`vl-tab-btn ${activeTab === 'inspector' ? 'active' : ''}`}
              onClick={() => setActiveTab('inspector')}
            >
              <Columns2 size={15} />
              <span>3. Comparador Visual</span>
            </button>
            <button
              className={`vl-tab-btn ${activeTab === 'storage' ? 'active' : ''}`}
              onClick={() => setActiveTab('storage')}
            >
              <Layers size={15} />
              <span>4. Historial & Presets</span>
            </button>
          </nav>

          <button className="vl-close-btn" onClick={onClose} title="Cerrar Visual Lab">
            <X size={18} />
          </button>
        </header>

        {/* Body Content */}
        <div className="vl-body">
          {/* TAB 1: EXPERIMENT PLANNER */}
          {activeTab === 'planner' && (
            <div className="vl-planner-layout">
              {/* Sidebar */}
              <aside className="vl-planner-sidebar">
                <div className="vl-section-title">
                  <FlaskConical size={15} />
                  <span>Seleccionar Experimento</span>
                </div>

                <div
                  className={`vl-exp-card ${selectedExperimentId === 'EXP-01-HIGH-DENSITY-MONO' ? 'selected' : ''}`}
                  onClick={() => setSelectedExperimentId('EXP-01-HIGH-DENSITY-MONO')}
                >
                  <div className="vl-exp-card-header">
                    <span>Exp 01: High Density Mono</span>
                    <span className="vl-badge">Prioridad 1</span>
                  </div>
                  <div className="vl-exp-card-desc">
                    Micro-puntos uniformes, frecuencia de celda fina, sharpen mask y preservación de sombras fotográficas.
                  </div>
                </div>

                <div
                  className={`vl-exp-card ${selectedExperimentId === 'EXP-02-GOLDEN-TONAL' ? 'selected' : ''}`}
                  onClick={() => setSelectedExperimentId('EXP-02-GOLDEN-TONAL')}
                >
                  <div className="vl-exp-card-header">
                    <span>Exp 02: Golden Tonal</span>
                    <span style={{ fontSize: '0.7rem', color: '#ffd700' }}>Oro Metálico</span>
                  </div>
                  <div className="vl-exp-card-desc">
                    Tinta oro (#D4AF37) sobre fondo negro, respuesta gamma no lineal y retención de medios tonos.
                  </div>
                </div>

                <div
                  className={`vl-exp-card ${selectedExperimentId === 'EXP-03-RETRO-MULTICOLOR' ? 'selected' : ''}`}
                  onClick={() => setSelectedExperimentId('EXP-03-RETRO-MULTICOLOR')}
                >
                  <div className="vl-exp-card-header">
                    <span>Exp 03: Retro Multicolor</span>
                    <span style={{ fontSize: '0.7rem', color: '#ff007f' }}>3-16 Colores</span>
                  </div>
                  <div className="vl-exp-card-desc">
                    Cuantización en paletas de 4 (GameBoy, CGA), 8 (Pastel) y 16 tonos, matrices Bayer vs difusión.
                  </div>
                </div>

                <div
                  className={`vl-exp-card ${selectedExperimentId === 'EXP-CUSTOM-SWEEP' ? 'selected' : ''}`}
                  onClick={() => setSelectedExperimentId('EXP-CUSTOM-SWEEP')}
                >
                  <div className="vl-exp-card-header">
                    <span>Barrido Personalizado</span>
                    <Sliders size={14} />
                  </div>
                  <div className="vl-exp-card-desc">
                    Explora libremente cualquier parámetro del motor definiendo rango [min, max, paso].
                  </div>
                </div>

                {/* Batch Options */}
                <div className="vl-section-title" style={{ marginTop: '0.5rem' }}>
                  <Sliders size={15} />
                  <span>Configuración de Lote</span>
                </div>

                <div className="vl-control-row">
                  <label className="vl-label">Límite de Seguridad (Máx Variantes):</label>
                  <select
                    className="vl-select"
                    value={batchLimit}
                    onChange={(e) => setBatchLimit(Number(e.target.value))}
                    disabled={isExecuting}
                  >
                    <option value={6}>6 variantes (Ultra rápido)</option>
                    <option value={12}>12 variantes (Recomendado)</option>
                    <option value={18}>18 variantes (Estándar)</option>
                    <option value={24}>24 variantes (Profundo)</option>
                    <option value={36}>36 variantes (Máximo seguro)</option>
                  </select>
                </div>

                <div className="vl-control-row">
                  <label className="vl-label">Modo de Exploración:</label>
                  <select
                    className="vl-select"
                    value={useFastPreview ? 'proxy' : 'full'}
                    onChange={(e) => setUseFastPreview(e.target.value === 'proxy')}
                    disabled={isExecuting}
                  >
                    <option value="proxy">⚡ Preview Proxy (600px - Rápido)</option>
                    <option value="full">🔍 Resolución Completa (Original)</option>
                  </select>
                </div>

                {selectedExperimentId === 'EXP-CUSTOM-SWEEP' && (
                  <>
                    <div className="vl-control-row">
                      <label className="vl-label">Estrategia de Generación:</label>
                      <select
                        className="vl-select"
                        value={customSweepMode}
                        onChange={(e) => setCustomSweepMode(e.target.value as 'linear' | 'random')}
                        disabled={isExecuting}
                      >
                        <option value="linear">Barrido Lineal (Uniforme)</option>
                        <option value="random">Muestreo PRNG (Semilla Reproducible)</option>
                      </select>
                    </div>

                    {customSweepMode === 'random' && (
                      <div className="vl-control-row">
                        <label className="vl-label">Semilla PRNG (Seed):</label>
                        <input
                          type="number"
                          className="vl-input"
                          value={customSeed}
                          onChange={(e) => setCustomSeed(Number(e.target.value))}
                        />
                      </div>
                    )}
                    <div className="vl-control-row">
                      <label className="vl-label">Parámetro a Barrer:</label>
                      <select
                        className="vl-select"
                        value={customSweepParam}
                        onChange={(e) => setCustomSweepParam(e.target.value)}
                        disabled={isExecuting}
                      >
                        <option value="adjustments.contrast">Contraste (-100 a 100)</option>
                        <option value="adjustments.gamma">Gamma (0.2 a 3.0)</option>
                        <option value="adjustments.sharpenStrength">Sharpen Strength (0 a 100)</option>
                        <option value="adjustments.noise">Noise Amount (0 a 100)</option>
                        <option value="adjustments.blur">Blur Radius (0 a 5)</option>
                        <option value="halftoneConfig.frequency">Frecuencia Semitono (4 a 48)</option>
                        <option value="halftoneConfig.intensity">Intensidad Semitono (0.5 a 2.0)</option>
                        <option value="patternScale">Escala de Celda (1, 2, 4, 8)</option>
                      </select>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.4rem' }}>
                      <div className="vl-control-row">
                        <label className="vl-label">Min:</label>
                        <input
                          type="number"
                          className="vl-input"
                          value={customSweepMin}
                          onChange={(e) => setCustomSweepMin(Number(e.target.value))}
                        />
                      </div>
                      <div className="vl-control-row">
                        <label className="vl-label">Max:</label>
                        <input
                          type="number"
                          className="vl-input"
                          value={customSweepMax}
                          onChange={(e) => setCustomSweepMax(Number(e.target.value))}
                        />
                      </div>
                      <div className="vl-control-row">
                        <label className="vl-label">Paso:</label>
                        <input
                          type="number"
                          className="vl-input"
                          value={customSweepStep}
                          onChange={(e) => setCustomSweepStep(Number(e.target.value))}
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* Execution Buttons */}
                <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {!isExecuting ? (
                    <button className="vl-btn-primary" onClick={handleStartBatch}>
                      <Play size={16} fill="currentColor" />
                      <span>Iniciar Experimento ({currentPlan.variants.length} variantes)</span>
                    </button>
                  ) : (
                    <button className="vl-btn-danger" onClick={handleCancelBatch}>
                      <Square size={16} fill="currentColor" />
                      <span>Detener / Cancelar Lote</span>
                    </button>
                  )}
                </div>
              </aside>

              {/* Main Workspace */}
              <main className="vl-planner-main">
                <div className="vl-hero-box">
                  <div className="vl-hero-title">{currentPlan.name}</div>
                  <div className="vl-hero-hypothesis">
                    <strong>Hipótesis de Trabajo:</strong> {currentPlan.hypothesis}
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--ds-text-muted, #7d8590)', margin: 0 }}>
                    {currentPlan.description}
                  </p>
                </div>

                {/* Execution Progress */}
                {isExecuting && progress && (
                  <div className="vl-progress-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                      <span style={{ fontWeight: 700, color: 'var(--ds-accent-cyan, #00f0ff)' }}>
                        Procesando: {progress.currentVariantName}
                      </span>
                      <span>
                        {progress.currentIndex} de {progress.totalVariants} ({progress.percent}%)
                      </span>
                    </div>
                    <div className="vl-progress-bar-bg">
                      <div className="vl-progress-bar-fill" style={{ width: `${progress.percent}%` }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', opacity: 0.7 }}>
                      <span>Tiempo transcurrido: {progress.elapsedMs} ms</span>
                      <span>Tiempo estimado restante: {progress.estimatedRemainingMs} ms</span>
                    </div>
                  </div>
                )}

                {/* Planned Variants List */}
                <div>
                  <div className="vl-section-title">
                    <Sliders size={15} />
                    <span>Plan de Variantes Generadas ({currentPlan.variants.length})</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.8rem', marginTop: '0.8rem' }}>
                    {currentPlan.variants.map((v, idx) => (
                      <div
                        key={v.id}
                        style={{
                          padding: '0.75rem',
                          background: 'var(--ds-bg-elevated, #161922)',
                          border: '1px solid var(--ds-border, #242936)',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                        }}
                      >
                        <div style={{ fontWeight: 700, marginBottom: '0.3rem', color: 'var(--ds-accent-cyan, #00f0ff)' }}>
                          #{idx + 1}: {v.name}
                        </div>
                        <div style={{ color: 'var(--ds-text-muted, #7d8590)', fontSize: '0.7rem' }}>
                          {v.description}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </main>
            </div>
          )}

          {/* TAB 2: VARIANT GALLERY & RANKING */}
          {activeTab === 'gallery' && (
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              {/* Gallery Toolbar */}
              <div className="vl-gallery-toolbar">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flex: 1, maxWidth: 400 }}>
                  <Search size={16} color="var(--ds-text-muted, #7d8590)" />
                  <input
                    type="text"
                    className="vl-input"
                    placeholder="Buscar variantes por nombre o parámetro..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{ width: '100%' }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                  <button
                    className="vl-btn-sm"
                    onClick={() => setShowWeightsConfig(!showWeightsConfig)}
                    style={{ background: showWeightsConfig ? 'var(--ds-accent-cyan, #00f0ff)' : undefined, color: showWeightsConfig ? '#000' : undefined }}
                  >
                    <Sliders size={14} />
                    <span>Ponderación Transparente</span>
                  </button>

                  <button className="vl-btn-sm" onClick={handleSaveCurrentExperiment} disabled={!results.length}>
                    <Layers size={14} />
                    <span>Guardar Lote en Historial</span>
                  </button>
                </div>
              </div>

              {/* Explicit Ranking Weights Bar */}
              {showWeightsConfig && (
                <div className="vl-weights-box" style={{ margin: '1rem 1.5rem 0' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, display: 'flex', justifyContent: 'space-between' }}>
                    <span>⚖️ Ponderación Multicriterio de Laboratorio (Pesos Explícitos)</span>
                    <span style={{ fontSize: '0.7rem', opacity: 0.7 }}>Ajuste interno para ordenar candidatos</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', fontSize: '0.72rem' }}>
                    <div>
                      <label>Fidelidad SSIM ({Math.round(rankingWeights.ssimWeight * 100)}%):</label>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={rankingWeights.ssimWeight}
                        onChange={(e) => setRankingWeights((w) => ({ ...w, ssimWeight: Number(e.target.value) }))}
                        style={{ width: '100%' }}
                      />
                    </div>
                    <div>
                      <label>Conservación Bordes ({Math.round(rankingWeights.edgeWeight * 100)}%):</label>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={rankingWeights.edgeWeight}
                        onChange={(e) => setRankingWeights((w) => ({ ...w, edgeWeight: Number(e.target.value) }))}
                        style={{ width: '100%' }}
                      />
                    </div>
                    <div>
                      <label>Entropía Espacial ({Math.round(rankingWeights.entropyWeight * 100)}%):</label>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={rankingWeights.entropyWeight}
                        onChange={(e) => setRankingWeights((w) => ({ ...w, entropyWeight: Number(e.target.value) }))}
                        style={{ width: '100%' }}
                      />
                    </div>
                    <div>
                      <label>Densidad de Tinta ({Math.round(rankingWeights.inkDensityWeight * 100)}%):</label>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={rankingWeights.inkDensityWeight}
                        onChange={(e) => setRankingWeights((w) => ({ ...w, inkDensityWeight: Number(e.target.value) }))}
                        style={{ width: '100%' }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Cards Grid */}
              <div className="vl-gallery-grid">
                {filteredVariants.map((item, idx) => (
                  <div
                    key={item.variantId}
                    className={`vl-variant-card ${idx === 0 ? 'winner' : ''}`}
                  >
                    <div
                      className="vl-variant-preview-container"
                      onClick={() => {
                        setSelectedVariantId(item.variantId);
                        setActiveTab('inspector');
                      }}
                      title="Clic para inspeccionar en Comparador Detallado"
                    >
                      <img src={item.dataUrl} alt={item.name} className="vl-variant-img" />
                      {idx === 0 && (
                        <div
                          style={{
                            position: 'absolute',
                            top: 8,
                            left: 8,
                            background: '#ffd700',
                            color: '#000',
                            fontWeight: 800,
                            fontSize: '0.65rem',
                            padding: '0.15rem 0.4rem',
                            borderRadius: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                          }}
                        >
                          <Award size={12} />
                          <span>#1 Ranking Relativo</span>
                        </div>
                      )}
                      <div
                        style={{
                          position: 'absolute',
                          bottom: 8,
                          right: 8,
                          background: 'rgba(0,0,0,0.7)',
                          color: '#fff',
                          fontSize: '0.65rem',
                          padding: '0.1rem 0.35rem',
                          borderRadius: '3px',
                        }}
                      >
                        {item.durationMs}ms
                      </div>
                    </div>

                    <div className="vl-variant-card-body">
                      <div className="vl-variant-name">{item.name}</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--ds-text-muted, #7d8590)' }}>
                        {item.description}
                      </div>

                      <div className="vl-metrics-pill-grid">
                        <div className="vl-metric-pill">
                          <span className="vl-metric-pill-label">SSIM:</span>
                          <span className="vl-metric-pill-val">{item.metrics.ssim.toFixed(3)}</span>
                        </div>
                        <div className="vl-metric-pill">
                          <span className="vl-metric-pill-label">Bordes:</span>
                          <span className="vl-metric-pill-val">{item.metrics.edgePreservationRatio.toFixed(2)}x</span>
                        </div>
                        <div className="vl-metric-pill">
                          <span className="vl-metric-pill-label">Tinta:</span>
                          <span className="vl-metric-pill-val">{item.metrics.inkDensityTarget.toFixed(1)}%</span>
                        </div>
                        <div className="vl-metric-pill">
                          <span className="vl-metric-pill-label">Entropía:</span>
                          <span className="vl-metric-pill-val">{item.metrics.spatialEntropyTarget.toFixed(2)}b</span>
                        </div>
                      </div>

                      <div className="vl-card-actions">
                        <button
                          className="vl-btn-sm"
                          onClick={() => {
                            setSelectedVariantId(item.variantId);
                            setActiveTab('inspector');
                          }}
                        >
                          <Columns2 size={13} />
                          <span>Inspeccionar</span>
                        </button>
                        <button
                          className="vl-btn-sm"
                          onClick={() => handleCreatePresetFromVariant(item)}
                          title="Convertir esta configuración en un Preset oficial"
                        >
                          <Sparkles size={13} color="#ffd700" />
                          <span>Preset</span>
                        </button>
                        <button
                          className="vl-btn-sm"
                          onClick={() => {
                            const spec = currentPlan.variants.find((v) => v.id === item.variantId);
                            if (spec && onApplyConfigToMain) {
                              onApplyConfigToMain(spec.config);
                              showToast('Configuración aplicada al editor principal.');
                            }
                          }}
                          title="Cargar esta configuración en el editor activo"
                        >
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: DEEP COMPARISON INSPECTOR */}
          {activeTab === 'inspector' && selectedVariant && (
            <div className="vl-inspector-layout">
              {/* Viewport Area */}
              <div className="vl-viewport-area">
                {/* Viewport Toolbar */}
                <div className="vl-viewport-toolbar">
                  {/* Mode Selector */}
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button
                      className={`vl-btn-sm ${comparisonMode === 'side-by-side' ? 'active' : ''}`}
                      onClick={() => setComparisonMode('side-by-side')}
                    >
                      <Columns2 size={13} />
                      <span>Lado a Lado</span>
                    </button>
                    <button
                      className={`vl-btn-sm ${comparisonMode === 'split-slider' ? 'active' : ''}`}
                      onClick={() => setComparisonMode('split-slider')}
                    >
                      <Sliders size={13} />
                      <span>Split Slider</span>
                    </button>
                    <button
                      className={`vl-btn-sm ${comparisonMode === 'overlay' ? 'active' : ''}`}
                      onClick={() => setComparisonMode('overlay')}
                    >
                      <Layers size={13} />
                      <span>Superposición</span>
                    </button>
                    <button
                      className={`vl-btn-sm ${comparisonMode === 'diff-amplified' ? 'active' : ''}`}
                      onClick={() => setComparisonMode('diff-amplified')}
                    >
                      <Search size={13} />
                      <span>Diferencia (x{diffMultiplier})</span>
                    </button>
                  </div>

                  {/* Zoom Controls */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <button
                      className={`vl-btn-sm ${zoomLevel === 1.0 ? 'active' : ''}`}
                      onClick={() => setZoomLevel(1.0)}
                      title="Vista 100% (1:1 Píxel Real)"
                    >
                      <span>100%</span>
                    </button>
                    <button
                      className={`vl-btn-sm ${zoomLevel === 4.0 ? 'active' : ''}`}
                      onClick={() => setZoomLevel(4.0)}
                      title="Vista 400% (Estructura de Micro-Grano)"
                    >
                      <span>400%</span>
                    </button>
                    <button
                      className="vl-btn-sm"
                      onClick={() => setZoomLevel((z) => Math.max(0.25, z - 0.25))}
                      title="Reducir zoom"
                    >
                      <ZoomOut size={13} />
                    </button>
                    <span style={{ fontSize: '0.72rem', minWidth: 40, textAlign: 'center' }}>
                      {Math.round(zoomLevel * 100)}%
                    </span>
                    <button
                      className="vl-btn-sm"
                      onClick={() => setZoomLevel((z) => Math.min(8.0, z + 0.25))}
                      title="Aumentar zoom"
                    >
                      <ZoomIn size={13} />
                    </button>
                  </div>
                </div>

                {/* Sub-toolbar for secondary controls */}
                <div style={{ padding: '0.4rem 1rem', background: '#0e1017', borderBottom: '1px solid var(--ds-border, #242936)', display: 'flex', alignItems: 'center', gap: '1.5rem', fontSize: '0.75rem' }}>
                  {comparisonMode === 'split-slider' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span>División:</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={splitPos}
                        onChange={(e) => setSplitPos(Number(e.target.value))}
                        style={{ width: 140 }}
                      />
                      <span>{Math.round(splitPos)}%</span>
                    </div>
                  )}

                  {comparisonMode === 'overlay' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span>Opacidad de Variante:</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={overlayOpacity}
                        onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                        style={{ width: 140 }}
                      />
                      <span>{Math.round(overlayOpacity)}%</span>
                    </div>
                  )}

                  {comparisonMode === 'diff-amplified' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span>Amplificación de Error:</span>
                      <button
                        className={`vl-btn-sm ${diffMultiplier === 1 ? 'active' : ''}`}
                        onClick={() => setDiffMultiplier(1)}
                      >
                        1x
                      </button>
                      <button
                        className={`vl-btn-sm ${diffMultiplier === 5 ? 'active' : ''}`}
                        onClick={() => setDiffMultiplier(5)}
                      >
                        5x
                      </button>
                      <button
                        className={`vl-btn-sm ${diffMultiplier === 10 ? 'active' : ''}`}
                        onClick={() => setDiffMultiplier(10)}
                      >
                        10x
                      </button>
                    </div>
                  )}
                </div>

                {/* Interactive Stage */}
                <div className="vl-viewport-stage">
                  {/* Mode 1: Side by Side */}
                  {comparisonMode === 'side-by-side' && (
                    <div style={{ display: 'flex', gap: '1rem', width: '100%', height: '100%', padding: '1rem', boxSizing: 'border-box' }}>
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', overflow: 'hidden' }}>
                        <span style={{ fontSize: '0.75rem', marginBottom: '0.4rem', color: 'var(--ds-text-muted, #7d8590)' }}>
                          Original ({originalImage?.width}x{originalImage?.height})
                        </span>
                        <div style={{ overflow: 'auto', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
                          <img
                            src={originalDataUrl}
                            alt="Original"
                            style={{
                              transform: `scale(${zoomLevel})`,
                              transformOrigin: 'center center',
                              imageRendering: 'pixelated',
                              maxWidth: '100%',
                              maxHeight: '100%',
                            }}
                          />
                        </div>
                      </div>

                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', overflow: 'hidden' }}>
                        <span style={{ fontSize: '0.75rem', marginBottom: '0.4rem', color: 'var(--ds-accent-cyan, #00f0ff)' }}>
                          {selectedVariant.name}
                        </span>
                        <div style={{ overflow: 'auto', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
                          <img
                            src={selectedVariant.dataUrl}
                            alt="Variante"
                            style={{
                              transform: `scale(${zoomLevel})`,
                              transformOrigin: 'center center',
                              imageRendering: 'pixelated',
                              maxWidth: '100%',
                              maxHeight: '100%',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Mode 2: Split Slider */}
                  {comparisonMode === 'split-slider' && (
                    <div
                      ref={splitContainerRef}
                      className="vl-split-container"
                      onMouseDown={() => (isDraggingSplitRef.current = true)}
                      style={{ cursor: 'ew-resize' }}
                    >
                      {/* Target/Processed underneath */}
                      <img
                        src={selectedVariant.dataUrl}
                        alt="Variante"
                        style={{
                          transform: `scale(${zoomLevel})`,
                          transformOrigin: 'center center',
                          imageRendering: 'pixelated',
                          display: 'block',
                        }}
                      />

                      {/* Original on top, clipped */}
                      <div
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          right: 0,
                          bottom: 0,
                          overflow: 'hidden',
                          clipPath: `inset(0 ${100 - splitPos}% 0 0)`,
                        }}
                      >
                        <img
                          src={originalDataUrl}
                          alt="Original"
                          style={{
                            transform: `scale(${zoomLevel})`,
                            transformOrigin: 'center center',
                            imageRendering: 'pixelated',
                            display: 'block',
                          }}
                        />
                      </div>

                      {/* Slider Line */}
                      <div className="vl-split-slider-line" style={{ left: `${splitPos}%` }}>
                        <div className="vl-split-handle">↔</div>
                      </div>
                    </div>
                  )}

                  {/* Mode 3: Overlay with Opacity */}
                  {comparisonMode === 'overlay' && (
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <img
                        src={originalDataUrl}
                        alt="Original"
                        style={{
                          transform: `scale(${zoomLevel})`,
                          transformOrigin: 'center center',
                          imageRendering: 'pixelated',
                          display: 'block',
                        }}
                      />
                      <img
                        src={selectedVariant.dataUrl}
                        alt="Variante"
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          transform: `scale(${zoomLevel})`,
                          transformOrigin: 'center center',
                          imageRendering: 'pixelated',
                          opacity: overlayOpacity / 100,
                          display: 'block',
                        }}
                      />
                    </div>
                  )}

                  {/* Mode 4: Amplified Difference */}
                  {comparisonMode === 'diff-amplified' && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <img
                        src={diffDataUrl}
                        alt="Mapa de Error Diferencial"
                        style={{
                          transform: `scale(${zoomLevel})`,
                          transformOrigin: 'center center',
                          imageRendering: 'pixelated',
                          display: 'block',
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Inspector Sidebar: Metrics & Documentation */}
              <aside className="vl-inspector-sidebar">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="vl-section-title" style={{ margin: 0 }}>
                    <Award size={16} />
                    <span>Métricas Reproducibles</span>
                  </div>
                  <button
                    className="vl-btn-sm"
                    onClick={() => handleCreatePresetFromVariant(selectedVariant)}
                  >
                    <Sparkles size={13} color="#ffd700" />
                    <span>Crear Preset</span>
                  </button>
                </div>

                {/* Metrics Table */}
                <table className="vl-metrics-table">
                  <thead>
                    <tr>
                      <th>Métrica</th>
                      <th>Valor</th>
                      <th>Info</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <strong>SSIM (Luminancia)</strong>
                      </td>
                      <td style={{ color: 'var(--ds-accent-cyan, #00f0ff)', fontWeight: 700 }}>
                        {selectedVariant.metrics.ssim.toFixed(4)}
                      </td>
                      <td>
                        <button
                          className="vl-btn-sm"
                          style={{ padding: '0.1rem 0.3rem' }}
                          onClick={() => setShowFormulaModal('ssim')}
                        >
                          <HelpCircle size={12} />
                        </button>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>MAE (Error Medio Abs.)</strong>
                      </td>
                      <td>{selectedVariant.metrics.mae.toFixed(2)} ({selectedVariant.metrics.maePercent.toFixed(1)}%)</td>
                      <td>
                        <button
                          className="vl-btn-sm"
                          style={{ padding: '0.1rem 0.3rem' }}
                          onClick={() => setShowFormulaModal('mae')}
                        >
                          <HelpCircle size={12} />
                        </button>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>RMSE (Raíz Error Cuadrático)</strong>
                      </td>
                      <td>{selectedVariant.metrics.rmse.toFixed(2)} ({selectedVariant.metrics.rmsePercent.toFixed(1)}%)</td>
                      <td>
                        <button
                          className="vl-btn-sm"
                          style={{ padding: '0.1rem 0.3rem' }}
                          onClick={() => setShowFormulaModal('rmse')}
                        >
                          <HelpCircle size={12} />
                        </button>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Densidad de Tinta</strong>
                      </td>
                      <td>
                        {selectedVariant.metrics.inkDensityTarget.toFixed(1)}%
                        <span style={{ fontSize: '0.65rem', opacity: 0.6, marginLeft: 4 }}>
                          (Δ {selectedVariant.metrics.inkDensityDelta > 0 ? '+' : ''}{selectedVariant.metrics.inkDensityDelta.toFixed(1)}%)
                        </span>
                      </td>
                      <td>
                        <button
                          className="vl-btn-sm"
                          style={{ padding: '0.1rem 0.3rem' }}
                          onClick={() => setShowFormulaModal('inkDensity')}
                        >
                          <HelpCircle size={12} />
                        </button>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Entropía Espacial (8x8)</strong>
                      </td>
                      <td>{selectedVariant.metrics.spatialEntropyTarget.toFixed(3)} bits</td>
                      <td>
                        <button
                          className="vl-btn-sm"
                          style={{ padding: '0.1rem 0.3rem' }}
                          onClick={() => setShowFormulaModal('spatialEntropy')}
                        >
                          <HelpCircle size={12} />
                        </button>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Contraste (σ Lum.)</strong>
                      </td>
                      <td>
                        {selectedVariant.metrics.contrastTarget.toFixed(1)}
                        <span style={{ fontSize: '0.65rem', opacity: 0.6, marginLeft: 4 }}>
                          (Orig: {selectedVariant.metrics.contrastRef.toFixed(1)})
                        </span>
                      </td>
                      <td>
                        <button
                          className="vl-btn-sm"
                          style={{ padding: '0.1rem 0.3rem' }}
                          onClick={() => setShowFormulaModal('contrast')}
                        >
                          <HelpCircle size={12} />
                        </button>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Bordes (Sobel Ratio)</strong>
                      </td>
                      <td style={{ color: selectedVariant.metrics.edgePreservationRatio >= 0.8 && selectedVariant.metrics.edgePreservationRatio <= 1.4 ? '#4ade80' : '#ffd700' }}>
                        {selectedVariant.metrics.edgePreservationRatio.toFixed(3)}x
                      </td>
                      <td>
                        <button
                          className="vl-btn-sm"
                          style={{ padding: '0.1rem 0.3rem' }}
                          onClick={() => setShowFormulaModal('edgePreservation')}
                        >
                          <HelpCircle size={12} />
                        </button>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Distancia Color (ΔE RGB)</strong>
                      </td>
                      <td>{selectedVariant.metrics.colorDifferenceRgb.toFixed(2)}</td>
                      <td>
                        <button
                          className="vl-btn-sm"
                          style={{ padding: '0.1rem 0.3rem' }}
                          onClick={() => setShowFormulaModal('colorDifference')}
                        >
                          <HelpCircle size={12} />
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Formula & Limitation Callout */}
                {showFormulaModal && selectedVariant.metrics.definitions[showFormulaModal] && (
                  <div className="vl-formula-callout">
                    <div style={{ fontWeight: 700, color: 'var(--ds-accent-cyan, #00f0ff)', marginBottom: '0.2rem' }}>
                      {selectedVariant.metrics.definitions[showFormulaModal].name}
                    </div>
                    <div style={{ fontFamily: 'var(--ds-font-mono, monospace)', fontSize: '0.68rem', marginBottom: '0.3rem' }}>
                      {selectedVariant.metrics.definitions[showFormulaModal].formula}
                    </div>
                    <div style={{ opacity: 0.8 }}>
                      <strong>Limitaciones:</strong> {selectedVariant.metrics.definitions[showFormulaModal].limitations}
                    </div>
                  </div>
                )}

                {/* Dual Histogram */}
                <div>
                  <div className="vl-section-title" style={{ fontSize: '0.75rem' }}>
                    <span>Histograma Tonal Comparado</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '0.4rem' }}>
                    {/* Original Histogram */}
                    <div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--ds-text-muted, #7d8590)', marginBottom: 2 }}>
                        Original
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-end', height: 35, gap: 1, background: '#0b0d13', padding: 2, borderRadius: 4 }}>
                        {selectedVariant.metrics.histogramRef.map((v, i) => {
                          const max = Math.max(...selectedVariant.metrics.histogramRef, 1);
                          return (
                            <div
                              key={i}
                              style={{
                                flex: 1,
                                height: `${(v / max) * 100}%`,
                                background: '#7d8590',
                                minHeight: v > 0 ? 1 : 0,
                              }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Variant Histogram */}
                    <div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--ds-accent-cyan, #00f0ff)', marginBottom: 2 }}>
                        {selectedVariant.name}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-end', height: 35, gap: 1, background: '#0b0d13', padding: 2, borderRadius: 4 }}>
                        {selectedVariant.metrics.histogramTarget.map((v, i) => {
                          const max = Math.max(...selectedVariant.metrics.histogramTarget, 1);
                          return (
                            <div
                              key={i}
                              style={{
                                flex: 1,
                                height: `${(v / max) * 100}%`,
                                background: 'var(--ds-accent-cyan, #00f0ff)',
                                minHeight: v > 0 ? 1 : 0,
                              }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Parameters of Current Variant */}
                <div>
                  <div className="vl-section-title" style={{ fontSize: '0.75rem' }}>
                    <span>Parámetros Activos</span>
                  </div>
                  <div style={{ background: '#0b0d13', padding: '0.6rem', borderRadius: 6, fontSize: '0.7rem' }}>
                    {Object.entries(selectedVariant.changedParams).map(([k, v]) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.15rem 0' }}>
                        <span style={{ color: 'var(--ds-text-muted, #7d8590)' }}>{k}:</span>
                        <span style={{ fontWeight: 600 }}>{String(v)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <button
                    className="vl-btn-sm"
                    onClick={() => {
                      const spec = currentPlan.variants.find((v) => v.id === selectedVariant.variantId);
                      if (spec) {
                        downloadVariantPng({
                          id: selectedVariant.variantId,
                          name: selectedVariant.name,
                          description: selectedVariant.description,
                          changedParams: selectedVariant.changedParams,
                          config: spec.config,
                          metrics: selectedVariant.metrics,
                          durationMs: selectedVariant.durationMs,
                          dataUrl: selectedVariant.dataUrl,
                        });
                      }
                    }}
                  >
                    <Download size={14} />
                    <span>Descargar Imagen PNG</span>
                  </button>
                </div>
              </aside>
            </div>
          )}

          {/* TAB 4: HISTORY & STORAGE */}
          {activeTab === 'storage' && (
            <div style={{ padding: '1.5rem', overflowY: 'auto', height: '100%', boxSizing: 'border-box' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
                    Historial de Sesiones de Experimentación
                  </h3>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ds-text-muted, #7d8590)', marginTop: 4 }}>
                    Sesiones registradas con metadatos JSON completos y trazabilidad de variantes
                  </div>
                </div>

                {results.length > 0 && (
                  <button className="vl-btn-primary" onClick={handleSaveCurrentExperiment}>
                    <Layers size={15} />
                    <span>Guardar Lote Actual ({results.length} variantes)</span>
                  </button>
                )}
              </div>

              {storedExperiments.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--ds-text-muted, #7d8590)' }}>
                  <Layers size={40} style={{ opacity: 0.3, marginBottom: '0.8rem' }} />
                  <div>No hay experimentos guardados aún.</div>
                  <div style={{ fontSize: '0.75rem', marginTop: 4 }}>
                    Ejecuta un lote en la pestaña "Diseñar Barrido" y guárdalo en tu historial.
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {storedExperiments.map((exp) => (
                    <div
                      key={exp.id}
                      style={{
                        background: 'var(--ds-bg-elevated, #161922)',
                        border: '1px solid var(--ds-border, #242936)',
                        borderRadius: '8px',
                        padding: '1.2rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                        <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--ds-accent-cyan, #00f0ff)' }}>
                          {exp.name}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--ds-text-muted, #7d8590)' }}>
                          {exp.description}
                        </div>
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.7rem', opacity: 0.7, marginTop: 4 }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <Clock size={12} />
                            {new Date(exp.timestamp).toLocaleString()}
                          </span>
                          <span>🖼️ {exp.totalVariants} Variantes</span>
                          <span>📐 {exp.inputImage.width}x{exp.inputImage.height}px</span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          className="vl-btn-sm"
                          onClick={() => exportExperimentAsJson(exp)}
                          title="Descargar paquete completo en JSON"
                        >
                          <FileJson size={14} />
                          <span>Exportar JSON</span>
                        </button>
                        <button
                          className="vl-btn-sm"
                          onClick={() => {
                            deleteStoredExperiment(exp.id);
                            setStoredExperiments(loadStoredExperiments());
                            showToast('Experimento eliminado del historial.');
                          }}
                          style={{ color: '#ff4d6d' }}
                          title="Eliminar sesión"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Global Toast within Visual Lab */}
        {toastMessage && (
          <div
            style={{
              position: 'absolute',
              bottom: 24,
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'var(--ds-bg-elevated, #161922)',
              border: '1px solid var(--ds-accent-cyan, #00f0ff)',
              color: '#ffffff',
              padding: '0.6rem 1.2rem',
              borderRadius: '999px',
              fontSize: '0.78rem',
              boxShadow: '0 10px 30px rgba(0,0,0,0.8)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              zIndex: 2000,
            }}
          >
            <CheckCircle2 size={15} color="var(--ds-accent-cyan, #00f0ff)" />
            <span>{toastMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
};
