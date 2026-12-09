/**
 * DitherLab Internal Visual Comparison Viewer
 *
 * Generates standalone, self-contained HTML inspection views with:
 * - 4-up synchronized view: Original, Result, Amplified Difference, and 100% / 400% Zoom
 * - Metrics summary panel (MAE, RMSE, identical pixel percentage)
 * - Channel histograms visualized via inline SVG
 * - Interactive pixel inspection & zoom canvas
 * - Multi-experiment dashboard overview
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { PNG } from 'pngjs';
import type { ComparisonReport, HistogramResult } from '../comparison/metrics';
import { loadExperimentLog } from '../experiment/runner';
import { loadPNG } from '../comparison/io';
import { compareImages, computeDiffImage } from '../comparison/metrics';

export interface ViewConfig {
  title: string;
  originalPath: string;
  resultPath: string;
  diffPath?: string;
  report: ComparisonReport;
  experimentId?: string;
  outputPath: string;
}

function fileToBase64DataUri(filePath: string): string {
  const buf = fs.readFileSync(filePath);
  return `data:image/png;base64,${buf.toString('base64')}`;
}

/** Render a single histogram (256 bins) to SVG */
function renderHistogramSVG(hist: number[], color: string, height = 50, width = 256): string {
  const max = Math.max(...hist, 1);
  const bars = hist
    .map((val, idx) => {
      const barH = (val / max) * height;
      const y = height - barH;
      return `<rect x="${idx}" y="${y.toFixed(1)}" width="1" height="${barH.toFixed(
        1
      )}" fill="${color}" opacity="0.8"/>`;
    })
    .join('');

  return `<svg viewBox="0 0 ${width} ${height}" class="hist-svg" style="width:100%;height:${height}px;background:#18181b;border-radius:4px;">${bars}</svg>`;
}

/** Generate a self-contained HTML comparison view for a single comparison */
export function generateComparisonView(config: ViewConfig): string {
  const origDataUri = fileToBase64DataUri(config.originalPath);
  const resDataUri = fileToBase64DataUri(config.resultPath);

  let diffDataUri = '';
  if (config.diffPath && fs.existsSync(config.diffPath)) {
    diffDataUri = fileToBase64DataUri(config.diffPath);
  } else {
    // Compute on the fly if needed
    const imgA = loadPNG(config.originalPath);
    const imgB = loadPNG(config.resultPath);
    const diffImg = computeDiffImage(imgA, imgB, 5);
    const png = new PNG({ width: diffImg.width, height: diffImg.height });
    for (let i = 0; i < diffImg.data.length; i++) png.data[i] = diffImg.data[i];
    const b = PNG.sync.write(png);
    diffDataUri = `data:image/png;base64,${b.toString('base64')}`;
  }

  const { report, title, experimentId = 'EXP' } = config;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>DitherLab — ${title}</title>
<style>
  :root {
    --bg: #09090b;
    --card-bg: #18181b;
    --border: #27272a;
    --text: #f4f4f5;
    --muted: #a1a1aa;
    --accent: #38bdf8;
    --danger: #f43f5e;
    --success: #10b981;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: var(--bg);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, monospace;
    padding: 24px;
    line-height: 1.5;
  }
  header {
    margin-bottom: 24px;
    border-bottom: 1px solid var(--border);
    padding-bottom: 16px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  h1 { font-size: 1.5rem; font-weight: 700; color: #fff; }
  .badge {
    background: #1e293b;
    color: var(--accent);
    padding: 4px 10px;
    border-radius: 9999px;
    font-size: 0.8rem;
    font-weight: 600;
  }
  .grid-4 {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;
    margin-bottom: 24px;
  }
  @media (max-width: 900px) {
    .grid-4 { grid-template-columns: 1fr; }
  }
  .panel {
    background: var(--card-bg);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 14px;
    display: flex;
    flex-direction: column;
  }
  .panel-title {
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 10px;
    display: flex;
    justify-content: space-between;
  }
  .img-wrapper {
    position: relative;
    width: 100%;
    aspect-ratio: 1;
    background: #000;
    border-radius: 4px;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: crosshair;
  }
  .img-wrapper img, .img-wrapper canvas {
    max-width: 100%;
    max-height: 100%;
    image-rendering: pixelated;
    image-rendering: crisp-edges;
  }
  .zoom-lens {
    position: absolute;
    border: 1px solid var(--accent);
    background: rgba(56, 189, 248, 0.2);
    width: 40px;
    height: 40px;
    pointer-events: none;
    display: none;
  }
  .metrics-card {
    background: var(--card-bg);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 20px;
    margin-bottom: 24px;
  }
  table.metrics-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 12px;
  }
  table.metrics-table th, table.metrics-table td {
    padding: 8px 12px;
    text-align: left;
    border-bottom: 1px solid var(--border);
    font-size: 0.88rem;
  }
  table.metrics-table th { color: var(--muted); }
  .hist-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
    margin-top: 12px;
  }
  .hist-label { font-size: 0.75rem; color: var(--muted); margin-bottom: 4px; }
  .info-bar {
    font-size: 0.85rem;
    color: var(--muted);
    background: #111;
    padding: 8px 12px;
    border-radius: 4px;
    margin-top: 8px;
  }
</style>
</head>
<body>

<header>
  <div>
    <h1>DitherLab Visual Evaluation: ${title}</h1>
    <div style="font-size: 0.85rem; color: var(--muted); margin-top: 4px;">ID: ${experimentId}</div>
  </div>
  <span class="badge">Inspection Mode</span>
</header>

<div class="grid-4">
  <!-- 1. Original -->
  <div class="panel">
    <div class="panel-title">
      <span>1. Original (Referencia)</span>
      <span>100% Escala</span>
    </div>
    <div class="img-wrapper" id="wrap-orig">
      <img id="img-orig" src="${origDataUri}" alt="Original" />
      <div id="lens-orig" class="zoom-lens"></div>
    </div>
    <div class="info-bar">Referencia sintética continua</div>
  </div>

  <!-- 2. Result -->
  <div class="panel">
    <div class="panel-title">
      <span>2. Resultado Motor Dither</span>
      <span>Cuantizado</span>
    </div>
    <div class="img-wrapper" id="wrap-res">
      <img id="img-res" src="${resDataUri}" alt="Resultado" />
      <div id="lens-res" class="zoom-lens"></div>
    </div>
    <div class="info-bar">Salida procesada por el motor</div>
  </div>

  <!-- 3. Amplified Diff -->
  <div class="panel">
    <div class="panel-title">
      <span>3. Diferencia Amplificada (5×)</span>
      <span>|A - B| × 5</span>
    </div>
    <div class="img-wrapper" id="wrap-diff">
      <img id="img-diff" src="${diffDataUri}" alt="Diferencia amplificada" />
      <div id="lens-diff" class="zoom-lens"></div>
    </div>
    <div class="info-bar">Resalta error espacial y dispersión tonal</div>
  </div>

  <!-- 4. Interactive Zoom (400%) -->
  <div class="panel">
    <div class="panel-title">
      <span>4. Inspección de Píxel (400% Zoom)</span>
      <span id="zoom-coords">X: 128, Y: 128</span>
    </div>
    <div class="img-wrapper" style="cursor: default;">
      <canvas id="zoom-canvas" width="256" height="256"></canvas>
    </div>
    <div class="info-bar" id="zoom-pixel-info">Pasa el cursor sobre cualquier panel superior</div>
  </div>
</div>

<div class="metrics-card">
  <h2>Métricas Cuantitativas de Fidelidad</h2>
  <table class="metrics-table">
    <thead>
      <tr>
        <th>Métrica</th>
        <th>Canal R</th>
        <th>Canal G</th>
        <th>Canal B</th>
        <th>Global (RGB)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>MAE (Mean Absolute Error)</strong></td>
        <td>${report.mae.r.toFixed(2)}</td>
        <td>${report.mae.g.toFixed(2)}</td>
        <td>${report.mae.b.toFixed(2)}</td>
        <td><strong>${report.mae.overall.toFixed(2)}</strong></td>
      </tr>
      <tr>
        <td><strong>RMSE (Root Mean Square Error)</strong></td>
        <td>${report.rmse.r.toFixed(2)}</td>
        <td>${report.rmse.g.toFixed(2)}</td>
        <td>${report.rmse.b.toFixed(2)}</td>
        <td><strong>${report.rmse.overall.toFixed(2)}</strong></td>
      </tr>
      <tr>
        <td><strong>StdDev Error</strong></td>
        <td>${report.channelStats.r.stddev.toFixed(2)}</td>
        <td>${report.channelStats.g.stddev.toFixed(2)}</td>
        <td>${report.channelStats.b.stddev.toFixed(2)}</td>
        <td>-</td>
      </tr>
      <tr>
        <td><strong>Píxeles Idénticos</strong></td>
        <td colspan="4">${report.identicalPixels} / ${report.totalPixels} (${(
    report.identicalRatio * 100
  ).toFixed(2)}%)</td>
      </tr>
    </tbody>
  </table>

  <h3 style="margin-top: 20px; font-size: 1rem; color: #fff;">Distribución de Histograma por Canal</h3>
  <div class="hist-grid">
    <div>
      <div class="hist-label">Canal Rojo (Original)</div>
      ${renderHistogramSVG(report.histogramA.r, '#ef4444')}
      <div class="hist-label" style="margin-top:6px;">Canal Rojo (Resultado)</div>
      ${renderHistogramSVG(report.histogramB.r, '#ef4444')}
    </div>
    <div>
      <div class="hist-label">Canal Verde (Original)</div>
      ${renderHistogramSVG(report.histogramA.g, '#22c55e')}
      <div class="hist-label" style="margin-top:6px;">Canal Verde (Resultado)</div>
      ${renderHistogramSVG(report.histogramB.g, '#22c55e')}
    </div>
    <div>
      <div class="hist-label">Canal Azul (Original)</div>
      ${renderHistogramSVG(report.histogramA.b, '#3b82f6')}
      <div class="hist-label" style="margin-top:6px;">Canal Azul (Resultado)</div>
      ${renderHistogramSVG(report.histogramB.b, '#3b82f6')}
    </div>
  </div>
</div>

<script>
  const imgOrig = document.getElementById('img-orig');
  const imgRes = document.getElementById('img-res');
  const imgDiff = document.getElementById('img-diff');
  const zoomCanvas = document.getElementById('zoom-canvas');
  const ctx = zoomCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const coordsLabel = document.getElementById('zoom-coords');
  const pixelInfo = document.getElementById('zoom-pixel-info');

  const wrappers = [
    { el: document.getElementById('wrap-orig'), img: imgOrig, lens: document.getElementById('lens-orig') },
    { el: document.getElementById('wrap-res'), img: imgRes, lens: document.getElementById('lens-res') },
    { el: document.getElementById('wrap-diff'), img: imgDiff, lens: document.getElementById('lens-diff') },
  ];

  function updateZoom(img, normX, normY) {
    const px = Math.floor(normX * 256);
    const py = Math.floor(normY * 256);
    coordsLabel.innerText = 'X: ' + px + ', Y: ' + py;

    const cropSize = 32;
    const half = cropSize / 2;
    const sx = Math.max(0, Math.min(256 - cropSize, px - half));
    const sy = Math.max(0, Math.min(256 - cropSize, py - half));

    ctx.clearRect(0, 0, 256, 256);
    ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, 256, 256);

    // Draw grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1;
    const step = 256 / cropSize;
    for (let i = 0; i <= 256; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0); ctx.lineTo(i, 256);
      ctx.moveTo(0, i); ctx.lineTo(256, i);
      ctx.stroke();
    }

    // Highlight center pixel
    const centerStart = (half - (px - sx)) * step;
    const centerStartY = (half - (py - sy)) * step;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(centerStart, centerStartY, step, step);

    pixelInfo.innerText = 'Zoom 8× centrado en (' + px + ', ' + py + ')';
  }

  wrappers.forEach(item => {
    item.el.addEventListener('mousemove', (e) => {
      const rect = item.img.getBoundingClientRect();
      const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const normY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

      wrappers.forEach(w => {
        w.lens.style.display = 'block';
        w.lens.style.left = (normX * rect.width - 20) + 'px';
        w.lens.style.top = (normY * rect.height - 20) + 'px';
      });

      updateZoom(item.img, normX, normY);
    });

    item.el.addEventListener('mouseleave', () => {
      wrappers.forEach(w => { w.lens.style.display = 'none'; });
    });
  });

  // Initial draw
  imgRes.onload = () => updateZoom(imgRes, 0.5, 0.5);
</script>
</body>
</html>`;

  fs.mkdirSync(path.dirname(config.outputPath), { recursive: true });
  fs.writeFileSync(config.outputPath, html, 'utf-8');
  return config.outputPath;
}

/** Generate a complete dashboard comparing multiple experiments */
export function generateDashboard(
  experiments: Array<{
    id: string;
    name: string;
    originalPath: string;
    resultPath: string;
    report: ComparisonReport;
  }>,
  outputPath: string
): string {
  const cards = experiments
    .map((exp) => {
      const origUri = fileToBase64DataUri(exp.originalPath);
      const resUri = fileToBase64DataUri(exp.resultPath);
      return `
      <div class="card">
        <h3>${exp.name}</h3>
        <div class="meta">${exp.id}</div>
        <div class="thumb-pair">
          <div>
            <div class="thumb-label">Original</div>
            <img src="${origUri}" />
          </div>
          <div>
            <div class="thumb-label">Resultado</div>
            <img src="${resUri}" />
          </div>
        </div>
        <div class="stats">
          <span>MAE: <strong>${exp.report.mae.overall.toFixed(2)}</strong></span>
          <span>RMSE: <strong>${exp.report.rmse.overall.toFixed(2)}</strong></span>
          <span>Idénticos: <strong>${(exp.report.identicalRatio * 100).toFixed(1)}%</strong></span>
        </div>
      </div>
    `;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>DitherLab — Dashboard de Evaluación Visual</title>
<style>
  body { background: #09090b; color: #f4f4f5; font-family: system-ui, sans-serif; padding: 24px; }
  h1 { margin-bottom: 8px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; margin-top: 24px; }
  .card { background: #18181b; border: 1px solid #27272a; border-radius: 8px; padding: 16px; }
  .card h3 { font-size: 1rem; margin-bottom: 4px; }
  .meta { font-size: 0.75rem; color: #a1a1aa; margin-bottom: 12px; }
  .thumb-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px; }
  .thumb-pair img { width: 100%; aspect-ratio: 1; image-rendering: pixelated; border-radius: 4px; background: #000; }
  .thumb-label { font-size: 0.7rem; color: #71717a; margin-bottom: 2px; }
  .stats { display: flex; justify-content: space-between; font-size: 0.8rem; border-top: 1px solid #27272a; padding-top: 8px; }
</style>
</head>
<body>
  <h1>DitherLab — Resumen de Experimentos Visuales</h1>
  <p style="color: #a1a1aa;">Evaluación comparativa de algoritmos de dithering sobre corpus sintético determinista.</p>
  <div class="grid">
    ${cards}
  </div>
</body>
</html>`;

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, html, 'utf-8');
  return outputPath;
}

// CLI entry point
const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  (process.argv[1].endsWith('internal-view.ts') || process.argv[1].endsWith('internal-view.js'));

if (isMain) {
  const logPath = path.resolve('experiments/experiment-log.json');
  const log = loadExperimentLog(logPath);

  if (log.experiments.length === 0) {
    console.log('No experiments found in log. Run experiment runner first.');
    process.exit(0);
  }

  const expsToDashboard: Array<{
    id: string;
    name: string;
    originalPath: string;
    resultPath: string;
    report: ComparisonReport;
  }> = [];

  for (const exp of log.experiments) {
    if (exp.inputs[0] && exp.outputs[0]) {
      const origPath = path.resolve(exp.inputs[0].path);
      const resPath = path.resolve(exp.outputs[0].path);

      if (fs.existsSync(origPath) && fs.existsSync(resPath)) {
        const imgA = loadPNG(origPath);
        const imgB = loadPNG(resPath);
        const report = compareImages(imgA, imgB);

        // Generate individual view
        const singleOut = path.resolve(`experiments/view-${exp.id}.html`);
        generateComparisonView({
          title: exp.name,
          originalPath: origPath,
          resultPath: resPath,
          report,
          experimentId: exp.id,
          outputPath: singleOut,
        });

        expsToDashboard.push({
          id: exp.id,
          name: exp.name,
          originalPath: origPath,
          resultPath: resPath,
          report,
        });
      }
    }
  }

  const dashPath = path.resolve('experiments/dashboard.html');
  generateDashboard(expsToDashboard, dashPath);
  console.log(`Generated dashboard: ${dashPath}`);
  console.log(`Generated ${expsToDashboard.length} individual visual views in experiments/`);
}
