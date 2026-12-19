import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as path from 'node:path';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as crypto from 'node:crypto';
import { PNG } from 'pngjs';
import { generateCorpus, generateHorizontalGradient, generateCheckerboard1, generateSolidBlack, generateColorBars, } from '../src/corpus/generator';
describe('Corpus Generator', () => {
    let tempDir1;
    let tempDir2;
    beforeAll(() => {
        tempDir1 = fs.mkdtempSync(path.join(os.tmpdir(), 'ditherlab-corpus-1-'));
        tempDir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'ditherlab-corpus-2-'));
    });
    afterAll(() => {
        fs.rmSync(tempDir1, { recursive: true, force: true });
        fs.rmSync(tempDir2, { recursive: true, force: true });
    });
    it('generates all expected images and metadata files', () => {
        const entries = generateCorpus(tempDir1);
        expect(entries.length).toBe(17);
        for (const entry of entries) {
            const pngPath = path.join(tempDir1, entry.filename);
            const metaPath = path.join(tempDir1, `${entry.id}.meta.json`);
            expect(fs.existsSync(pngPath)).toBe(true);
            expect(fs.existsSync(metaPath)).toBe(true);
            const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
            expect(meta.id).toBe(entry.id);
            expect(meta.deterministic).toBe(true);
            expect(meta.width).toBe(256);
            expect(meta.height).toBe(256);
        }
    });
    it('produces valid PNG files with 256x256 dimensions', () => {
        const filePath = path.join(tempDir1, 'horizontal-gradient.png');
        const buffer = fs.readFileSync(filePath);
        const png = PNG.sync.read(buffer);
        expect(png.width).toBe(256);
        expect(png.height).toBe(256);
    });
    it('guarantees deterministic reproducible output with identical SHA-256', () => {
        generateCorpus(tempDir2);
        const files = fs.readdirSync(tempDir1).filter((f) => f.endsWith('.png'));
        expect(files.length).toBeGreaterThan(0);
        for (const file of files) {
            const hash1 = crypto
                .createHash('sha256')
                .update(fs.readFileSync(path.join(tempDir1, file)))
                .digest('hex');
            const hash2 = crypto
                .createHash('sha256')
                .update(fs.readFileSync(path.join(tempDir2, file)))
                .digest('hex');
            expect(hash1).toBe(hash2);
        }
    });
    it('horizontal gradient has expected monotonic pixel values', () => {
        const img = generateHorizontalGradient();
        // (x=0, y=128) should be 0
        const idxStart = (128 * 256 + 0) * 4;
        expect(img.data[idxStart]).toBe(0);
        // (x=255, y=128) should be 255
        const idxEnd = (128 * 256 + 255) * 4;
        expect(img.data[idxEnd]).toBe(255);
        // (x=128, y=128) should be 128
        const idxMid = (128 * 256 + 128) * 4;
        expect(img.data[idxMid]).toBe(128);
    });
    it('checkerboard-1 alternates on every pixel', () => {
        const img = generateCheckerboard1();
        // (0,0) -> 0
        expect(img.data[0]).toBe(0);
        // (1,0) -> 255
        expect(img.data[4]).toBe(255);
        // (0,1) -> 255
        expect(img.data[256 * 4]).toBe(255);
        // (1,1) -> 0
        expect(img.data[(256 + 1) * 4]).toBe(0);
    });
    it('solid black has only zeros', () => {
        const img = generateSolidBlack();
        for (let i = 0; i < 256 * 256; i++) {
            expect(img.data[i * 4]).toBe(0);
            expect(img.data[i * 4 + 1]).toBe(0);
            expect(img.data[i * 4 + 2]).toBe(0);
            expect(img.data[i * 4 + 3]).toBe(255);
        }
    });
    it('color bars contain correct primary and secondary colors', () => {
        const img = generateColorBars();
        // Bar 0: Red (x=16, y=100)
        let idx = (100 * 256 + 16) * 4;
        expect(img.data[idx]).toBe(255);
        expect(img.data[idx + 1]).toBe(0);
        expect(img.data[idx + 2]).toBe(0);
        // Bar 1: Green (x=48, y=100)
        idx = (100 * 256 + 48) * 4;
        expect(img.data[idx]).toBe(0);
        expect(img.data[idx + 1]).toBe(255);
        expect(img.data[idx + 2]).toBe(0);
        // Bar 2: Blue (x=80, y=100)
        idx = (100 * 256 + 80) * 4;
        expect(img.data[idx]).toBe(0);
        expect(img.data[idx + 1]).toBe(0);
        expect(img.data[idx + 2]).toBe(255);
    });
});
//# sourceMappingURL=corpus.test.js.map