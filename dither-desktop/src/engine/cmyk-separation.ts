export type ProcessPlateName = 'C' | 'M' | 'Y' | 'K';

export interface SpotInk {
  id: string;
  name: string;
  color: string;
  angle: number;
}

export interface PlateRegistration {
  x: number;
  y: number;
}

export interface CMYKSeparationSettings {
  angles: Record<ProcessPlateName, number>;
  frequency: number;
  spreadChoke: number;
  registration: Record<string, PlateRegistration>;
  printMode: 'overprint' | 'knockout';
  spots: SpotInk[];
  spotTolerance: number;
}

export interface SeparatedPlate {
  id: string;
  name: string;
  color: [number, number, number];
  angle: number;
  coverage: Uint8Array;
}

export interface CMYKSeparation {
  width: number;
  height: number;
  plates: SeparatedPlate[];
  composite: ImageData;
}

export const DEFAULT_CMYK_SETTINGS: CMYKSeparationSettings = {
  angles: { C: 15, M: 75, Y: 0, K: 45 },
  frequency: 8,
  spreadChoke: 0,
  registration: {},
  printMode: 'overprint',
  spots: [],
  spotTolerance: 64,
};

const PROCESS_PLATES: Array<{
  id: ProcessPlateName;
  name: string;
  color: [number, number, number];
}> = [
  { id: 'C', name: 'Cian', color: [0, 174, 239] },
  { id: 'M', name: 'Magenta', color: [236, 0, 140] },
  { id: 'Y', name: 'Amarillo', color: [255, 242, 0] },
  { id: 'K', name: 'Negro', color: [35, 31, 32] },
];

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function hexToRgb(hex: string): [number, number, number] {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`Invalid spot ink color: ${hex}`);
  const value = match[1];
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function mod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

function screenCoverage(
  coverage: Uint8Array,
  width: number,
  height: number,
  angle: number,
  frequency: number,
): Uint8Array {
  const result = new Uint8Array(coverage.length);
  const radians = (angle * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const spacing = Math.max(2, frequency);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = y * width + x;
      if (coverage[offset] === 0) continue;

      const rotatedX = x * cos + y * sin;
      const rotatedY = -x * sin + y * cos;
      const cellX = Math.floor(rotatedX / spacing);
      const cellY = Math.floor(rotatedY / spacing);
      const matrixIndex = mod(cellY, 4) * 4 + mod(cellX, 4);
      const threshold = ((BAYER_4X4[matrixIndex] + 0.5) / 16) * 255;
      if (coverage[offset] > threshold) result[offset] = coverage[offset];
    }
  }
  return result;
}

function applySpreadChoke(mask: Uint8Array, width: number, height: number, amount: number): Uint8Array {
  const radius = Math.min(8, Math.abs(Math.trunc(amount)));
  if (radius === 0) return mask;
  const horizontal = new Uint8Array(mask.length);
  const result = new Uint8Array(mask.length);
  const dilate = amount > 0;
  const windowSize = radius * 2 + 1;

  for (let y = 0; y < height; y += 1) {
    let inkCount = 0;
    for (let x = 0; x <= radius && x < width; x += 1) {
      if (mask[y * width + x] > 0) inkCount += 1;
    }
    for (let x = 0; x < width; x += 1) {
      const offset = y * width + x;
      if (dilate ? inkCount > 0 : inkCount === windowSize) horizontal[offset] = 255;
      const leavingX = x - radius;
      const enteringX = x + radius + 1;
      if (leavingX >= 0 && mask[y * width + leavingX] > 0) inkCount -= 1;
      if (enteringX < width && mask[y * width + enteringX] > 0) inkCount += 1;
    }
  }

  for (let x = 0; x < width; x += 1) {
    let inkCount = 0;
    for (let y = 0; y <= radius && y < height; y += 1) {
      if (horizontal[y * width + x] > 0) inkCount += 1;
    }
    for (let y = 0; y < height; y += 1) {
      const offset = y * width + x;
      if (dilate ? inkCount > 0 : inkCount === windowSize) result[offset] = 255;
      const leavingY = y - radius;
      const enteringY = y + radius + 1;
      if (leavingY >= 0 && horizontal[leavingY * width + x] > 0) inkCount -= 1;
      if (enteringY < height && horizontal[enteringY * width + x] > 0) inkCount += 1;
    }
  }
  return result;
}

function translateMask(
  mask: Uint8Array,
  width: number,
  height: number,
  registration: PlateRegistration,
): Uint8Array {
  const dx = Math.trunc(registration.x);
  const dy = Math.trunc(registration.y);
  if (dx === 0 && dy === 0) return mask;

  const result = new Uint8Array(mask.length);
  for (let y = 0; y < height; y += 1) {
    const targetY = y + dy;
    if (targetY < 0 || targetY >= height) continue;
    for (let x = 0; x < width; x += 1) {
      const targetX = x + dx;
      if (targetX >= 0 && targetX < width) {
        result[targetY * width + targetX] = mask[y * width + x];
      }
    }
  }
  return result;
}

function rgbDistanceSquared(
  data: Uint8ClampedArray,
  offset: number,
  color: [number, number, number],
): number {
  const red = data[offset] - color[0];
  const green = data[offset + 1] - color[1];
  const blue = data[offset + 2] - color[2];
  return red * red + green * green + blue * blue;
}

export function separateCMYK(
  image: ImageData,
  settings: CMYKSeparationSettings = DEFAULT_CMYK_SETTINGS,
): CMYKSeparation {
  const { width, height, data } = image;
  const pixelCount = width * height;
  const rawCoverage = PROCESS_PLATES.map(() => new Uint8Array(pixelCount));

  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    const offset = pixel * 4;
    const alpha = data[offset + 3] / 255;
    if (alpha === 0) continue;

    const red = data[offset] / 255;
    const green = data[offset + 1] / 255;
    const blue = data[offset + 2] / 255;
    const black = 1 - Math.max(red, green, blue);
    const denominator = 1 - black;
    const cyan = denominator === 0 ? 0 : (1 - red - black) / denominator;
    const magenta = denominator === 0 ? 0 : (1 - green - black) / denominator;
    const yellow = denominator === 0 ? 0 : (1 - blue - black) / denominator;
    rawCoverage[0][pixel] = Math.round(clamp(cyan * alpha, 0, 1) * 255);
    rawCoverage[1][pixel] = Math.round(clamp(magenta * alpha, 0, 1) * 255);
    rawCoverage[2][pixel] = Math.round(clamp(yellow * alpha, 0, 1) * 255);
    rawCoverage[3][pixel] = Math.round(clamp(black * alpha, 0, 1) * 255);
  }

  const spots = settings.spots.map((spot) => ({
    definition: spot,
    color: hexToRgb(spot.color),
    coverage: new Uint8Array(pixelCount),
  }));
  const toleranceSquared = Math.max(0, settings.spotTolerance) ** 2;
  if (spots.length > 0 && toleranceSquared > 0) {
    for (let pixel = 0; pixel < pixelCount; pixel += 1) {
      const offset = pixel * 4;
      if (data[offset + 3] === 0) continue;
      let closest = -1;
      let closestDistance = toleranceSquared + 1;
      for (let index = 0; index < spots.length; index += 1) {
        const distance = rgbDistanceSquared(data, offset, spots[index].color);
        if (distance <= toleranceSquared && distance < closestDistance) {
          closest = index;
          closestDistance = distance;
        }
      }
      if (closest >= 0) spots[closest].coverage[pixel] = data[offset + 3];
    }
  }

  const registeredProcess = rawCoverage.map((coverage, index) => {
    const plate = PROCESS_PLATES[index];
    const screen = screenCoverage(coverage, width, height, settings.angles[plate.id], settings.frequency);
    const spread = applySpreadChoke(screen, width, height, settings.spreadChoke);
    return translateMask(
      spread,
      width,
      height,
      settings.registration[plate.id] ?? { x: 0, y: 0 },
    );
  });
  const registeredSpots = spots.map(({ definition, coverage }) => {
    const screen = screenCoverage(coverage, width, height, definition.angle, settings.frequency);
    const spread = applySpreadChoke(screen, width, height, settings.spreadChoke);
    return translateMask(
      spread,
      width,
      height,
      settings.registration[definition.id] ?? { x: 0, y: 0 },
    );
  });

  if (settings.printMode === 'knockout') {
    for (let pixel = 0; pixel < pixelCount; pixel += 1) {
      let knockout = 0;
      for (const spot of registeredSpots) knockout = Math.max(knockout, spot[pixel] / 255);
      if (knockout === 0) continue;
      for (const plate of registeredProcess) {
        plate[pixel] = Math.round(plate[pixel] * (1 - knockout));
      }
    }
  }

  const plates: SeparatedPlate[] = [
    ...PROCESS_PLATES.map((plate, index) => ({
      id: plate.id,
      name: plate.name,
      color: plate.color,
      angle: settings.angles[plate.id],
      coverage: registeredProcess[index],
    })),
    ...spots.map(({ definition, color }, index) => ({
      id: definition.id,
      name: definition.name,
      color,
      angle: definition.angle,
      coverage: registeredSpots[index],
    })),
  ];

  const compositeData = new Uint8ClampedArray(data.length);
  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    const offset = pixel * 4;
    const cyan = plates[0].coverage[pixel] / 255;
    const magenta = plates[1].coverage[pixel] / 255;
    const yellow = plates[2].coverage[pixel] / 255;
    const black = plates[3].coverage[pixel] / 255;
    let red = (1 - cyan) * (1 - black);
    let green = (1 - magenta) * (1 - black);
    let blue = (1 - yellow) * (1 - black);

    for (const plate of plates.slice(4)) {
      const amount = plate.coverage[pixel] / 255;
      red *= 1 - (1 - plate.color[0] / 255) * amount;
      green *= 1 - (1 - plate.color[1] / 255) * amount;
      blue *= 1 - (1 - plate.color[2] / 255) * amount;
    }
    compositeData[offset] = Math.round(red * 255);
    compositeData[offset + 1] = Math.round(green * 255);
    compositeData[offset + 2] = Math.round(blue * 255);
    compositeData[offset + 3] = data[offset + 3];
  }

  return {
    width,
    height,
    plates,
    composite: new ImageData(compositeData, width, height),
  };
}

export function plateToImageData(plate: SeparatedPlate, width: number, height: number): ImageData {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let pixel = 0; pixel < plate.coverage.length; pixel += 1) {
    const offset = pixel * 4;
    pixels[offset] = 0;
    pixels[offset + 1] = 0;
    pixels[offset + 2] = 0;
    pixels[offset + 3] = plate.coverage[pixel];
  }
  return new ImageData(pixels, width, height);
}
