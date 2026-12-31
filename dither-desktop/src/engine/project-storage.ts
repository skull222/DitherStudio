import type { DitherConfig, HistoryItem } from '../types';
import { DEFAULT_ADJUSTMENTS } from './presets';

export interface ViewportState {
  zoom: number;
  pan: { x: number; y: number };
  viewMode: 'split' | 'side-by-side' | 'dither-only' | 'original-only';
  splitPos: number;
  crispPixels: boolean;
}

export interface DitherProjectFile {
  format: 'ditherstudio-project';
  version: 1;
  savedAt: number;
  imageFileName: string;
  image: {
    width: number;
    height: number;
    dataUrl: string;
  } | null;
  config: DitherConfig;
  history: HistoryItem[];
  historyIndex: number;
  viewport: ViewportState;
}

export interface PersistedSessionMetadata {
  version: 1;
  savedAt: number;
  imageFileName: string;
  config: DitherConfig;
  history: HistoryItem[];
  historyIndex: number;
  viewport: ViewportState;
}

const SESSION_STORAGE_KEY = 'ditherstudio_session_v1';
const IDB_NAME = 'ditherstudio_db';
const IDB_STORE = 'session';
const IDB_IMAGE_KEY = 'current_image';
const MAX_PERSISTED_HISTORY = 50;

function normalizePersistedConfig(config: DitherConfig): DitherConfig {
  const inputDpi = config.adjustments?.inputDpi;
  return {
    ...config,
    adjustments: {
      ...DEFAULT_ADJUSTMENTS,
      ...config.adjustments,
      inputDpi:
        typeof inputDpi === 'number' && Number.isFinite(inputDpi) && inputDpi >= 72 && inputDpi <= 1200
          ? inputDpi
          : DEFAULT_ADJUSTMENTS.inputDpi,
    },
  };
}

export function imageDataToDataUrl(imageData: ImageData): string {
  const canvas = document.createElement('canvas');
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo obtener contexto 2D para serializar la imagen.');
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}

export function dataUrlToImageData(dataUrl: string): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('No se pudo obtener contexto 2D para restaurar la imagen.'));
        return;
      }
      ctx.drawImage(img, 0, 0);
      resolve(ctx.getImageData(0, 0, img.naturalWidth, img.naturalHeight));
    };
    img.onerror = () => reject(new Error('La imagen incrustada en el proyecto está dañada o no es válida.'));
    img.src = dataUrl;
  });
}

export function buildProjectFile(params: {
  imageFileName: string;
  originalImage: ImageData | null;
  config: DitherConfig;
  history: HistoryItem[];
  historyIndex: number;
  viewport: ViewportState;
}): DitherProjectFile {
  return {
    format: 'ditherstudio-project',
    version: 1,
    savedAt: Date.now(),
    imageFileName: params.imageFileName,
    image: params.originalImage
      ? {
          width: params.originalImage.width,
          height: params.originalImage.height,
          dataUrl: imageDataToDataUrl(params.originalImage),
        }
      : null,
    config: params.config,
    history: params.history,
    historyIndex: params.historyIndex,
    viewport: params.viewport,
  };
}

export async function parseProjectFile(rawJson: string): Promise<{
  project: DitherProjectFile;
  imageData: ImageData | null;
}> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('El archivo de proyecto no es un JSON válido.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Formato de proyecto no reconocido.');
  }

  const candidate = parsed as Partial<DitherProjectFile>;
  if (candidate.format !== 'ditherstudio-project' || candidate.version !== 1) {
    throw new Error('El archivo no corresponde a un proyecto compatible de DitherStudio (v1).');
  }

  if (!candidate.config || typeof candidate.config !== 'object') {
    throw new Error('El proyecto no contiene una configuración de tramado válida.');
  }

  const history = Array.isArray(candidate.history) && candidate.history.length > 0
    ? candidate.history
    : [
        {
          id: 'restored-0',
          label: 'Proyecto cargado',
          timestamp: candidate.savedAt ?? Date.now(),
          config: candidate.config,
        },
      ];

  const rawIndex = typeof candidate.historyIndex === 'number' ? candidate.historyIndex : history.length - 1;
  const historyIndex = Math.max(0, Math.min(history.length - 1, rawIndex));

  const viewport: ViewportState = {
    zoom: typeof candidate.viewport?.zoom === 'number' ? candidate.viewport.zoom : 1.0,
    pan:
      candidate.viewport?.pan &&
      typeof candidate.viewport.pan.x === 'number' &&
      typeof candidate.viewport.pan.y === 'number'
        ? candidate.viewport.pan
        : { x: 0, y: 0 },
    viewMode: candidate.viewport?.viewMode ?? 'split',
    splitPos: typeof candidate.viewport?.splitPos === 'number' ? candidate.viewport.splitPos : 0.5,
    crispPixels: typeof candidate.viewport?.crispPixels === 'boolean' ? candidate.viewport.crispPixels : true,
  };

  let imageData: ImageData | null = null;
  if (candidate.image?.dataUrl) {
    imageData = await dataUrlToImageData(candidate.image.dataUrl);
  }

  return {
    project: {
      format: 'ditherstudio-project',
      version: 1,
      savedAt: candidate.savedAt ?? Date.now(),
      imageFileName: candidate.imageFileName || 'proyecto',
      image: candidate.image ?? null,
      config: candidate.config,
      history,
      historyIndex,
      viewport,
    },
    imageData,
  };
}

export function saveSessionMetadata(metadata: Omit<PersistedSessionMetadata, 'version' | 'savedAt'>): void {
  try {
    const trimmedHistory = metadata.history.slice(-MAX_PERSISTED_HISTORY);
    const offset = metadata.history.length - trimmedHistory.length;
    const adjustedIndex = Math.max(0, Math.min(trimmedHistory.length - 1, metadata.historyIndex - offset));

    const payload: PersistedSessionMetadata = {
      version: 1,
      savedAt: Date.now(),
      imageFileName: metadata.imageFileName,
      config: metadata.config,
      history: trimmedHistory,
      historyIndex: adjustedIndex,
      viewport: metadata.viewport,
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn('No se pudo guardar el estado de la sesión en localStorage:', err);
  }
}

export function loadSessionMetadata(): PersistedSessionMetadata | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSessionMetadata>;
    if (parsed.version !== 1 || !parsed.config || !Array.isArray(parsed.history) || parsed.history.length === 0) {
      return null;
    }
    const config = normalizePersistedConfig(parsed.config as DitherConfig);
    const history = parsed.history.map((item) => ({
      ...item,
      config: normalizePersistedConfig(item.config),
    }));
    return { ...parsed, config, history } as PersistedSessionMetadata;
  } catch {
    return null;
  }
}

function openSessionDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveSessionImage(imageData: ImageData): Promise<void> {
  const db = await openSessionDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(
        {
          width: imageData.width,
          height: imageData.height,
          data: new Uint8ClampedArray(imageData.data),
        },
        IDB_IMAGE_KEY
      );
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadSessionImage(): Promise<ImageData | null> {
  const db = await openSessionDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_IMAGE_KEY);
      req.onsuccess = () => {
        db.close();
        const result = req.result as { width: number; height: number; data: Uint8ClampedArray } | undefined;
        if (result && result.width > 0 && result.height > 0 && result.data) {
          try {
            const clamped = new Uint8ClampedArray(result.data);
            resolve(new ImageData(clamped, result.width, result.height));
            return;
          } catch {
            resolve(null);
            return;
          }
        }
        resolve(null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}
