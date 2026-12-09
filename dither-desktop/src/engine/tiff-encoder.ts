/**
 * Simple Little-Endian Baseline TIFF Encoder (Uncompressed RGBA)
 * Supports standard 8-bit per channel images.
 */

export function encodeTIFF(imageData: ImageData): ArrayBuffer {
  const { width, height, data } = imageData;
  const numChannels = 4;
  const pixelDataSize = width * height * numChannels;

  // Header (8 bytes) + IFD (2 + 13 tags * 12 + 4) + Extra Data + Pixel Data
  const numTags = 13;
  const ifdSize = 2 + numTags * 12 + 4;
  const headerSize = 8;
  
  // Extra data: BitsPerSample (8 bytes), XRes (8 bytes), YRes (8 bytes)
  const extraDataSize = 8 + 8 + 8;
  
  const ifdOffset = headerSize;
  const extraDataOffset = headerSize + ifdSize;
  const pixelDataOffset = extraDataOffset + extraDataSize;
  
  const totalSize = pixelDataOffset + pixelDataSize;
  if (totalSize > 0xffffffff || data.length !== pixelDataSize) {
    throw new RangeError('Image dimensions exceed baseline TIFF limits or pixel data is invalid.');
  }
  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);
  
  // 1. TIFF Header
  view.setUint16(0, 0x4949, true); // "II" (Little Endian)
  view.setUint16(2, 42, true);     // Magic number
  view.setUint32(4, ifdOffset, true);
  
  // 2. IFD (Image File Directory)
  let offset = ifdOffset;
  view.setUint16(offset, numTags, true);
  offset += 2;
  
  const writeTag = (tag: number, type: number, count: number, valueOrOffset: number) => {
    view.setUint16(offset, tag, true);
    view.setUint16(offset + 2, type, true);
    view.setUint32(offset + 4, count, true);
    view.setUint32(offset + 8, valueOrOffset, true);
    offset += 12;
  };
  
  // Types: 3 = SHORT (16-bit), 4 = LONG (32-bit), 5 = RATIONAL (2x 32-bit)
  writeTag(0x0100, 4, 1, width);                // ImageWidth
  writeTag(0x0101, 4, 1, height);               // ImageLength
  writeTag(0x0102, 3, 4, extraDataOffset);      // BitsPerSample: [8, 8, 8, 8]
  writeTag(0x0103, 3, 1, 1);                // Compression: 1 (None)
  writeTag(0x0106, 3, 1, 2);                // PhotometricInterpretation: 2 (RGB)
  writeTag(0x0111, 4, 1, pixelDataOffset);      // StripOffsets
  writeTag(0x0115, 3, 1, 4);                // SamplesPerPixel: 4
  writeTag(0x0116, 4, 1, height);              // RowsPerStrip
  writeTag(0x0117, 4, 1, pixelDataSize);        // StripByteCounts
  writeTag(0x010A, 5, 1, extraDataOffset + 8);  // XResolution
  writeTag(0x011B, 5, 1, extraDataOffset + 16); // YResolution
  writeTag(0x0128, 3, 1, 2);                // ResolutionUnit: 2 (Inch)
  writeTag(0x0152, 3, 1, 2);                // ExtraSamples: 2 (Unassociated alpha)

  view.setUint32(offset, 0, true); // End of IFD
  
  // 3. Extra Data Values
  // BitsPerSample (4 x 8-bit)
  view.setUint16(extraDataOffset, 8, true);
  view.setUint16(extraDataOffset + 2, 8, true);
  view.setUint16(extraDataOffset + 4, 8, true);
  view.setUint16(extraDataOffset + 6, 8, true);
  
  // XResolution (72/1)
  view.setUint32(extraDataOffset + 8, 72, true);
  view.setUint32(extraDataOffset + 12, 1, true);
  
  // YResolution (72/1)
  view.setUint32(extraDataOffset + 16, 72, true);
  view.setUint32(extraDataOffset + 20, 1, true);
  
  // 4. Pixel Data
  const pixelBytes = new Uint8Array(buffer, pixelDataOffset, pixelDataSize);
  pixelBytes.set(data);
  
  return buffer;
 }
