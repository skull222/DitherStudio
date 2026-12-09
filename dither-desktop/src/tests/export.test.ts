import { afterEach, describe, expect, it, vi } from 'vitest';
import { imageDataToBlob } from '../engine/image-resizer';
import { iterateColorLayers } from '../engine/image-layers';

class ImageDataMock {
  constructor(
    public data: Uint8ClampedArray,
    public width: number,
    public height: number,
  ) {}
}

function createImageData(bytes: number[], width: number, height: number): ImageData {
  vi.stubGlobal('ImageData', ImageDataMock);
  return new ImageData(new Uint8ClampedArray(bytes), width, height);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Image export', () => {
  it('resolves TIFF export without allocating a browser canvas', async () => {
    const image = createImageData([12, 34, 56, 255], 1, 1);
    const blob = await imageDataToBlob(image, 'tiff');
    const bytes = new Uint8Array(await blob.arrayBuffer());

    expect(blob.type).toBe('image/tiff');
    expect([...bytes.slice(0, 4)]).toEqual([0x49, 0x49, 42, 0]);

    const view = new DataView(bytes.buffer);
    const ifdOffset = view.getUint32(4, true);
    const tagCount = view.getUint16(ifdOffset, true);
    let pixelOffset = 0;
    for (let index = 0; index < tagCount; index += 1) {
      const entry = ifdOffset + 2 + index * 12;
      if (view.getUint16(entry, true) === 0x0111) {
        pixelOffset = view.getUint32(entry + 8, true);
        break;
      }
    }
    expect([...bytes.slice(pixelOffset, pixelOffset + 4)]).toEqual([12, 34, 56, 255]);
  });

  it('creates one transparent layer per RGB color and merges pixels with different alpha', () => {
    const image = createImageData([
      255, 0, 0, 255,
      255, 0, 0, 128,
      0, 0, 255, 255,
      0, 255, 0, 0,
    ], 2, 2);

    const layers = [...iterateColorLayers(image)];

    expect(layers.map(({ colorKey }) => colorKey)).toEqual(['255_0_0', '0_0_255']);
    expect([...layers[0].imageData.data]).toEqual([
      255, 0, 0, 255,
      255, 0, 0, 128,
      0, 0, 0, 0,
      0, 0, 0, 0,
    ]);
    expect([...layers[1].imageData.data]).toEqual([
      0, 0, 0, 0,
      0, 0, 0, 0,
      0, 0, 255, 255,
      0, 0, 0, 0,
    ]);
  });
});
