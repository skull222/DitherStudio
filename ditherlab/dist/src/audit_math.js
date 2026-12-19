import { processDotHalftone, processLineHalftone, processClusteredDotHalftone, } from '../../dither-desktop/src/engine/halftone';
console.log('=== AUDITORIA MATEMATICA DE SEMITONOS ===\n');
// 1. Clustered Dot Spot Function & Thresholds
const S = 16;
const twoPi = 2 * Math.PI;
console.log('1. Spot function T(u, v) = 0.5 * (1.0 + 0.5 * (cos(2pi u) + cos(2pi v)))');
const tCenter = 0.5 * (1.0 + 0.5 * (Math.cos(twoPi * 0.5) + Math.cos(twoPi * 0.5)));
const tCorner = 0.5 * (1.0 + 0.5 * (Math.cos(twoPi * 0.0) + Math.cos(twoPi * 0.0)));
const tEdge = 0.5 * (1.0 + 0.5 * (Math.cos(twoPi * 0.5) + Math.cos(twoPi * 0.0)));
console.log(`   Center (0.5, 0.5): T = ${tCenter.toFixed(4)} (Minimum threshold: ink begins here)`);
console.log(`   Corner (0.0, 0.0): T = ${tCorner.toFixed(4)} (Maximum threshold: last ink area)`);
console.log(`   Edge   (0.5, 0.0): T = ${tEdge.toFixed(4)} (Checkerboard midpoint)`);
// Test ink growth for Clustered Dot on solid tones: 0%, 25%, 50%, 75%, 100%
console.log('\n2. Tinta real y cobertura en Clustered Dot (S=16, celda 16x16, mono):');
for (const inkFrac of [0.0, 0.25, 0.50, 0.75, 1.0]) {
    const lumVal = Math.round((1.0 - inkFrac) * 255);
    const buf = new Uint8Array(S * S * 4);
    for (let i = 0; i < buf.length; i += 4) {
        buf[i] = lumVal;
        buf[i + 1] = lumVal;
        buf[i + 2] = lumVal;
        buf[i + 3] = 255;
    }
    const out = processClusteredDotHalftone({
        width: S,
        height: S,
        preprocessed: buf,
        config: { type: 'clustered-dot', frequency: S, angle: 0, intensity: 1.0 },
        colorMode: 'mono',
        levels: 2,
        alphaConfig: { mode: 'opaque', threshold: 128 },
        luminanceModel: 'bt601',
    });
    let blackCount = 0;
    for (let i = 0; i < out.length; i += 4) {
        if (out[i] === 0)
            blackCount++;
    }
    console.log(`   Target Ink: ${(inkFrac * 100).toFixed(0)}% (Lum: ${lumVal}) -> Black Pixels: ${blackCount}/${S * S} (${((blackCount / (S * S)) * 100).toFixed(2)}%)`);
}
// Test Dot Halftone ink growth on solid tones:
console.log('\n3. Tinta real y cobertura en Dot Halftone (S=16, celda 16x16, mono):');
for (const inkFrac of [0.0, 0.25, 0.50, 0.75, 1.0]) {
    const lumVal = Math.round((1.0 - inkFrac) * 255);
    const buf = new Uint8Array(S * S * 4);
    for (let i = 0; i < buf.length; i += 4) {
        buf[i] = lumVal;
        buf[i + 1] = lumVal;
        buf[i + 2] = lumVal;
        buf[i + 3] = 255;
    }
    const out = processDotHalftone({
        width: S,
        height: S,
        preprocessed: buf,
        config: { type: 'dot', frequency: S, angle: 0, intensity: 1.0 },
        colorMode: 'mono',
        levels: 2,
        alphaConfig: { mode: 'opaque', threshold: 128 },
        luminanceModel: 'bt601',
    });
    let blackCount = 0;
    for (let i = 0; i < out.length; i += 4) {
        if (out[i] === 0)
            blackCount++;
    }
    console.log(`   Target Ink: ${(inkFrac * 100).toFixed(0)}% (Lum: ${lumVal}) -> Black Pixels: ${blackCount}/${S * S} (${((blackCount / (S * S)) * 100).toFixed(2)}%)`);
}
// Test Line Halftone ink growth on solid tones:
console.log('\n4. Tinta real y cobertura en Line Halftone (S=16, celda 16x16, mono):');
for (const inkFrac of [0.0, 0.25, 0.50, 0.75, 1.0]) {
    const lumVal = Math.round((1.0 - inkFrac) * 255);
    const buf = new Uint8Array(S * S * 4);
    for (let i = 0; i < buf.length; i += 4) {
        buf[i] = lumVal;
        buf[i + 1] = lumVal;
        buf[i + 2] = lumVal;
        buf[i + 3] = 255;
    }
    const out = processLineHalftone({
        width: S,
        height: S,
        preprocessed: buf,
        config: { type: 'line', frequency: S, angle: 0, intensity: 1.0 },
        colorMode: 'mono',
        levels: 2,
        alphaConfig: { mode: 'opaque', threshold: 128 },
        luminanceModel: 'bt601',
    });
    let blackCount = 0;
    for (let i = 0; i < out.length; i += 4) {
        if (out[i] === 0)
            blackCount++;
    }
    console.log(`   Target Ink: ${(inkFrac * 100).toFixed(0)}% (Lum: ${lumVal}) -> Black Pixels: ${blackCount}/${S * S} (${((blackCount / (S * S)) * 100).toFixed(2)}%)`);
}
//# sourceMappingURL=audit_math.js.map