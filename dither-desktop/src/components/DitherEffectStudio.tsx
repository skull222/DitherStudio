import React, { useEffect, useMemo, useState } from 'react';
import { useModalAccessibility } from '../hooks/useModalAccessibility';
import { Cpu, Download, RefreshCw, Search, X } from 'lucide-react';
import { imageDataToBlob } from '../engine/image-resizer';
import {
  detectDitherEffectBrowser,
  discoverDitherEffect,
  getDitherEffectRecipeSchema,
  renderWithDitherEffect,
  validateDitherEffectRecipe,
} from '../engine/dither-effect-bridge';
import type {
  DitherEffectCatalog,
  DitherEffectEffect,
  DitherEffectMedia,
  DitherEffectParameter,
  DitherEffectRecipeSchema,
  DitherEffectRecipeValidation,
  DitherEffectSettingValue,
  DitherEffectSettingsValue,
} from '../types/dithereffect';

interface DitherEffectStudioProps {
  isOpen: boolean;
  onClose: () => void;
  originalImage: ImageData | null;
  imageFileName: string;
}

const DEFAULT_PACKAGE_PATH = 'C:\\Users\\dalam\\Downloads\\package';
const COLOR_SPACES = ['grayscale', 'rgb'] as const;
type ColorSpace = (typeof COLOR_SPACES)[number];
const OUTPUT_FORMATS = ['png', 'jpeg', 'webp', 'gif', 'mp4', 'zip'] as const;
type OutputFormat = (typeof OUTPUT_FORMATS)[number];
const EFFECT_PARAMETER_PREFIXES: Record<string, string> = {
  crt: 'crt',
  vhs: 'vhs',
  imageAdjustment: 'postImg',
  chromaticAberration: 'chromaticAberration',
  glitch: 'glitch',
  bloom: 'bloom',
  material: 'material',
  afterglow: 'afterglow',
  scanFreeze: 'scanFreeze',
  trails: 'trails',
  motionOnly: 'motionOnly',
  pixelSort: 'pixelSort',
  ntscSignal: 'ntsc',
  trackedPoints: 'points',
  objectLabels: 'objects',
  subjectInk: 'subject',
  depthArt: 'depth',
  datamosh: 'datamosh',
};

interface RecipeAttachment {
  id: string;
  file: File;
}

const isColorSpace = (value: string): value is ColorSpace =>
  COLOR_SPACES.some((space) => space === value);

const isOutputFormat = (value: string): value is OutputFormat =>
  OUTPUT_FORMATS.some((format) => format === value);

const getOutputFormat = (value: unknown): OutputFormat | null =>
  typeof value === 'string' && isOutputFormat(value) ? value : null;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const parseRecipeAuthoring = (text: string): Record<string, unknown> => {
  const parsed: unknown = JSON.parse(text);
  if (!isRecord(parsed)) {
    throw new Error('Las opciones de receta deben ser un objeto JSON.');
  }
  return parsed;
};

const isVideoFile = (file: File | null) =>
  file !== null && /\.(mp4|webm|mov|m4v|mkv)$/i.test(file.name);
const isMovingSource = (file: File | null) =>
  file !== null && (isVideoFile(file) || /\.gif$/i.test(file.name));

const fileStem = (name: string) => name.replace(/\.[^.]+$/, '');

const outputExtension = (mimeType: string) =>
  ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'application/zip': 'zip' }[mimeType] ?? 'bin');

const isImageMimeType = (mimeType: string) => mimeType.startsWith('image/');
const isVideoMimeType = (mimeType: string) => mimeType.startsWith('video/');

const defaultSetting = (parameter: DitherEffectParameter): DitherEffectSettingValue =>
  parameter.freshRenderDefault;

const makeImageUrl = (bytes: number[], mimeType: string) =>
  URL.createObjectURL(new Blob([Uint8Array.from(bytes)], { type: mimeType }));

function imageDataToDataURL(imgData: ImageData): string {
  const canvas = document.createElement('canvas');
  canvas.width = imgData.width;
  canvas.height = imgData.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL();
}

export const DitherEffectStudio: React.FC<DitherEffectStudioProps> = ({
  isOpen,
  onClose,
  originalImage,
  imageFileName,
}) => {
  const dialogRef = useModalAccessibility<HTMLElement>(isOpen, onClose);
  const [packagePath, setPackagePath] = useState(DEFAULT_PACKAGE_PATH);
  const [browserPath, setBrowserPath] = useState('');
  const [catalog, setCatalog] = useState<DitherEffectCatalog | null>(null);
  const [selectedLookId, setSelectedLookId] = useState('floyd-steinberg');
  const [colorSpace, setColorSpace] = useState<ColorSpace>('grayscale');
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('png');
  const [timeSec, setTimeSec] = useState(3);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [settings, setSettings] = useState<Record<string, DitherEffectSettingValue>>({});
  const [selectedEffectIds, setSelectedEffectIds] = useState<string[]>([]);
  const [assetFiles, setAssetFiles] = useState<RecipeAttachment[]>([]);
  const [audioFiles, setAudioFiles] = useState<RecipeAttachment[]>([]);
  const [advancedRecipe, setAdvancedRecipe] = useState(false);
  const [recipeText, setRecipeText] = useState('');
  const [recipeSchema, setRecipeSchema] = useState<DitherEffectRecipeSchema | null>(null);
  const [recipeValidation, setRecipeValidation] = useState<DitherEffectRecipeValidation | null>(null);
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState<{
    sourceImage: ImageData | null;
    sourceFile: File | null;
    sourceUrl: string | null;
    outputUrl: string;
    outputMimeType: string;
    metadata: Record<string, unknown>;
    lookId: string;
    renderKey: string;
  } | null>(null);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [browserDetectionMessage, setBrowserDetectionMessage] = useState('');
  const [isRendering, setIsRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedLook = useMemo(
    () => catalog?.looks.find((look) => look.id === selectedLookId) ?? null,
    [catalog, selectedLookId]
  );
  const movingSource = isMovingSource(sourceFile);
  const parameterMap = useMemo(
    () => new Map(catalog?.params.map((parameter) => [parameter.key, parameter]) ?? []),
    [catalog]
  );
  const visibleParameters = useMemo(
    () =>
      selectedLook
        ? selectedLook.parameters[colorSpace]
            .map((key) => parameterMap.get(key))
            .filter((parameter): parameter is DitherEffectParameter => parameter !== undefined)
        : [],
    [colorSpace, parameterMap, selectedLook]
  );
  const availableEffects = useMemo(
    () =>
      (catalog?.effects ?? []).filter(
        (effect) =>
          effect.enabled &&
          (movingSource || (!effect.videoOnly && !effect.needsMovingSource)) &&
          EFFECT_PARAMETER_PREFIXES[effect.id] !== undefined
      ),
    [catalog, movingSource]
  );
  const availableOutputFormats = useMemo(() => {
    const formats = catalog?.capabilities.formats;
    return OUTPUT_FORMATS.filter(
      (format) => Array.isArray(formats) && formats.includes(format)
    );
  }, [catalog]);
  const activeEffects = useMemo(
    () => availableEffects.filter((effect) => selectedEffectIds.includes(effect.id)),
    [availableEffects, selectedEffectIds]
  );
  const effectParameterGroups = useMemo(
    () =>
      activeEffects.map((effect) => ({
        effect,
        parameters: (catalog?.params ?? []).filter((parameter) =>
          parameter.key.startsWith(EFFECT_PARAMETER_PREFIXES[effect.id])
        ),
      })),
    [activeEffects, catalog]
  );
  const activeSettings = useMemo(() => {
    const values: Record<string, DitherEffectSettingsValue> = { colorSpace };
    for (const parameter of visibleParameters) {
      values[parameter.key] = settings[parameter.key] ?? defaultSetting(parameter);
    }
    values.colorSpace = colorSpace;
    if (effectParameterGroups.length) {
      values.postProcessingStack = effectParameterGroups.map(({ effect }) => effect.id);
      for (const { parameters } of effectParameterGroups) {
        for (const parameter of parameters) {
          values[parameter.key] = settings[parameter.key] ?? defaultSetting(parameter);
        }
      }
    }
    return values;
  }, [colorSpace, effectParameterGroups, settings, visibleParameters]);
  const renderKey = JSON.stringify({
    settings: activeSettings,
    outputFormat,
    timeSec,
    advancedRecipe,
    recipeText,
    sourceFile: sourceFile
      ? [sourceFile.name, sourceFile.size, sourceFile.lastModified]
      : null,
    assets: assetFiles.map(({ id, file }) => [id, file.name, file.size, file.lastModified]),
    audio: audioFiles.map(({ id, file }) => [id, file.name, file.size, file.lastModified]),
  });
  const recipeOutputFormat = useMemo(() => {
    if (!advancedRecipe) return null;
    try {
      const output = parseRecipeAuthoring(recipeText).output;
      return isRecord(output) ? getOutputFormat(output.format) : null;
    } catch {
      return null;
    }
  }, [advancedRecipe, recipeText]);
  const effectiveOutputFormat = advancedRecipe ? recipeOutputFormat : outputFormat;
  const filteredLooks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (catalog?.looks ?? []).filter(
      (look) =>
        !query ||
        look.label.toLowerCase().includes(query) ||
        look.id.toLowerCase().includes(query) ||
        look.category.toLowerCase().includes(query)
    );
  }, [catalog, search]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void detectDitherEffectBrowser().then((path) => {
      if (cancelled) return;
      setBrowserPath(path ?? '');
      setBrowserDetectionMessage(path ? `Detectado: ${path}` : 'No se detectó Chromium. Introduce la ruta del ejecutable.');
    }).catch(() => {
      if (!cancelled) setBrowserDetectionMessage('Introduce la ruta de un navegador basado en Chromium.');
    });
    return () => { cancelled = true; };
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (preview) {
        if (preview.sourceUrl) URL.revokeObjectURL(preview.sourceUrl);
        URL.revokeObjectURL(preview.outputUrl);
      }
    };
  }, [preview]);

  const sourceFileUrl = useMemo(() => {
    if (sourceFile) {
      return URL.createObjectURL(sourceFile);
    }
    if (originalImage) {
      return imageDataToDataURL(originalImage);
    }
    return null;
  }, [sourceFile, originalImage]);

  useEffect(() => {
    return () => {
      if (sourceFile && sourceFileUrl) {
        URL.revokeObjectURL(sourceFileUrl);
      }
    };
  }, [sourceFile, sourceFileUrl]);

  if (!isOpen) return null;

  const loadCatalog = async () => {
    setIsLoadingCatalog(true);
    setError(null);
    try {
      const nextCatalog = await discoverDitherEffect(packagePath, browserPath);
      setCatalog(nextCatalog);
      setRecipeSchema(null);
      if (!nextCatalog.looks.some((look) => look.id === selectedLookId)) {
        setSelectedLookId(nextCatalog.looks[0]?.id ?? '');
      }
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setIsLoadingCatalog(false);
    }
  };

  const loadRecipeSchema = async () => {
    setError(null);
    try {
      const schema = await getDitherEffectRecipeSchema(packagePath, browserPath);
      setRecipeSchema(schema);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const loadRecipeFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const contents = await file.text();
      const parsed: unknown = JSON.parse(contents);
      if (!isRecord(parsed)) {
        throw new Error('El archivo de receta debe contener un objeto JSON.');
      }
      setRecipeText(JSON.stringify(parsed, null, 2));
      setRecipeValidation(null);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const addRecipeAttachments = (
    files: FileList | null,
    setAttachments: React.Dispatch<React.SetStateAction<RecipeAttachment[]>>
  ) => {
    if (!files) return;
    setAttachments((current) => [
      ...current,
      ...Array.from(files, (file) => ({ id: fileStem(file.name), file })),
    ]);
  };

  const parseRecipe = (): Record<string, unknown> => {
    return parseRecipeAuthoring(recipeText);
  };

  const validateRecipe = async () => {
    setError(null);
    setRecipeValidation(null);
    try {
      const result = await validateDitherEffectRecipe(
        packagePath,
        browserPath,
        parseRecipe()
      );
      setRecipeValidation(result);
      if (!result.validation.valid) {
        setError('El motor rechazó la receta; revisa los errores de validación.');
      } else if (result.validation.renderSupport?.supported === false) {
        setError('La receta es válida, pero el motor local no admite esta configuración.');
      }
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const setParameter = (key: string, value: DitherEffectSettingValue) => {
    setPreview(null);
    setSettings((current) => ({ ...current, [key]: value }));
  };

  const toggleEffect = (effect: DitherEffectEffect, enabled: boolean) => {
    setPreview(null);
    setSelectedEffectIds((current) =>
      enabled
        ? [...current, effect.id]
        : current.filter((effectId) => effectId !== effect.id)
    );
  };

  const encodeAttachments = async (
    attachments: RecipeAttachment[]
  ): Promise<Record<string, DitherEffectMedia>> => {
    const encoded: Record<string, DitherEffectMedia> = {};
    for (const { id, file } of attachments) {
      const reference = id.trim();
      if (!reference || Object.hasOwn(encoded, reference)) {
        throw new Error('Cada archivo adjunto necesita una referencia única y no vacía.');
      }
      encoded[reference] = {
        fileName: file.name,
        data: new Uint8Array(await file.arrayBuffer()),
      };
    }
    return encoded;
  };

  const render = async () => {
    if ((!originalImage && !sourceFile && !advancedRecipe) || (!advancedRecipe && !selectedLook)) return;
    setIsRendering(true);
    setError(null);
    let sourcePreviewUrl: string | null = null;
    let outputPreviewUrl: string | null = null;
    try {
      const recipe = advancedRecipe ? parseRecipe() : undefined;
      const recipeSource = recipe?.source;
      const generatedSource =
        isRecord(recipeSource) && recipeSource.kind === 'generated';
      let input: DitherEffectMedia | undefined;
      if (!generatedSource && sourceFile) {
        input = {
          fileName: sourceFile.name,
          data: new Uint8Array(await sourceFile.arrayBuffer()),
        };
        sourcePreviewUrl = URL.createObjectURL(sourceFile);
      } else if (!generatedSource && originalImage) {
        const inputBlob = await imageDataToBlob(originalImage, 'png');
        input = {
          fileName: 'input.png',
          data: new Uint8Array(await inputBlob.arrayBuffer()),
        };
        sourcePreviewUrl = URL.createObjectURL(inputBlob);
      } else if (!generatedSource && !advancedRecipe) {
        throw new Error('Selecciona una imagen o un video como fuente.');
      }
      const assets = await encodeAttachments(assetFiles);
      const audio = await encodeAttachments(audioFiles);
      const result = await renderWithDitherEffect(
        packagePath,
        browserPath,
        advancedRecipe
          ? {
              input,
              assets,
              audio,
              recipe,
            }
          : {
              input,
              assets,
              audio,
              look: selectedLook!.id,
              settings: activeSettings,
              outputFormat,
              timeSec: outputFormat === 'png' ? undefined : timeSec,
              ...(outputFormat === 'mp4' || outputFormat === 'gif' || outputFormat === 'zip'
                ? {
                    clip: {
                      startSec: 0,
                      durationSec: timeSec,
                      fps: 25,
                    },
                  }
                : {}),
            }
      );
      outputPreviewUrl = makeImageUrl(result.output_data, result.mime_type);
      setPreview({
        sourceImage: originalImage,
        sourceFile,
        sourceUrl: sourcePreviewUrl,
        outputUrl: outputPreviewUrl,
        outputMimeType: result.mime_type,
        metadata: result.metadata,
        lookId: selectedLook?.id ?? 'recipe',
        renderKey,
      });
      sourcePreviewUrl = null;
      outputPreviewUrl = null;
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl);
      if (outputPreviewUrl) URL.revokeObjectURL(outputPreviewUrl);
      setIsRendering(false);
    }
  };

  const renderParameter = (parameter: DitherEffectParameter) => {
    const value = settings[parameter.key] ?? defaultSetting(parameter);
    const label = parameter.label || parameter.key;

    if (parameter.kind === 'boolean') {
      return (
        <label className="ds-effect-checkbox" key={parameter.key}>
          <input
            type="checkbox"
            checked={value === true}
            onChange={(event) => setParameter(parameter.key, event.target.checked)}
          />
          <span>{label}</span>
        </label>
      );
    }

    if (parameter.choices?.length) {
      return (
        <label className="ds-effect-field" key={parameter.key}>
          <span>{label}</span>
          <select
            value={String(value)}
            onChange={(event) => {
              const choice = parameter.choices?.find(
                (item) => String(item.value) === event.target.value
              );
              if (choice) setParameter(parameter.key, choice.value);
            }}
          >
            {parameter.choices.map((choice) => (
              <option key={String(choice.value)} value={String(choice.value)}>
                {choice.label}
              </option>
            ))}
          </select>
        </label>
      );
    }

    if (parameter.kind === 'number') {
      const numericValue = typeof value === 'number' ? value : Number(value);
      return (
        <label className="ds-effect-field" key={parameter.key}>
          <span>{label}</span>
          <input
            type="number"
            value={Number.isFinite(numericValue) ? numericValue : ''}
            min={parameter.numeric?.min}
            max={parameter.numeric?.max}
            step={parameter.numeric?.step ?? 'any'}
            onChange={(event) => {
              if (event.target.value === '') return;
              const nextValue = Number(event.target.value);
              if (Number.isFinite(nextValue)) setParameter(parameter.key, nextValue);
            }}
          />
        </label>
      );
    }

    return (
      <label className="ds-effect-field" key={parameter.key}>
        <span>{label}</span>
        <input
          type="text"
          value={String(value)}
          onChange={(event) => setParameter(parameter.key, event.target.value)}
        />
      </label>
    );
  };

  const currentPreview =
    preview?.sourceImage === originalImage &&
    preview.sourceFile === sourceFile &&
    preview.renderKey === renderKey
      ? preview
      : null;
  const selectedOutputExtension = currentPreview
    ? outputExtension(currentPreview.outputMimeType)
    : effectiveOutputFormat === 'jpeg'
      ? 'jpg'
      : effectiveOutputFormat ?? outputFormat;
  const outputLabel = advancedRecipe ? 'recipe' : selectedLook?.id ?? 'dither';
  const outputName = `${fileStem(sourceFile?.name ?? (imageFileName || 'image'))}_${outputLabel}.${currentPreview ? outputExtension(currentPreview.outputMimeType) : selectedOutputExtension}`;

  return (
    <div className="ds-modal-backdrop ds-effect-backdrop" onClick={onClose}>
      <section
        ref={dialogRef}
        className="ds-effect-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ds-effect-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="ds-modal-header">
          <div className="ds-modal-title">
            <Cpu size={18} className="ds-accent-icon" />
            <h2 id="ds-effect-title">DitherEffect · Motor local</h2>
          </div>
          <button type="button" className="ds-btn-close" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </header>

        <div className="ds-effect-body">
          <section className="ds-effect-connection">
            <label className="ds-effect-field">
              <span>Carpeta del paquete DitherEffect</span>
              <input
                value={packagePath}
                disabled={isLoadingCatalog || isRendering}
                onChange={(event) => {
                  setPackagePath(event.target.value);
                  setCatalog(null);
                  setRecipeSchema(null);
                  setSettings({});
                  setSelectedEffectIds([]);
                  setRecipeValidation(null);
                  setPreview(null);
                }}
              />
            </label>
            <label className="ds-effect-field">
              <span>Navegador Chromium detectado (puedes cambiarlo)</span>
              <input
                value={browserPath}
                disabled={isLoadingCatalog || isRendering}
                onChange={(event) => {
                  setBrowserPath(event.target.value);
                  setCatalog(null);
                  setPreview(null);
                }}
              />
              <small className="ds-help-text">{browserDetectionMessage} Se admiten Chrome, Edge, Brave, Opera GX y Vivaldi.</small>
            </label>
            <button
              type="button"
              className="ds-btn ds-btn-secondary"
              onClick={loadCatalog}
              disabled={isLoadingCatalog || !packagePath.trim()}
            >
              <RefreshCw size={15} className={isLoadingCatalog ? 'ds-effect-spinning' : ''} />
              {isLoadingCatalog ? 'Conectando…' : catalog ? 'Actualizar catálogo' : 'Conectar y cargar catálogo'}
            </button>
            <button
              type="button"
              className="ds-btn ds-btn-secondary"
              onClick={loadRecipeSchema}
              disabled={!packagePath.trim()}
            >
              {recipeSchema ? 'Actualizar esquema de recetas' : 'Cargar herramientas de receta'}
            </button>
            {catalog && (
              <p className="ds-effect-status">
                {catalog.looks.length} looks · {availableEffects.length} efectos compatibles con la fuente · {catalog.params.length} parámetros
                {' · '}{recipeSchema ? 'Recetas, medios y salida avanzada disponibles' : 'Conecta el esquema para recetas avanzadas'}
              </p>
            )}
          </section>

          <div className="ds-effect-workbench">
            <section className="ds-effect-controls">
              <label className="ds-effect-checkbox">
                <input
                  type="checkbox"
                  checked={advancedRecipe}
                  onChange={(event) => {
                    setAdvancedRecipe(event.target.checked);
                    setRecipeValidation(null);
                    setPreview(null);
                  }}
                  disabled={!recipeSchema}
                />
                <span>Usar receta avanzada</span>
              </label>
              <label className="ds-effect-field">
                <span>Fuente de imagen o video (opcional si la receta genera contenido)</span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={(event) => {
                    setSourceFile(event.target.files?.[0] ?? null);
                    setPreview(null);
                    event.currentTarget.value = '';
                  }}
                  disabled={isRendering}
                />
              </label>
              {sourceFile && (
                <p className="ds-effect-status">
                  Fuente: {sourceFile.name} · {(sourceFile.size / (1024 * 1024)).toFixed(2)} MiB
                  <button
                    type="button"
                    className="ds-btn ds-btn-secondary"
                    onClick={() => {
                      setSourceFile(null);
                      setPreview(null);
                    }}
                  >
                    Usar imagen abierta en DitherStudio
                  </button>
                </p>
              )}
              {advancedRecipe && (
                <details className="ds-effect-recipe" open>
                  <summary>Opciones de receta (API versionada)</summary>
                  <label className="ds-effect-field">
                    <span>Ejemplo mantenido por el motor</span>
                    <select
                      value=""
                      onChange={(event) => {
                        const example = recipeSchema?.examples[event.target.value];
                        if (example) {
                          setRecipeText(JSON.stringify(example, null, 2));
                          setRecipeValidation(null);
                          setPreview(null);
                        }
                      }}
                    >
                      <option value="">Selecciona un ejemplo…</option>
                      {Object.keys(recipeSchema?.examples ?? {}).map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="ds-effect-field">
                    <span>Importar archivo de receta JSON</span>
                    <input
                      type="file"
                      accept="application/json,.json"
                      onChange={(event) => {
                        void loadRecipeFile(event.target.files?.[0]);
                        event.currentTarget.value = '';
                      }}
                    />
                  </label>
                  <label className="ds-effect-field">
                    <span>Opciones de autoría JSON</span>
                    <textarea
                      rows={12}
                      spellCheck={false}
                      value={recipeText}
                      onChange={(event) => {
                        setRecipeText(event.target.value);
                        setRecipeValidation(null);
                        setPreview(null);
                      }}
                      placeholder='{"source":{"kind":"generated"},"generatedText":{"width":1080,"height":1080},"settings":{"sourceText":"Hello"},"output":{"format":"png"}}'
                    />
                  </label>
                  <div className="ds-effect-recipe-actions">
                    <button
                      type="button"
                      className="ds-btn ds-btn-secondary"
                      onClick={validateRecipe}
                      disabled={!recipeText.trim()}
                    >
                      Validar con el motor
                    </button>
                    {recipeValidation && (
                      <span className="ds-effect-status">
                        {recipeValidation.validation.valid &&
                        recipeValidation.validation.renderSupport?.supported !== false
                          ? 'Receta válida y renderizable'
                          : 'La receta necesita cambios'}
                      </span>
                    )}
                  </div>
                  {recipeValidation && (
                    <pre className="ds-effect-recipe-result">
                      {JSON.stringify(recipeValidation.validation, null, 2)}
                    </pre>
                  )}
                  <label className="ds-effect-field">
                    <span>Archivos auxiliares de receta</span>
                    <input
                      type="file"
                      multiple
                      accept="image/*,video/*"
                      onChange={(event) => {
                        addRecipeAttachments(event.target.files, setAssetFiles);
                        setPreview(null);
                        event.currentTarget.value = '';
                      }}
                    />
                  </label>
                  {assetFiles.map((attachment, index) => (
                    <div className="ds-effect-attachment" key={`${attachment.file.name}-${index}`}>
                      <input
                        aria-label="Referencia del archivo auxiliar"
                        value={attachment.id}
                        onChange={(event) => {
                          setAssetFiles((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, id: event.target.value } : item
                            )
                          );
                          setPreview(null);
                        }}
                      />
                      <span>{attachment.file.name}</span>
                      <button
                        type="button"
                        className="ds-btn-close"
                        aria-label={`Quitar ${attachment.file.name}`}
                        onClick={() => {
                          setAssetFiles((current) => current.filter((_, itemIndex) => itemIndex !== index));
                          setPreview(null);
                        }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                  <label className="ds-effect-field">
                    <span>Archivos de audio (la referencia debe coincidir con la receta)</span>
                    <input
                      type="file"
                      multiple
                      accept="audio/*"
                      onChange={(event) => {
                        addRecipeAttachments(event.target.files, setAudioFiles);
                        setPreview(null);
                        event.currentTarget.value = '';
                      }}
                    />
                  </label>
                  {audioFiles.map((attachment, index) => (
                    <div className="ds-effect-attachment" key={`${attachment.file.name}-${index}`}>
                      <input
                        aria-label="Referencia de audio"
                        value={attachment.id}
                        onChange={(event) => {
                          setAudioFiles((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, id: event.target.value } : item
                            )
                          );
                          setPreview(null);
                        }}
                      />
                      <span>{attachment.file.name}</span>
                      <button
                        type="button"
                        className="ds-btn-close"
                        aria-label={`Quitar ${attachment.file.name}`}
                        onClick={() => {
                          setAudioFiles((current) => current.filter((_, itemIndex) => itemIndex !== index));
                          setPreview(null);
                        }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </details>
              )}
              {!advancedRecipe && (
                <>
              <label className="ds-effect-search">
                <Search size={15} />
                <input
                  type="search"
                  placeholder="Buscar look…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  disabled={!catalog}
                />
              </label>
              <label className="ds-effect-field">
                <span>Look</span>
                <select
                  value={selectedLookId}
                  onChange={(event) => {
                    setSelectedLookId(event.target.value);
                    setPreview(null);
                  }}
                  disabled={!catalog}
                >
                  {filteredLooks.map((look) => (
                    <option key={look.id} value={look.id}>
                      {look.label} · {look.category}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ds-effect-field">
                <span>Color</span>
                <select
                  value={colorSpace}
                  onChange={(event) => {
                    if (isColorSpace(event.target.value)) {
                      setColorSpace(event.target.value);
                      setPreview(null);
                    }
                  }}
                  disabled={!catalog}
                >
                  {COLOR_SPACES.map((space) => (
                    <option key={space} value={space}>
                      {space === 'rgb' ? 'RGB' : 'Escala de grises'}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ds-effect-field">
                <span>Formato de salida</span>
                <select
                  value={outputFormat}
                  onChange={(event) => {
                    if (isOutputFormat(event.target.value)) {
                      setOutputFormat(event.target.value);
                      setPreview(null);
                    }
                  }}
                  disabled={!catalog}
                >
                  {availableOutputFormats.map((format) => (
                    <option key={format} value={format}>
                      {format.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
              {(outputFormat === 'mp4' || outputFormat === 'gif' || outputFormat === 'zip') && (
                  <label className="ds-effect-field">
                    <span>Duración (segundos)</span>
                    <input
                      type="number"
                      min="0"
                      max="600"
                      step="0.1"
                      value={timeSec}
                      onChange={(event) => {
                        const nextValue = Number(event.target.value);
                        if (Number.isFinite(nextValue) && nextValue >= 0) setTimeSec(nextValue);
                      }}
                    />
                  </label>
              )}
              {selectedLook && (
                <p className="ds-effect-description">{selectedLook.description}</p>
              )}
              {availableEffects.length > 0 && (
                <section className="ds-effect-stack">
                  <h3>Efectos</h3>
                  <div className="ds-effect-toggles">
                    {availableEffects.map((effect) => (
                      <label className="ds-effect-checkbox" key={effect.id}>
                        <input
                          type="checkbox"
                          checked={selectedEffectIds.includes(effect.id)}
                          onChange={(event) => toggleEffect(effect, event.target.checked)}
                        />
                        <span>
                          {effect.label}
                          {effect.needsVision ? ` · modelo ${effect.needsVision}` : ''}
                        </span>
                      </label>
                    ))}
                  </div>
                  {effectParameterGroups.map(({ effect, parameters }) => (
                    <details className="ds-effect-group" key={effect.id}>
                      <summary>
                        {effect.label} · {parameters.length} controles
                      </summary>
                      <div className="ds-effect-parameters">
                        {parameters.length ? (
                          parameters.map(renderParameter)
                        ) : (
                          <p className="ds-effect-empty">Este efecto no publica controles adicionales.</p>
                        )}
                      </div>
                    </details>
                  ))}
                </section>
              )}
              <div className="ds-effect-parameters">
                {visibleParameters.length ? (
                  visibleParameters.map(renderParameter)
                ) : (
                  <p className="ds-effect-empty">
                    {catalog ? 'Este look no publica controles para este modo.' : 'Conecta el paquete para cargar los controles.'}
                  </p>
                )}
              </div>
                </>
              )}
              <button
                type="button"
                className="ds-btn ds-btn-primary ds-effect-render"
                onClick={render}
                disabled={
                  (advancedRecipe ? !recipeSchema : !catalog) ||
                  (!originalImage && !sourceFile && !advancedRecipe) ||
                  (!advancedRecipe && !selectedLook) ||
                  (effectiveOutputFormat === null ||
                    !availableOutputFormats.includes(effectiveOutputFormat)) ||
                  (advancedRecipe && !recipeText.trim()) ||
                  isRendering
                }
              >
                {isRendering ? <span className="ds-spinner" /> : <RefreshCw size={15} />}
                {isRendering ? 'Renderizando…' : 'Renderizar con DitherEffect'}
              </button>
            </section>

            <section className="ds-effect-preview">
              <div className="ds-effect-image-grid">
                <figure>
                  <figcaption>Original</figcaption>
                  {sourceFileUrl ? (
                    sourceFile && isVideoFile(sourceFile) ? (
                      <video src={sourceFileUrl} controls />
                    ) : (
                      <img src={sourceFileUrl} alt="Fuente original" />
                    )
                  ) : currentPreview ? (
                    <div className="ds-effect-image-placeholder">Fuente generada por la receta</div>
                  ) : (
                    <div className="ds-effect-image-placeholder">
                      {sourceFile?.name ?? (originalImage ? 'Imagen abierta en DitherStudio' : 'Selecciona una fuente')}
                    </div>
                  )}
                </figure>
                <figure>
                  <figcaption>Resultado</figcaption>
                  {currentPreview ? (
                    isVideoMimeType(currentPreview.outputMimeType) ? (
                      <video src={currentPreview.outputUrl} controls />
                    ) : isImageMimeType(currentPreview.outputMimeType) ? (
                      <img src={currentPreview.outputUrl} alt={`Resultado ${selectedLook?.label ?? ''}`} />
                    ) : (
                      <div className="ds-effect-image-placeholder">
                        Archivo preparado para descargar ({outputExtension(currentPreview.outputMimeType).toUpperCase()})
                      </div>
                    )
                  ) : (
                    <div className="ds-effect-image-placeholder">El resultado aparecerá aquí</div>
                  )}
                </figure>
              </div>
              {currentPreview && (
                <p className="ds-effect-status">
                  Resultado {outputExtension(currentPreview.outputMimeType).toUpperCase()} del motor local
                  {currentPreview.metadata.width && currentPreview.metadata.height
                    ? `; ${String(currentPreview.metadata.width)} × ${String(currentPreview.metadata.height)} px`
                    : ''}
                </p>
              )}
              {currentPreview && (
                <a className="ds-btn ds-btn-secondary ds-effect-download" href={currentPreview.outputUrl} download={outputName}>
                  <Download size={15} />
                  Descargar {outputExtension(currentPreview.outputMimeType).toUpperCase()}
                </a>
              )}
            </section>
          </div>

          {error && <div className="ds-effect-error" role="alert">{error}</div>}
          <p className="ds-effect-footnote">
            Se invoca el motor instalado localmente; no se copian sus recursos. Las recetas avanzadas usan los esquemas, validadores y ejemplos publicados por el motor. Los efectos dependientes de modelos siguen requiriendo los assets locales del paquete.
          </p>
        </div>
      </section>
    </div>
  );
};
