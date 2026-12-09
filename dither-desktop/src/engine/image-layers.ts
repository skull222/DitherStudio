export interface ColorLayer {
  colorKey: string;
  imageData: ImageData;
}

export function* iterateColorLayers(imageData: ImageData): Generator<ColorLayer> {
  const { width, height, data } = imageData;
  const colorOffsets = new Map<string, number[]>();

  for (let offset = 0; offset < data.length; offset += 4) {
    if (data[offset + 3] === 0) continue;

    const colorKey = `${data[offset]}_${data[offset + 1]}_${data[offset + 2]}`;
    let offsets = colorOffsets.get(colorKey);
    if (!offsets) {
      offsets = [];
      colorOffsets.set(colorKey, offsets);
    }
    offsets.push(offset);
  }

  for (const [colorKey, offsets] of colorOffsets) {
    const layerData = new Uint8ClampedArray(data.length);
    for (const offset of offsets) {
      layerData[offset] = data[offset];
      layerData[offset + 1] = data[offset + 1];
      layerData[offset + 2] = data[offset + 2];
      layerData[offset + 3] = data[offset + 3];
    }
    yield { colorKey, imageData: new ImageData(layerData, width, height) };
  }
}
