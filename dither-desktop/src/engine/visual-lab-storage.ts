/**
 * DitherStudio — Visual Lab Storage
 *
 * Responsibilities:
 * - Persist and retrieve complete experiment sessions (metadata + configurations + metrics + PNG data URLs).
 * - Export and import experiment archives as structured JSON.
 * - Convert winning experiment variants directly into standard DitherStudio user presets.
 * - Protect against browser storage quota overflow by offering clean exports.
 */

import type { DitherConfig, Preset } from '../types';
import type { ComprehensiveMetrics } from './visual-lab-metrics-engine';

export interface StoredVariant {
  id: string;
  name: string;
  description: string;
  changedParams: Record<string, any>;
  config: DitherConfig;
  metrics: ComprehensiveMetrics;
  durationMs: number;
  dataUrl?: string; // PNG base64 data URL
}

export interface StoredExperiment {
  id: string;
  name: string;
  category: string;
  description: string;
  timestamp: number;
  isoDate: string;
  inputImage: {
    name: string;
    width: number;
    height: number;
  };
  baseConfig: DitherConfig;
  backend: string;
  variants: StoredVariant[];
  totalVariants: number;
  winningVariantId?: string;
}

const LOCALSTORAGE_EXPERIMENTS_KEY = 'ditherstudio_visual_lab_experiments_v1';

/**
 * Load all stored experiments from localStorage
 */
export function loadStoredExperiments(): StoredExperiment[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = localStorage.getItem(LOCALSTORAGE_EXPERIMENTS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (err) {
    console.warn('Failed to load Visual Lab experiments from localStorage:', err);
    return [];
  }
}

/**
 * Save an experiment session to localStorage
 */
export function saveExperimentToStorage(exp: StoredExperiment): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    const existing = loadStoredExperiments();
    const filtered = existing.filter((e) => e.id !== exp.id);
    const updated = [exp, ...filtered];
    localStorage.setItem(LOCALSTORAGE_EXPERIMENTS_KEY, JSON.stringify(updated));
    return true;
  } catch (err) {
    console.warn('Failed to save Visual Lab experiment to localStorage (quota may be full):', err);
    // If quota exceeded, save without heavy dataUrl thumbnails
    try {
      const lightweight: StoredExperiment = {
        ...exp,
        variants: exp.variants.map((v) => ({ ...v, dataUrl: undefined })),
      };
      const existing = loadStoredExperiments();
      const filtered = existing.filter((e) => e.id !== exp.id);
      localStorage.setItem(LOCALSTORAGE_EXPERIMENTS_KEY, JSON.stringify([lightweight, ...filtered]));
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Delete a stored experiment
 */
export function deleteStoredExperiment(id: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const existing = loadStoredExperiments();
  const updated = existing.filter((e) => e.id !== id);
  localStorage.setItem(LOCALSTORAGE_EXPERIMENTS_KEY, JSON.stringify(updated));
}

/**
 * Convert any lab variant directly into a DitherStudio User Preset
 */
export function convertVariantToPreset(
  variant: StoredVariant,
  presetName?: string,
  presetDescription?: string
): Preset {
  return {
    id: `preset-lab-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    name: presetName || `Visual Lab: ${variant.name}`,
    description: presetDescription || `Preset generado desde Visual Lab (${variant.description})`,
    isBuiltin: false,
    createdAt: Date.now(),
    config: JSON.parse(JSON.stringify(variant.config)),
  };
}

/**
 * Trigger browser file download of experiment as JSON
 */
export function exportExperimentAsJson(exp: StoredExperiment): void {
  if (typeof document === 'undefined') return;
  const jsonStr = JSON.stringify(exp, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${exp.id.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}_experiment.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Trigger download of a variant's PNG image
 */
export function downloadVariantPng(variant: StoredVariant, filename?: string): void {
  if (!variant.dataUrl || typeof document === 'undefined') return;
  const a = document.createElement('a');
  a.href = variant.dataUrl;
  a.download = filename || `${variant.id}_output.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
