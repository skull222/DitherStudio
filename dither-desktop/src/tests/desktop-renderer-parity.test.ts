// Vitest is provided as a test-runner dependency at runtime.
// @ts-ignore vitest module may be unavailable to the editor before dependencies are installed
import { afterEach, describe, expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { executeDither } from '../engine/engine-bridge';
import { type WorkerRequest, type WorkerResponse } from '../engine/worker';
import { getPaletteById } from '../engine/palettes';
import { getNeutralConfig } from '../engine/visual-lab-parameter-engine';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

const invokeMock = vi.mocked(invoke);

afterEach(() => {
  vi.unstubAllGlobals();
  invokeMock.mockReset();
});

describe('Desktop renderer parity', () => {
  it('uses the Rust native engine in Tauri for supported algorithms and preserves indexed palette colors', async () => {
    vi.stubGlobal('window', { __TAURI_INTERNALS__: {} });

    const expectedPalette = getPaletteById('gameboy-classic')?.colors ?? [[0, 0, 0]];
    invokeMock.mockResolvedValueOnce({
      width: 1,
      height: 1,
      rgba_data: [...expectedPalette[0], 255],
      duration_ms: 1.24,
      algorithm: 'Bayer4x4',
      status: 'ok',
    });

    const config = {
      ...getNeutralConfig(),
      algorithm: 'bayer-4x4' as const,
      colorMode: 'indexed' as const,
      paletteId: 'gameboy-classic',
    };
    const input = new Uint8Array([200, 100, 50, 255]);
    const result = await executeDither(1, 1, input, config);

    expect(result.stats.backend).toBe('rust-native');
    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(invokeMock).toHaveBeenCalledWith(
      'dither_image',
      expect.objectContaining({
        request: expect.objectContaining({
          algorithm: 'bayer-4x4',
          palette: expectedPalette,
        }),
      })
    );
    expect([...result.outputRgba]).toEqual([...expectedPalette[0], 255]);
  });

  it('falls back to the browser worker renderer when Rust native is unsupported or unavailable', async () => {
    vi.stubGlobal('window', { __TAURI_INTERNALS__: {} });

    const posted: WorkerRequest[] = [];
    class TestWorker {
      private readonly listeners = new Set<(event: MessageEvent<WorkerResponse>) => void>();

      addEventListener(_type: 'message', listener: (event: MessageEvent<WorkerResponse>) => void) {
        this.listeners.add(listener);
      }

      removeEventListener(_type: 'message', listener: (event: MessageEvent<WorkerResponse>) => void) {
        this.listeners.delete(listener);
      }

      postMessage(message: WorkerRequest) {
        posted.push(message);
        const paletteColor = message.options.palette?.[0] ?? [0, 0, 0];
        const rgba = new Uint8ClampedArray([...paletteColor, 255]);
        for (const listener of this.listeners) {
          listener({
            data: { id: message.id, rgba, durationMs: 0 },
          } as unknown as MessageEvent<WorkerResponse>);
        }
      }
    }

    vi.stubGlobal('Worker', TestWorker);
    const config = {
      ...getNeutralConfig(),
      algorithm: 'burkes' as const,
      colorMode: 'indexed' as const,
      paletteId: 'gameboy-classic',
    };
    const input = new Uint8Array([200, 100, 50, 255]);
    const result = await executeDither(1, 1, input, config);

    expect(result.stats.backend).toBe('web-worker');
    expect(posted).toHaveLength(1);
    expect(posted[0].options.palette).toEqual(getPaletteById('gameboy-classic')?.colors);
    expect([...result.outputRgba]).toEqual([...posted[0].options.palette![0], 255]);
    expect(invokeMock).not.toHaveBeenCalled();
  });
});
