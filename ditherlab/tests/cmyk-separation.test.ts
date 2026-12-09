import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_CMYK_SETTINGS,
  separateCMYK,
  type CMYKSeparationSettings,
} from '../../dither-desktop/src/engine/cmyk-separation';

class ImageDataMock {
  constructor(
    public data: Uint8ClampedArray,
    public width: number,
    public height: number,
  ) {}
}

function imageData(bytes: number[], width: number, height: number): ImageData {
  vi.stubGlobal('ImageData', ImageDataMock);
  return new ImageData(new Uint8ClampedArray(bytes), width, height);
}

function settings(overrides: Partial<CMYKSeparationSettings> = {}): CMYKSeparationSettings {
  return {
    ...DEFAULT_CMYK_SETTINGS,
    angles: { ...DEFAULT_CMYK_SETTINGS.angles },
    registration: {},
    spots: [],
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('CMYK plate separation', () => {
  it('creates independent process plates with correct primary ink coverage', () => {
    const cyanImage = imageData([0, 255, 255, 255], 1, 1);
    const result = separateCMYK(cyanImage, settings());

    expect(result.plates.map((plate) => plate.id)).toEqual(['C', 'M', 'Y', 'K']);
    expect(result.plates.map((plate) => plate.coverage[0])).toEqual([255, 0, 0, 0]);
  });

  it('knocks process ink out beneath matching spot ink while overprint preserves it', () => {
    const redImage = imageData([255, 0, 0, 255], 1, 1);
    const spot = [{ id: 'spot-red', name: 'Rojo', color: '#ff0000', angle: 30 }];
    const overprint = separateCMYK(redImage, settings({ spots: spot, spotTolerance: 4 }));
    const knockout = separateCMYK(redImage, settings({
      spots: spot,
      spotTolerance: 4,
      printMode: 'knockout',
    }));

    expect(overprint.plates[1].coverage[0]).toBe(255);
    expect(overprint.plates[2].coverage[0]).toBe(255);
    expect(overprint.plates[4].coverage[0]).toBe(255);
    expect(knockout.plates[1].coverage[0]).toBe(0);
    expect(knockout.plates[2].coverage[0]).toBe(0);
    expect(knockout.plates[4].coverage[0]).toBe(255);
  });

  it('applies registration offsets to the selected plate', () => {
    const cyanImage = imageData([
      0, 255, 255, 255,
      0, 255, 255, 255,
      0, 255, 255, 255,
    ], 3, 1);
    const result = separateCMYK(cyanImage, settings({
      frequency: 2,
      registration: { C: { x: 1, y: 0 } },
    }));

    expect([...result.plates[0].coverage]).toEqual([0, 255, 255]);
  });

  it('uses independent screen angles to create different rosette plate patterns', () => {
    const bytes = new Uint8ClampedArray(32 * 32 * 4);
    for (let pixel = 0; pixel < 32 * 32; pixel += 1) {
      bytes[pixel * 4] = 128;
      bytes[pixel * 4 + 1] = 128;
      bytes[pixel * 4 + 2] = 128;
      bytes[pixel * 4 + 3] = 255;
    }
    const source = imageData([...bytes], 32, 32);
    const unrotated = separateCMYK(source, settings({
      frequency: 6,
      angles: { C: 15, M: 75, Y: 0, K: 0 },
    }));
    const rotated = separateCMYK(source, settings({
      frequency: 6,
      angles: { C: 15, M: 75, Y: 0, K: 45 },
    }));

    expect(unrotated.plates[3].coverage).not.toEqual(rotated.plates[3].coverage);
  });

  it('expands screened ink when spread is positive', () => {
    const bytes = new Uint8ClampedArray(5 * 5 * 4);
    bytes.fill(255);
    const center = (2 * 5 + 2) * 4;
    bytes[center] = 0;
    bytes[center + 1] = 0;
    bytes[center + 2] = 0;
    const blackImage = imageData([...bytes], 5, 5);
    const result = separateCMYK(blackImage, settings({ frequency: 2, spreadChoke: 1 }));

    expect([...result.plates[3].coverage].filter((coverage) => coverage > 0).length).toBeGreaterThan(1);
  });
});
