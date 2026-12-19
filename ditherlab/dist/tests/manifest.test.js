import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as path from 'node:path';
import * as fs from 'node:fs';
import * as os from 'node:os';
import { scanDirectory, loadManifest, verifyManifest, buildProjectManifest, } from '../src/catalog/manifest';
import { generateCorpus } from '../src/corpus/generator';
describe('Manifest & Catalog Manager', () => {
    let tempRefDir;
    let tempGenDir;
    let manifestPath;
    beforeAll(() => {
        tempRefDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ditherlab-man-ref-'));
        tempGenDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ditherlab-man-gen-'));
        manifestPath = path.join(tempRefDir, 'manifest.json');
        generateCorpus(tempRefDir);
    });
    afterAll(() => {
        fs.rmSync(tempRefDir, { recursive: true, force: true });
        fs.rmSync(tempGenDir, { recursive: true, force: true });
    });
    it('scans directory and populates file dimensions and SHA-256', () => {
        const entries = scanDirectory(tempRefDir, 'reference', 'synthetic-corpus');
        expect(entries.length).toBe(17);
        for (const e of entries) {
            expect(e.sha256).toMatch(/^[a-f0-9]{64}$/);
            expect(e.width).toBe(256);
            expect(e.height).toBe(256);
            expect(e.category).toBe('reference');
            expect(e.provenance).toBe('synthetic-corpus');
        }
    });
    it('saves and reloads manifest json', () => {
        const m = buildProjectManifest(tempRefDir, tempGenDir, manifestPath);
        expect(fs.existsSync(manifestPath)).toBe(true);
        const loaded = loadManifest(manifestPath);
        expect(loaded.entries.length).toBe(m.entries.length);
        expect(loaded.version).toBe('1.0.0');
    });
    it('verifies manifest integrity and detects missing files', () => {
        const m = buildProjectManifest(tempRefDir, tempGenDir, manifestPath);
        const initialCheck = verifyManifest(m);
        expect(initialCheck.valid.length).toBe(m.entries.length);
        expect(initialCheck.missing.length).toBe(0);
        // Tamper with one entry
        const fakeEntry = {
            ...m.entries[0],
            path: 'non_existent_image.png',
        };
        m.entries.push(fakeEntry);
        const checkWithMissing = verifyManifest(m);
        expect(checkWithMissing.missing.length).toBe(1);
    });
});
//# sourceMappingURL=manifest.test.js.map