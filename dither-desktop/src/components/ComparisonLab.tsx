/**
 * DitherStudio — Visual Comparison Lab
 * Standalone panel for comparing Original / DitherTone Pro reference / DitherStudio output.
 */

import React, { useState, useCallback } from 'react';
import { X, Upload } from 'lucide-react';
import { useModalAccessibility } from '../hooks/useModalAccessibility';
import {
  computeMetrics,
  diffImageData,
  type ComparisonMetrics,
} from '../engine/comparison-metrics';

// ---------------------------------------------------------------------------
// Helper: load an image file into an ImageData via an offscreen canvas
// ---------------------------------------------------------------------------
function loadFileAsImageData(file: File): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        return reject(new Error('No se pudo obtener el contexto 2D del canvas.'));
      }
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(data);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`No se pudo cargar la imagen: ${file.name}`));
    };
    img.src = url;
  });
}

// ---------------------------------------------------------------------------
// Helper: render ImageData to an <img> src
// ---------------------------------------------------------------------------
function imageDataToDataURL(imgData: ImageData): string {
  const canvas = document.createElement('canvas');
  canvas.width = imgData.width;
  canvas.height = imgData.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL();
}

// ---------------------------------------------------------------------------
// Drop zone sub-component
// ---------------------------------------------------------------------------
interface DropZoneProps {
  label: string;
  imageData: ImageData | null;
  onLoad: (img: ImageData) => void;
  badge?: string;
}

const DropZone: React.FC<DropZoneProps> = ({ label, imageData, onLoad, badge }) => {
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');

  const handleFile = useCallback(
    async (file: File) => {
      setError('');
      try {
        const data = await loadFileAsImageData(file);
        onLoad(data);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Error al cargar imagen');
      }
    },
    [onLoad]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) void handleFile(file);
    },
    [handleFile]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) void handleFile(file);
      e.target.value = '';
    },
    [handleFile]
  );

  const preview = imageData ? imageDataToDataURL(imageData) : null;

  return (
    <div
      className={`cl-dropzone${dragOver ? ' cl-dropzone--over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      <label className="cl-dropzone-label">
        {badge && <span className="cl-badge">{badge}</span>}
        <span className="cl-dz-title">{label}</span>
        {preview ? (
          <img
            src={preview}
            className="cl-dz-preview"
            style={{ height: 120, objectFit: 'contain', width: '100%' }}
            alt={label}
          />
        ) : (
          <div className="cl-dz-placeholder">
            <Upload size={24} />
            <span>Arrastra o haz clic</span>
            <span style={{ fontSize: '0.7rem', opacity: 0.6 }}>
              {imageData ? `${imageData.width}×${imageData.height}px` : 'PNG, JPEG, WEBP…'}
            </span>
          </div>
        )}
        <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleChange} />
      </label>
      {imageData && (
        <span className="cl-dz-dim">
          {imageData.width}×{imageData.height}px
        </span>
      )}
      {error && <span className="cl-error">{error}</span>}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Mini bar chart for histograms
// ---------------------------------------------------------------------------
interface HistogramChartProps {
  data: number[];
  color: string;
  label: string;
}

const HistogramChart: React.FC<HistogramChartProps> = ({ data, color, label }) => {
  const max = Math.max(...data, 1);
  return (
    <div>
      <div style={{ fontSize: '0.7rem', opacity: 0.7, marginBottom: 2 }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 1, height: 40 }}>
        {data.map((v, i) => (
          <div
            key={i}
            title={`Cubo ${i}: ${v}`}
            style={{
              flex: 1,
              height: `${(v / max) * 100}%`,
              background: color,
              minHeight: v > 0 ? 2 : 0,
              borderRadius: 1,
            }}
          />
        ))}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Main ComparisonLab component
// ---------------------------------------------------------------------------
export interface ComparisonLabProps {
  isOpen?: boolean;
  currentDitheredImage: ImageData | null;
  originalImage?: ImageData | null;
  onClose: () => void;
}

export const ComparisonLab: React.FC<ComparisonLabProps> = ({
  isOpen = true,
  currentDitheredImage,
  originalImage,
  onClose,
}) => {
  const dialogRef = useModalAccessibility<HTMLDivElement>(isOpen, onClose);
  const [originalImg, setOriginalImg] = useState<ImageData | null>(originalImage ?? null);
  const [referenceImg, setReferenceImg] = useState<ImageData | null>(null);
  // Studio image: can be set from prop or uploaded manually
  const [studioImg, setStudioImg] = useState<ImageData | null>(currentDitheredImage);

  React.useEffect(() => {
    if (originalImage && !originalImg) {
      setOriginalImg(originalImage);
    }
  }, [originalImage, originalImg]);

  // Recompute when dithered image changes from parent
  React.useEffect(() => {
    if (currentDitheredImage && !studioImg) {
      setStudioImg(currentDitheredImage);
    }
  }, [currentDitheredImage, studioImg]);

  // Use auto-import from current dithered output
  const handleUseCurrentDithered = useCallback(() => {
    if (currentDitheredImage) {
      setStudioImg(currentDitheredImage);
    }
  }, [currentDitheredImage]);

  if (!isOpen) return null;

  // Compute metrics when we have ref + studio of the same size
  const canCompare =
    referenceImg !== null &&
    studioImg !== null &&
    referenceImg.width === studioImg.width &&
    referenceImg.height === studioImg.height;

  const metrics: ComparisonMetrics | null = canCompare
    ? computeMetrics(referenceImg!, studioImg!)
    : null;

  const diffData: ImageData | null = canCompare
    ? diffImageData(referenceImg!, studioImg!, 5)
    : null;

  // Memoized data URLs
  const originalSrc = originalImg ? imageDataToDataURL(originalImg) : null;
  const referenceSrc = referenceImg ? imageDataToDataURL(referenceImg) : null;
  const studioSrc = studioImg ? imageDataToDataURL(studioImg) : null;
  const diffSrc = diffData ? imageDataToDataURL(diffData) : null;

  const sizeMismatch =
    referenceImg && studioImg &&
    (referenceImg.width !== studioImg.width || referenceImg.height !== studioImg.height);

  return (
    <div ref={dialogRef} className="cl-overlay" role="dialog" aria-modal="true" aria-label="Laboratorio de Comparación Visual" tabIndex={-1}>
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="cl-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '1.1rem', fontWeight: 700 }}>🔬 Laboratorio de Comparación</span>
          <span style={{ fontSize: '0.72rem', opacity: 0.6 }}>
            Análisis visual y métricas de calidad
          </span>
        </div>
        <button className="ds-btn ds-btn-icon" onClick={onClose} title="Cerrar Lab">
          <X size={16} />
        </button>
      </div>

      <div className="cl-body">
        {/* ── Import Section ──────────────────────────────────────────── */}
        <section className="cl-section">
          <h4 className="cl-section-title">Importar Imágenes</h4>
          <div className="cl-dropzone-row">
            <DropZone
              label="Imagen Original"
              badge="1"
              imageData={originalImg}
              onLoad={setOriginalImg}
            />
            <DropZone
              label="Referencia DitherTone Pro"
              badge="2"
              imageData={referenceImg}
              onLoad={setReferenceImg}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <DropZone
                label="Imagen DitherStudio"
                badge="3"
                imageData={studioImg}
                onLoad={setStudioImg}
              />
              {currentDitheredImage && (
                <button
                  className="ds-btn ds-btn-secondary"
                  style={{ fontSize: '0.75rem' }}
                  onClick={handleUseCurrentDithered}
                  title="Auto-importar el resultado actual del motor"
                >
                  ↙ Usar resultado actual
                </button>
              )}
            </div>
          </div>

          {sizeMismatch && (
            <p className="cl-warning">
              ⚠️ La referencia ({referenceImg!.width}×{referenceImg!.height}) y DitherStudio (
              {studioImg!.width}×{studioImg!.height}) tienen tamaños distintos — no se puede
              comparar.
            </p>
          )}
        </section>

        {/* ── Visual Comparison ───────────────────────────────────────── */}
        <section className="cl-section">
          <h4 className="cl-section-title">Comparación Visual</h4>
          <div className="cl-visual-row">
            {[
              { src: originalSrc, label: 'Original', dim: originalImg },
              { src: referenceSrc, label: 'Referencia', dim: referenceImg },
              { src: studioSrc, label: 'DitherStudio', dim: studioImg },
              { src: diffSrc, label: 'Diferencia (×5)', dim: diffData },
            ].map(({ src, label, dim }) => (
              <div key={label} className="cl-img-panel">
                <div className="cl-img-label">{label}</div>
                {src ? (
                  <img
                    src={src}
                    alt={label}
                    style={{ height: 200, width: '100%', objectFit: 'contain' }}
                  />
                ) : (
                  <div className="cl-img-empty" style={{ height: 200 }}>
                    Sin imagen
                  </div>
                )}
                {dim && (
                  <div className="cl-img-dim">
                    {dim.width}×{dim.height}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* ── Metrics ─────────────────────────────────────────────────── */}
        {metrics && (
          <section className="cl-section">
            <h4 className="cl-section-title">Métricas de Calidad</h4>
            <table className="cl-metrics-table">
              <thead>
                <tr>
                  <th>Métrica</th>
                  <th>Referencia</th>
                  <th>DitherStudio</th>
                  <th>Δ</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>MAE (luminancia)</td>
                  <td colSpan={2}>{metrics.mae.toFixed(3)}</td>
                  <td>—</td>
                </tr>
                <tr>
                  <td>RMSE (luminancia)</td>
                  <td colSpan={2}>{metrics.rmse.toFixed(3)}</td>
                  <td>—</td>
                </tr>
                <tr>
                  <td>SSIM (aprox.)</td>
                  <td colSpan={2}>{metrics.ssim.toFixed(4)}</td>
                  <td>—</td>
                </tr>
                <tr>
                  <td>Densidad de punto</td>
                  <td>{metrics.dotDensityRef.toFixed(2)}%</td>
                  <td>{metrics.dotDensityStudio.toFixed(2)}%</td>
                  <td>{(metrics.dotDensityStudio - metrics.dotDensityRef).toFixed(2)}%</td>
                </tr>
                <tr>
                  <td>Contraste (σ lum.)</td>
                  <td>{metrics.contrastRef.toFixed(2)}</td>
                  <td>{metrics.contrastStudio.toFixed(2)}</td>
                  <td>{(metrics.contrastStudio - metrics.contrastRef).toFixed(2)}</td>
                </tr>
              </tbody>
            </table>

            {/* Histograms */}
            <div className="cl-histograms">
              <HistogramChart
                data={metrics.histogramRef}
                color="var(--ds-accent-cyan, #00f0ff)"
                label="Histograma Tonal — Referencia"
              />
              <HistogramChart
                data={metrics.histogramStudio}
                color="var(--ds-accent-pink, #ff007f)"
                label="Histograma Tonal — DitherStudio"
              />
            </div>
          </section>
        )}

        {!metrics && !sizeMismatch && referenceImg && studioImg && (
          <p className="cl-info">Calculando métricas…</p>
        )}

        {!referenceImg && !studioImg && (
          <p className="cl-info" style={{ textAlign: 'center', padding: '2rem' }}>
            Carga al menos la imagen de Referencia y la de DitherStudio para ver métricas.
          </p>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Re-export diffImageData as named helper per spec
// ---------------------------------------------------------------------------
export { diffImageData as diffToImageData } from '../engine/comparison-metrics';
