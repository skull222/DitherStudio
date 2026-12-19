/**
 * DitherLab Catalog & Manifest Manager.
 *
 * Scans directories, computes SHA-256 hashes, parses image dimensions,
 * tracks provenance, and verifies integrity.
 */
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
export declare function hashFile(filePath: string): string;
/** Create a new empty manifest */
export declare function createManifest(): Manifest;
/** Scan a directory for PNG files and extract metadata */
export declare function scanDirectory(dir: string, category: 'reference' | 'generated', provenance: string): ManifestEntry[];
/** Load manifest from JSON file */
export declare function loadManifest(filePath: string): Manifest;
/** Save manifest to JSON file */
export declare function saveManifest(manifest: Manifest, filePath: string): void;
/** Verify integrity of entries in manifest */
export declare function verifyManifest(manifest: Manifest): {
    valid: ManifestEntry[];
    invalid: ManifestEntry[];
    missing: ManifestEntry[];
};
/** Build or refresh the full project manifest */
export declare function buildProjectManifest(referenceDir: string, generatedDir: string, outputPath: string): Manifest;
//# sourceMappingURL=manifest.d.ts.map