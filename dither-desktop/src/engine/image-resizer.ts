import { encodeTIFF } from './tiff-encoder';
/**
 * Image resizing, proxy generation, and format conversion utilities.
 */

export function generatePreviewProxy(
  source: ImageData,
  maxDimension: number = 1024
): ImageData {
  const { width, height } = source;

  if (width <= maxDimension && height <= maxDimension) {
    return source;
  }

  const aspect = width / height;
  let targetWidth = maxDimension;
  let targetHeight = maxDimension;

  if (width > height) {
    targetHeight = Math.round(maxDimension / aspect);
  } else {
    targetWidth = Math.round(maxDimension * aspect);
  }

  return resizeImageData(source, targetWidth, targetHeight, true);
}

export function resizeImageData(
  source: ImageData,
  targetWidth: number,
  targetHeight: number,
  smooth: boolean = true
): ImageData {
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = source.width;
  srcCanvas.height = source.height;
  const srcCtx = srcCanvas.getContext('2d')!;
  srcCtx.putImageData(source, 0, 0);

  const destCanvas = document.createElement('canvas');
  destCanvas.width = targetWidth;
  destCanvas.height = targetHeight;
  const destCtx = destCanvas.getContext('2d')!;

  destCtx.imageSmoothingEnabled = smooth;
  if (smooth) {
    destCtx.imageSmoothingQuality = 'high';
  }

  destCtx.drawImage(
    srcCanvas,
    0,
    0,
    source.width,
    source.height,
    0,
    0,
    targetWidth,
    targetHeight
  );

  return destCtx.getImageData(0, 0, targetWidth, targetHeight);
}

export function fileToImageData(file: File): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        resolve(ctx.getImageData(0, 0, img.naturalWidth, img.naturalHeight));
      };
      img.onerror = () => reject(new Error('Failed to load image file. Invalid or unsupported format.'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file from disk.'));
    reader.readAsDataURL(file);
  });
}

export function imageDataToBlob(
  imageData: ImageData,
  format: 'png' | 'jpeg' | 'webp' | 'tiff',
  quality: number = 0.92
): Promise<Blob> {
  if (format === 'tiff') {
    return Promise.resolve(new Blob([encodeTIFF(imageData)], { type: 'image/tiff' }));
  }

  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = imageData.width;
    canvas.height = imageData.height;
    const ctx = canvas.getContext('2d')!;
    ctx.putImageData(imageData, 0, 0);

    const mime = format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Canvas toBlob conversion failed.'));
        }
      },
      mime,
      quality
    );
  });
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
