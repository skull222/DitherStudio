/** Minimal ZIP writer using uncompressed entries. Keeps insertion order intact. */
const encoder = new TextEncoder();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function u16(value: number): Uint8Array {
  return new Uint8Array([value & 255, (value >>> 8) & 255]);
}

function u32(value: number): Uint8Array {
  return new Uint8Array([value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255]);
}

export class ZipArchive {
  private readonly entries: { name: Uint8Array; data: Uint8Array; crc: number; offset: number }[] = [];

  async add(name: string, value: Blob | Uint8Array | string): Promise<void> {
    const data = typeof value === 'string'
      ? encoder.encode(value)
      : value instanceof Blob ? new Uint8Array(await value.arrayBuffer()) : value;
    this.entries.push({ name: encoder.encode(name), data, crc: crc32(data), offset: 0 });
  }

  toBlob(): Blob {
    const chunks: Uint8Array[] = [];
    let offset = 0;
    for (const entry of this.entries) {
      entry.offset = offset;
      const header = new Uint8Array([
        ...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0),
        ...u32(entry.crc), ...u32(entry.data.length), ...u32(entry.data.length),
        ...u16(entry.name.length), ...u16(0), ...entry.name,
      ]);
      chunks.push(header, entry.data);
      offset += header.length + entry.data.length;
    }
    const centralOffset = offset;
    for (const entry of this.entries) {
      const header = new Uint8Array([
        ...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0),
        ...u32(entry.crc), ...u32(entry.data.length), ...u32(entry.data.length),
        ...u16(entry.name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(entry.offset), ...entry.name,
      ]);
      chunks.push(header);
      offset += header.length;
    }
    chunks.push(new Uint8Array([
      ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(this.entries.length), ...u16(this.entries.length),
      ...u32(offset - centralOffset), ...u32(centralOffset), ...u16(0),
    ]));
    const output = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.length, 0));
    let cursor = 0;
    for (const chunk of chunks) {
      output.set(chunk, cursor);
      cursor += chunk.length;
    }
    return new Blob([output.buffer], { type: 'application/zip' });
  }
}
