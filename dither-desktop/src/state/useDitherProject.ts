
import { useState, useEffect, useRef, useCallback } from 'react';
import type {
  DitherConfig,
  Preset,
  HistoryItem,
  EngineStats,
  AppError,
  ExportSettings,
} from '../types';
import { BUILTIN_PRESETS } from '../engine/presets';
import { SAMPLE_IMAGES, type SampleImage } from '../engine/sample-images';
import {
  generatePreviewProxy,
  fileToImageData,
  resizeImageData,
  imageDataToBlob,
  triggerDownload,
} from '../engine/image-resizer';
import { executeDither, cancelPendingJobs } from '../engine/engine-bridge';
import { processDither } from '../engine/dither-algorithms';
import { resolveEffectivePalette } from '../engine/palettes';
import { ZipArchive } from '../engine/zip-archive';
import { iterateColorLayers } from '../engine/image-layers';
import { DEFAULT_ASCII_CONFIG } from '../engine/ascii-config';
import {
  plateToImageData,
  separateCMYK,
  type CMYKSeparationSettings,
} from '../engine/cmyk-separation';
import {
  buildProjectFile,
  loadSessionImage,
  loadSessionMetadata,
  parseProjectFile,
  saveSessionImage,
  saveSessionMetadata,
} from '../engine/project-storage';

const DEFAULT_CONFIG: DitherConfig = {
  ...BUILTIN_PRESETS[0].config,
  patternScale: 1,
  asciiConfig: { ...DEFAULT_ASCII_CONFIG },
};
const LOCALSTORAGE_PRESETS_KEY = 'ditherstudio_custom_presets_v1';

export function useDitherProject() {
  const [initialSession] = useState(() => loadSessionMetadata());

  // Image buffers
  const [originalImage, setOriginalImage] = useState<ImageData | null>(null);
  const [previewProxy, setPreviewProxy] = useState<ImageData | null>(null);
  const [ditheredImage, setDitheredImage] = useState<ImageData | null>(null);
  const [imageFileName, setImageFileName] = useState<string>(
    () => initialSession?.imageFileName ?? 'sample-radial'
  );

  // Parameters
  const [config, setConfigState] = useState<DitherConfig>(
    () => initialSession?.config ?? DEFAULT_CONFIG
  );

  // History stack
  const [history, setHistory] = useState<HistoryItem[]>(() =>
    initialSession?.history?.length
      ? initialSession.history
      : [
          {
            id: 'init-0',
            label: 'Initial preset',
            timestamp: Date.now(),
            config: DEFAULT_CONFIG,
          },
        ]
  );
  const [historyIndex, setHistoryIndex] = useState<number>(() => {
    if (!initialSession?.history?.length) return 0;
    return Math.max(0, Math.min(initialSession.history.length - 1, initialSession.historyIndex));
  });

  // Presets
  const [userPresets, setUserPresets] = useState<Preset[]>(() => {
    try {
      const stored = localStorage.getItem(LOCALSTORAGE_PRESETS_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Processing & performance
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [batchProgress, setBatchProgress] = useState<{ completed: number; total: number } | null>(null);
  const [stats, setStats] = useState<EngineStats | null>(null);
  const [error, setError] = useState<AppError | null>(null);

  // Viewport / UI state
  const [zoom, setZoom] = useState<number>(() => initialSession?.viewport?.zoom ?? 1.0);
  const [pan, setPan] = useState<{ x: number; y: number }>(
    () => initialSession?.viewport?.pan ?? { x: 0, y: 0 }
  );
  const [viewMode, setViewMode] = useState<'split' | 'side-by-side' | 'dither-only' | 'original-only'>(
    () => initialSession?.viewport?.viewMode ?? 'split'
  );
  const [splitPos, setSplitPos] = useState<number>(() => initialSession?.viewport?.splitPos ?? 0.5); // 0..1
  const [crispPixels, setCrispPixels] = useState<boolean>(
    () => initialSession?.viewport?.crispPixels ?? true
  );
  const [isPresetDrawerOpen, setIsPresetDrawerOpen] = useState<boolean>(false);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState<boolean>(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);

  // Debounce & job management refs
  const debounceTimerRef = useRef<number | null>(null);
  const activeProcessingRef = useRef<boolean>(false);
  const batchAbortControllerRef = useRef<AbortController | null>(null);
  const [batchErrorLog, setBatchErrorLog] = useState<{ fileName: string; message: string }[]>([]);

  // Error reporter
  const reportError = useCallback((message: string, type: 'error' | 'warning' | 'info' = 'error') => {
    setError({
      id: Math.random().toString(36).substring(2, 9),
      message,
      timestamp: Date.now(),
      type,
    });
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Set image and create downscaled preview proxy for real-time reactivity
  const setImage = useCallback((img: ImageData, name: string) => {
    cancelPendingJobs();
    setOriginalImage(img);
    setImageFileName(name);
    // Proxy downscaled to max 1024px for lightning-fast live preview
    const proxy = generatePreviewProxy(img, 1024);
    setPreviewProxy(proxy);
    // Reset pan & zoom
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
  }, []);

  // Load sample image
  const loadSample = useCallback(
    (sample: SampleImage) => {
      try {
        const img = sample.generate();
        setImage(img, sample.id);
      } catch (err: unknown) {
        reportError('Failed to generate sample image: ' + String(err));
      }
    },
    [setImage, reportError]
  );

  // Open project file (.ditherproj / .json)
  const openProject = useCallback(
    async (file: File) => {
      try {
        setIsProcessing(true);
        cancelPendingJobs();
        const rawText = await file.text();
        const { project, imageData } = await parseProjectFile(rawText);

        setImageFileName(project.imageFileName);
        setConfigState(project.config);
        setHistory(project.history);
        setHistoryIndex(project.historyIndex);
        setZoom(project.viewport.zoom);
        setPan(project.viewport.pan);
        setViewMode(project.viewport.viewMode);
        setSplitPos(project.viewport.splitPos);
        setCrispPixels(project.viewport.crispPixels);

        if (imageData) {
          setOriginalImage(imageData);
          setPreviewProxy(generatePreviewProxy(imageData, 1024));
        }
        clearError();
      } catch (err: unknown) {
        reportError(err instanceof Error ? err.message : 'Error al abrir el proyecto');
      } finally {
        setIsProcessing(false);
      }
    },
    [clearError, reportError]
  );

  // Save current project (.ditherproj)
  const saveProject = useCallback(() => {
    try {
      const project = buildProjectFile({
        imageFileName,
        originalImage,
        config,
        history,
        historyIndex,
        viewport: {
          zoom,
          pan,
          viewMode,
          splitPos,
          crispPixels,
        },
      });
      const blob = new Blob([JSON.stringify(project, null, 2)], {
        type: 'application/json',
      });
      const safeName = (imageFileName || 'proyecto').replace(/[^a-zA-Z0-9_-]+/g, '_');
      triggerDownload(blob, `${safeName}.ditherproj`);
    } catch (err: unknown) {
      reportError(err instanceof Error ? err.message : 'Error al guardar el proyecto');
    }
  }, [
    imageFileName,
    originalImage,
    config,
    history,
    historyIndex,
    zoom,
    pan,
    viewMode,
    splitPos,
    crispPixels,
    reportError,
  ]);

  // Load file from disk / drop
  const loadFile = useCallback(
    async (file: File) => {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.ditherproj') || lower.endsWith('.json')) {
        await openProject(file);
        return;
      }
      try {
        setIsProcessing(true);
        const img = await fileToImageData(file);
        const cleanName = file.name.replace(/\.[^/.]+$/, '');
        setImage(img, cleanName);
      } catch (err: unknown) {
        reportError(err instanceof Error ? err.message : 'Error reading image file');
      } finally {
        setIsProcessing(false);
      }
    },
    [openProject, setImage, reportError]
  );

  // Push history entry
  const pushConfigChange = useCallback((label: string, newConfig: DitherConfig) => {
    setConfigState(newConfig);
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      return [
        ...sliced,
        {
          id: Math.random().toString(36).substring(2, 9),
          label,
          timestamp: Date.now(),
          config: newConfig,
        },
      ];
    });
    setHistoryIndex((prev) => prev + 1);
  }, [historyIndex]);

  // Direct config update (e.g. while dragging sliders)
  const updateConfig = useCallback((updater: Partial<DitherConfig> | ((prev: DitherConfig) => DitherConfig), label?: string) => {
    setConfigState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
      if (label) {
        setHistory((h) => [
          ...h.slice(0, historyIndex + 1),
          {
            id: Math.random().toString(36).substring(2, 9),
            label,
            timestamp: Date.now(),
            config: next,
          },
        ]);
        setHistoryIndex((idx) => idx + 1);
      }
      return next;
    });
  }, [historyIndex]);

  // Undo / Redo
  const undo = useCallback(() => {
    if (historyIndex > 0) {
      const nextIdx = historyIndex - 1;
      setHistoryIndex(nextIdx);
      setConfigState(history[nextIdx].config);
    }
  }, [historyIndex, history]);

  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      setHistoryIndex(nextIdx);
      setConfigState(history[nextIdx].config);
    }
  }, [historyIndex, history]);

  const jumpToHistory = useCallback((index: number) => {
    if (index >= 0 && index < history.length) {
      setHistoryIndex(index);
      setConfigState(history[index].config);
    }
  }, [history]);

  // Presets management
  const applyPreset = useCallback((preset: Preset) => {
    pushConfigChange(`Preset: ${preset.name}`, preset.config);
  }, [pushConfigChange]);

  const saveUserPreset = useCallback((name: string, description: string = '') => {
    const newPreset: Preset = {
      id: 'custom-' + Date.now(),
      name,
      description,
      isBuiltin: false,
      createdAt: Date.now(),
      config: JSON.parse(JSON.stringify(config)),
    };
    setUserPresets((prev) => {
      const updated = [newPreset, ...prev];
      try {
        localStorage.setItem(LOCALSTORAGE_PRESETS_KEY, JSON.stringify(updated));
      } catch (e) {
        console.warn('Failed to save preset to localStorage', e);
      }
      return updated;
    });
  }, [config]);

  const deleteUserPreset = useCallback((id: string) => {
    setUserPresets((prev) => {
      const updated = prev.filter((p) => p.id !== id);
      try {
        localStorage.setItem(LOCALSTORAGE_PRESETS_KEY, JSON.stringify(updated));
      } catch (e) {
        console.warn('Failed to update localStorage', e);
      }
      return updated;
    });
  }, []);

  // Run preview dithering calculation
  // Uses downscaled previewProxy to guarantee UI stays buttery smooth and responsive
  useEffect(() => {
    const targetSource = previewProxy || originalImage;
    if (!targetSource) return;

    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = window.setTimeout(async () => {
      setIsProcessing(true);
      activeProcessingRef.current = true;

      try {
        const result = await executeDither(
          targetSource.width,
          targetSource.height,
          targetSource.data,
          config,
          () => {
            // Callback when job was canceled because of newer slider change
          }
        );

        // Convert returned RGBA byte array into ImageData
        const clamped = new Uint8ClampedArray(result.outputRgba.length);
        clamped.set(result.outputRgba);
        const outImgData = new ImageData(clamped, targetSource.width, targetSource.height);

        setDitheredImage(outImgData);
        setStats(result.stats);
        clearError();
      } catch (err: unknown) {
        if (err instanceof Error && err.message.includes('Canceled obsolete')) {
          // Normal behavior when sliding quickly
          return;
        }
        reportError(err instanceof Error ? err.message : 'Dithering failed');
      } finally {
        setIsProcessing(false);
        activeProcessingRef.current = false;
      }
    }, 16); // 16ms throttle (~60fps)

    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [previewProxy, originalImage, config, clearError, reportError]);

  // Initial load: restore persisted session image or pick the first sample image
  const hasInitializedRef = useRef(false);
  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;

    let cancelled = false;
    (async () => {
      const restored = await loadSessionImage();
      if (cancelled) return;
      if (restored) {
        setOriginalImage(restored);
        setPreviewProxy(generatePreviewProxy(restored, 1024));
      } else {
        loadSample(SAMPLE_IMAGES[0]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loadSample]);

  // Persist session metadata & history to localStorage
  useEffect(() => {
    saveSessionMetadata({
      imageFileName,
      config,
      history,
      historyIndex,
      viewport: {
        zoom,
        pan,
        viewMode,
        splitPos,
        crispPixels,
      },
    });
  }, [imageFileName, config, history, historyIndex, zoom, pan, viewMode, splitPos, crispPixels]);

  // Persist current original image to IndexedDB
  useEffect(() => {
    if (!originalImage) return;
    void saveSessionImage(originalImage);
  }, [originalImage]);

  // Full-Resolution Export Pipeline
  const exportImage = useCallback(
    async (settings: ExportSettings): Promise<void> => {
      if (!originalImage) {
        throw new Error('No image loaded to export.');
      }

      setIsProcessing(true);
      try {
        let processWidth = originalImage.width;
        let processHeight = originalImage.height;
        let sourceForProcessing = originalImage;

        if (settings.useCustomDimensions) {
          processWidth = settings.customWidth;
          processHeight = settings.customHeight;
          sourceForProcessing = resizeImageData(originalImage, processWidth, processHeight, true);
        } else if (settings.scale !== 1.0) {
          processWidth = Math.round(originalImage.width * settings.scale);
          processHeight = Math.round(originalImage.height * settings.scale);
          sourceForProcessing = resizeImageData(originalImage, processWidth, processHeight, true);
        }

        // Resolve effective palette centrally (preset paletteId or customPalette)
        const effectivePalette = resolveEffectivePalette(config);

        // Full-resolution mathematical dither processing
        const ditheredBytes = processDither({
          width: processWidth,
          height: processHeight,
          rgba: sourceForProcessing.data,
          algorithm: config.algorithm,
          levels: config.levels,
          colorMode: config.colorMode,
          palette: effectivePalette,
          alphaConfig: config.alphaConfig,
          luminanceModel: config.luminanceModel,
          adjustments: config.adjustments,
          patternScale: config.patternScale || 1,
          asciiConfig: config.asciiConfig,
          halftoneConfig: config.halftoneConfig,
          bitmapBarsConfig: config.bitmapBarsConfig,
          goldenTonalConfig: config.goldenTonalConfig,
          tonalMapping: config.tonalMapping,
          diffusionStrength: config.diffusionStrength,
          serpentine: config.serpentine,
          seed: config.seed,
        });

        const outClamped = new Uint8ClampedArray(ditheredBytes.length);
        outClamped.set(ditheredBytes);
        const finalImageData = new ImageData(outClamped, processWidth, processHeight);

        if (settings.exportLayers) {
          const zip = new ZipArchive();
          let layerIdx = 1;
          for (const { colorKey, imageData: layerImg } of iterateColorLayers(finalImageData)) {
            const layerBlob = await imageDataToBlob(layerImg, settings.format, settings.quality);
            const layerFileName = `${imageFileName}_layer_${layerIdx}_${colorKey}.${settings.format}`;
            await zip.add(layerFileName, layerBlob);
            layerIdx++;
          }
          // Also include the composite full image and JSON config
          const compositeBlob = await imageDataToBlob(finalImageData, settings.format, settings.quality);
          const compFileName = `${imageFileName}_composite_dither_${config.algorithm}_${processWidth}x${processHeight}.${settings.format}`;
          await zip.add(compFileName, compositeBlob);
          await zip.add(
            `${imageFileName}_config.json`,
            JSON.stringify(
              {
                source: imageFileName,
                output: compFileName,
                width: processWidth,
                height: processHeight,
                layersCount: layerIdx - 1,
                settings,
                config,
              },
              null,
              2
            )
          );
          triggerDownload(zip.toBlob(), `${imageFileName}_layers_${config.algorithm}.zip`);
        } else {
          const blob = await imageDataToBlob(
            finalImageData,
            settings.format,
            settings.quality
          );

          const filename = `${imageFileName}_dither_${config.algorithm}_${processWidth}x${processHeight}.${settings.format}`;
          triggerDownload(blob, filename);
          triggerDownload(
            new Blob([JSON.stringify({ source: imageFileName, output: filename, width: processWidth, height: processHeight, settings, config }, null, 2)], { type: 'application/json' }),
            filename.replace(/\.[^.]+$/, '.json')
          );
        }
      } catch (err: unknown) {
        reportError('Export failed: ' + (err instanceof Error ? err.message : String(err)));
        throw err;
      } finally {
        setIsProcessing(false);
      }
    },
    [originalImage, imageFileName, config, reportError]
  );

  const exportBatch = useCallback(
    async (files: File[], settings: ExportSettings): Promise<void> => {
      if (!files.length) throw new Error('Selecciona al menos una imagen.');
      const controller = new AbortController();
      batchAbortControllerRef.current = controller;
      setIsProcessing(true);
      setBatchProgress({ completed: 0, total: files.length });
      setBatchErrorLog([]);
      const errors: { fileName: string; message: string }[] = [];
      const archive = new ZipArchive();
      try {
        const effectivePalette = resolveEffectivePalette(config);
        const usedNames = new Set<string>();
        for (let index = 0; index < files.length; index += 1) {
          if (controller.signal.aborted) throw new DOMException('Exportación batch cancelada.', 'AbortError');
          const file = files[index];
          try {
          const source = await fileToImageData(file);
          if (controller.signal.aborted) throw new DOMException('Exportación batch cancelada.', 'AbortError');
          let width = source.width;
          let height = source.height;
          let input = source;
          if (settings.useCustomDimensions) {
            width = settings.customWidth;
            height = settings.keepAspectRatio
              ? Math.max(1, Math.round(source.height * (width / source.width)))
              : settings.customHeight;
            input = resizeImageData(source, width, height, true);
          } else if (settings.scale !== 1) {
            width = Math.max(1, Math.round(source.width * settings.scale));
            height = Math.max(1, Math.round(source.height * settings.scale));
            input = resizeImageData(source, width, height, true);
          }
          const bytes = processDither({
            width, height, rgba: input.data, algorithm: config.algorithm,
            levels: config.levels, colorMode: config.colorMode, palette: effectivePalette,
            alphaConfig: config.alphaConfig, luminanceModel: config.luminanceModel,
            adjustments: config.adjustments, patternScale: config.patternScale || 1,
            asciiConfig: config.asciiConfig,
            halftoneConfig: config.halftoneConfig,
            bitmapBarsConfig: config.bitmapBarsConfig,
            goldenTonalConfig: config.goldenTonalConfig, tonalMapping: config.tonalMapping,
            diffusionStrength: config.diffusionStrength,
            serpentine: config.serpentine,
            seed: config.seed,
          });
          const pixels = new Uint8ClampedArray(bytes.length);
          pixels.set(bytes);
          const finalBatchImage = new ImageData(pixels, width, height);
          const base = file.name.replace(/\.[^/.]+$/, '');
          const unambiguousBase = usedNames.has(base) ? `${base}_${index + 1}` : base;
          usedNames.add(unambiguousBase);
          const outputName = `${unambiguousBase}_dither_${config.algorithm}_${width}x${height}.${settings.format}`;

          if (settings.exportLayers) {
            let lIdx = 1;
            for (const { colorKey, imageData: layerImg } of iterateColorLayers(finalBatchImage)) {
              const layerBlob = await imageDataToBlob(layerImg, settings.format, settings.quality);
              await archive.add(`layers/${unambiguousBase}_layer_${lIdx}_${colorKey}.${settings.format}`, layerBlob);
              lIdx++;
            }
          }

          const blob = await imageDataToBlob(finalBatchImage, settings.format, settings.quality);
          await archive.add(outputName, blob);
          await archive.add(outputName.replace(/\.[^.]+$/, '.json'), JSON.stringify({ input: file.name, output: outputName, inputOrder: index, width, height, settings, config }, null, 2));
          } catch (err: unknown) {
            if (err instanceof DOMException && err.name === 'AbortError') throw err;
            errors.push({ fileName: file.name, message: err instanceof Error ? err.message : String(err) });
          }
          setBatchProgress({ completed: index + 1, total: files.length });
          await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
        }
        await archive.add('errors.json', JSON.stringify(errors, null, 2));
        if (controller.signal.aborted) throw new DOMException('Exportación batch cancelada.', 'AbortError');
        triggerDownload(archive.toBlob(), `dither-batch_${config.algorithm}.zip`);
        setBatchErrorLog(errors);
        if (errors.length) reportError(`${errors.length} archivo(s) no pudieron exportarse; consulta errors.json.`, 'warning');
      } catch (err: unknown) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          reportError('Exportación batch falló: ' + (err instanceof Error ? err.message : String(err)));
        }
        throw err;
      } finally {
        batchAbortControllerRef.current = null;
        setIsProcessing(false);
        setBatchProgress(null);
      }
    },
    [config, reportError]
  );

  const exportCMYK = useCallback(
    async (settings: CMYKSeparationSettings): Promise<void> => {
      if (!originalImage) throw new Error('No image loaded to separate.');

      setIsProcessing(true);
      try {
        const effectivePalette = resolveEffectivePalette(config);
        const ditheredBytes = processDither({
          width: originalImage.width,
          height: originalImage.height,
          rgba: originalImage.data,
          algorithm: config.algorithm,
          levels: config.levels,
          colorMode: config.colorMode,
          palette: effectivePalette,
          alphaConfig: config.alphaConfig,
          luminanceModel: config.luminanceModel,
          adjustments: config.adjustments,
          patternScale: config.patternScale || 1,
          asciiConfig: config.asciiConfig,
          halftoneConfig: config.halftoneConfig,
          bitmapBarsConfig: config.bitmapBarsConfig,
          goldenTonalConfig: config.goldenTonalConfig,
          tonalMapping: config.tonalMapping,
          diffusionStrength: config.diffusionStrength,
          serpentine: config.serpentine,
          seed: config.seed,
        });
        const pixels = new Uint8ClampedArray(ditheredBytes.length);
        pixels.set(ditheredBytes);
        const artwork = new ImageData(pixels, originalImage.width, originalImage.height);
        const separation = separateCMYK(artwork, settings);
        const archive = new ZipArchive();

        for (const plate of separation.plates) {
          const plateImage = plateToImageData(plate, separation.width, separation.height);
          const blob = await imageDataToBlob(plateImage, 'png');
          await archive.add(`plates/${plate.id}.png`, blob);
        }

        await archive.add(
          'separation.json',
          JSON.stringify(
            {
              source: imageFileName,
              width: separation.width,
              height: separation.height,
              mode: settings.printMode,
              frequency: settings.frequency,
              spreadChoke: settings.spreadChoke,
              angles: settings.angles,
              registration: settings.registration,
              spotTolerance: settings.spotTolerance,
              spots: settings.spots,
              plates: separation.plates.map(({ id, name, color, angle }) => ({
                id,
                name,
                color,
                angle,
              })),
            },
            null,
            2,
          ),
        );
        triggerDownload(archive.toBlob(), `${imageFileName}_cmyk_plates.zip`);
      } catch (err: unknown) {
        reportError('CMYK separation export failed: ' + (err instanceof Error ? err.message : String(err)));
        throw err;
      } finally {
        setIsProcessing(false);
      }
    },
    [originalImage, imageFileName, config, reportError],
  );

  const cancelBatchExport = useCallback(() => {
    batchAbortControllerRef.current?.abort();
  }, []);

  return {
    // Images
    originalImage,
    previewProxy,
    ditheredImage,
    imageFileName,
    // Operations
    loadFile,
    loadSample,
    setImage,
    saveProject,
    openProject,
    exportImage,
    exportBatch,
    exportCMYK,
    cancelBatchExport,
    // Configuration
    config,
    updateConfig,
    pushConfigChange,
    // History
    history,
    historyIndex,
    canUndo: historyIndex > 0,
    canRedo: historyIndex < history.length - 1,
    undo,
    redo,
    jumpToHistory,
    // Presets
    builtinPresets: BUILTIN_PRESETS,
    userPresets,
    applyPreset,
    saveUserPreset,
    deleteUserPreset,
    // UI Panels
    isPresetDrawerOpen,
    setIsPresetDrawerOpen,
    isHistoryDrawerOpen,
    setIsHistoryDrawerOpen,
    isExportModalOpen,
    setIsExportModalOpen,
    // Viewport
    zoom,
    setZoom,
    pan,
    setPan,
    viewMode,
    setViewMode,
    splitPos,
    setSplitPos,
    crispPixels,
    setCrispPixels,
    // Status
    isProcessing,
    batchProgress,
    batchErrorLog,
    stats,
    error,
    clearError,
    reportError,
  };
}
