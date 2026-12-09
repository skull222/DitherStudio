/**
 * DitherLab Catalog & Manifest Manager.
 *
 * Scans directories, computes SHA-256 hashes, parses image dimensions,
 * tracks provenance, and verifies integrity.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import { PNG } from 'pngjs';

export interface ManifestEntry {
  id: string;
  filename: string;
  path: string;
  sha256: string;
  size: number;
  width: number;
  height: number;
  category: 'reference' | 'generated';
  provenance: string;
  createdAt: string;
}

export interface Manifest {
  version: string;
  createdAt: string;
  updatedAt: string;
  entries: ManifestEntry[];
}

/** Compute SHA-256 hash of a file */
export function hashFile(filePath: string): string {
  const fileBuffer = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(fileBuffer).digest('hex');
}

/** Create a new empty manifest */
export function createManifest(): Manifest {
  const now = new Date().toISOString();
  return {
    version: '1.0.0',
    createdAt: now,
    updatedAt: now,
    entries: [],
  };
}

/** Scan a directory for PNG files and extract metadata */
export function scanDirectory(
  dir: string,
  category: 'reference' | 'generated',
  provenance: string
): ManifestEntry[] {
  if (!fs.existsSync(dir)) {
    return [];
  }

  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.png'));
  const entries: ManifestEntry[] = [];

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stats = fs.statSync(fullPath);
    const sha256 = hashFile(fullPath);
    const id = path.parse(file).name;

    let width = 0;
    let height = 0;
    try {
      const buffer = fs.readFileSync(fullPath);
      const png = PNG.sync.read(buffer);
      width = png.width;
      height = png.height;
    } catch {
      // In case file is corrupt or unreadable
    }

    entries.push({
      id,
      filename: file,
      path: path.relative(process.cwd(), fullPath).replace(/\\/g, '/'),
      sha256,
      size: stats.size,
      width,
      height,
      category,
      provenance,
      createdAt: stats.birthtime.toISOString(),
    });
  }

  return entries;
}

/** Load manifest from JSON file */
export function loadManifest(filePath: string): Manifest {
  if (!fs.existsSync(filePath)) {
    return createManifest();
  }
  const content = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(content) as Manifest;
}

/** Save manifest to JSON file */
export function saveManifest(manifest: Manifest, filePath: string): void {
  manifest.updatedAt = new Date().toISOString();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(manifest, null, 2) + '\n', 'utf-8');
}

/** Verify integrity of entries in manifest */
export function verifyManifest(manifest: Manifest): {
  valid: ManifestEntry[];
  invalid: ManifestEntry[];
  missing: ManifestEntry[];
} {
  const valid: ManifestEntry[] = [];
  const invalid: ManifestEntry[] = [];
  const missing: ManifestEntry[] = [];

  for (const entry of manifest.entries) {
    const resolvedPath = path.resolve(entry.path);
    if (!fs.existsSync(resolvedPath)) {
      missing.push(entry);
      continue;
    }

    const currentHash = hashFile(resolvedPath);
    if (currentHash === entry.sha256) {
      valid.push(entry);
    } else {
      invalid.push(entry);
    }
  }

  return { valid, invalid, missing };
}

/** Build or refresh the full project manifest */
export function buildProjectManifest(
  referenceDir: string,
  generatedDir: string,
  outputPath: string
): Manifest {
  const referenceEntries = scanDirectory(referenceDir, 'reference', 'synthetic-corpus-v1');
  const generatedEntries = scanDirectory(generatedDir, 'generated', 'ditherlab-engine');

  const manifest: Manifest = {
    version: '1.0.0',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    entries: [...referenceEntries, ...generatedEntries],
  };

  saveManifest(manifest, outputPath);
  return manifest;
}

// CLI entry point
const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  (process.argv[1].endsWith('manifest.ts') || process.argv[1].endsWith('manifest.js'));

if (isMain) {
  const refDir = path.resolve('corpus/reference');
  const genDir = path.resolve('corpus/generated');
  const outPath = path.resolve('corpus/manifest.json');

  console.log(`Building manifest from:\n  - Ref: ${refDir}\n  - Gen: ${genDir}`);
  const m = buildProjectManifest(refDir, genDir, outPath);
  console.log(`Manifest created at ${outPath} with ${m.entries.length} entries.`);
}
