// @ts-ignore vitest module may be unavailable to the editor before dependencies are installed
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  loadSessionMetadata,
  parseProjectFile,
  saveSessionMetadata,
} from '../engine/project-storage';
import { getNeutralConfig } from '../engine/visual-lab-parameter-engine';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Project storage & session persistence', () => {
  it('parses a valid v1 ditherstudio-project file and restores config, history, and viewport', async () => {
    const config = { ...getNeutralConfig(), algorithm: 'atkinson' as const, levels: 4 };
    const raw = JSON.stringify({
      format: 'ditherstudio-project',
      version: 1,
      savedAt: 1700000000000,
      imageFileName: 'test-photo',
      image: null,
      config,
      history: [
        { id: 'h-0', label: 'Inicio', timestamp: 1700000000000, config },
        { id: 'h-1', label: 'Atkinson', timestamp: 1700000001000, config },
      ],
      historyIndex: 1,
      viewport: {
        zoom: 1.5,
        pan: { x: 12, y: -8 },
        viewMode: 'dither-only',
        splitPos: 0.35,
        crispPixels: false,
      },
    });

    const { project, imageData } = await parseProjectFile(raw);
    expect(imageData).toBeNull();
    expect(project.imageFileName).toBe('test-photo');
    expect(project.config.algorithm).toBe('atkinson');
    expect(project.history).toHaveLength(2);
    expect(project.historyIndex).toBe(1);
    expect(project.viewport.zoom).toBe(1.5);
    expect(project.viewport.viewMode).toBe('dither-only');
  });

  it('persists and restores session metadata and history in localStorage', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    });

    const config = getNeutralConfig();
    saveSessionMetadata({
      imageFileName: 'session-img',
      config,
      history: [
        { id: 's-0', label: 'Paso 1', timestamp: 1000, config },
        { id: 's-1', label: 'Paso 2', timestamp: 2000, config },
      ],
      historyIndex: 1,
      viewport: {
        zoom: 2,
        pan: { x: 5, y: 10 },
        viewMode: 'split',
        splitPos: 0.6,
        crispPixels: true,
      },
    });

    const loaded = loadSessionMetadata();
    expect(loaded).not.toBeNull();
    expect(loaded?.imageFileName).toBe('session-img');
    expect(loaded?.history).toHaveLength(2);
    expect(loaded?.historyIndex).toBe(1);
    expect(loaded?.viewport.splitPos).toBe(0.6);
  });
});
