import React, { useState, useEffect } from 'react';
import {
  Download,
  X,
  FileImage,
  Lock,
  Unlock,
  Check,
} from 'lucide-react';
import type { ExportSettings } from '../types';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  originalWidth: number;
  originalHeight: number;
  imageFileName: string;
  algorithm: string;
  onExport: (settings: ExportSettings) => Promise<void>;
  onBatchExport: (files: File[], settings: ExportSettings) => Promise<void>;
  onCancelBatch: () => void;
  isProcessing: boolean;
  batchProgress: { completed: number; total: number } | null;
  batchErrorLog: { fileName: string; message: string }[];
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  originalWidth,
  originalHeight,
  imageFileName,
  algorithm,
  onExport,
  onBatchExport,
  onCancelBatch,
  isProcessing,
  batchProgress,
  batchErrorLog,
}) => {
  const [format, setFormat] = useState<'png' | 'jpeg' | 'webp' | 'tiff'>('png');
  const [exportLayers, setExportLayers] = useState<boolean>(false);
  const [quality, setQuality] = useState<number>(0.92);
  const [scaleMode, setScaleMode] = useState<'preset' | 'custom'>('preset');
  const [scale, setScale] = useState<number>(1.0);
  const [customWidth, setCustomWidth] = useState<number>(originalWidth || 800);
  const [customHeight, setCustomHeight] = useState<number>(originalHeight || 600);
  const [keepAspect, setKeepAspect] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [completed, setCompleted] = useState<boolean>(false);
  const [batchFiles, setBatchFiles] = useState<File[]>([]);

  useEffect(() => {
    if (originalWidth && originalHeight) {
      setCustomWidth(originalWidth);
      setCustomHeight(originalHeight);
    }
  }, [originalWidth, originalHeight]);

  if (!isOpen) return null;

  const handleWidthChange = (val: number) => {
    const w = Math.max(1, Math.min(16384, val));
    setCustomWidth(w);
    if (keepAspect && originalWidth > 0) {
      const ratio = originalHeight / originalWidth;
      setCustomHeight(Math.max(1, Math.round(w * ratio)));
    }
  };

  const handleHeightChange = (val: number) => {
    const h = Math.max(1, Math.min(16384, val));
    setCustomHeight(h);
    if (keepAspect && originalHeight > 0) {
      const ratio = originalWidth / originalHeight;
      setCustomWidth(Math.max(1, Math.round(h * ratio)));
    }
  };

  const effectiveWidth =
    scaleMode === 'custom'
      ? customWidth
      : Math.round(originalWidth * scale);

  const effectiveHeight =
    scaleMode === 'custom'
      ? customHeight
      : Math.round(originalHeight * scale);

  const handleExecuteExport = async () => {
    setIsExporting(true);
    setCompleted(false);

    try {
      const settings = {
        format,
        quality,
        scale,
        customWidth: effectiveWidth,
        customHeight: effectiveHeight,
        keepAspectRatio: keepAspect,
        useCustomDimensions: scaleMode === 'custom' || scale !== 1.0,
        exportLayers,
      };
      if (batchFiles.length > 0) await onBatchExport(batchFiles, settings);
      else await onExport(settings);
      setCompleted(true);
      setTimeout(() => {
        onClose();
        setCompleted(false);
      }, 1200);
    } catch {
      // Error handled by parent
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="ds-modal-backdrop" onClick={onClose}>
      <div className="ds-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ds-modal-header">
          <div className="ds-modal-title">
            <Download size={18} className="ds-accent-icon" />
            <h2>Exportar Imagen Procesada</h2>
          </div>
          <button className="ds-btn-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="ds-modal-body">
          {/* Format selection */}
          <div className="ds-form-group">
            <label className="ds-form-label">Formato de Salida</label>
            <div className="ds-format-toggle">
              <button
                type="button"
                className={`ds-format-btn ${format === 'png' ? 'active' : ''}`}
                onClick={() => setFormat('png')}
              >
                <FileImage size={18} />
                <div>
                  <strong>PNG</strong>
                  <span>Sin pérdida • Ideal para píxeles nítidos y transparencia</span>
                </div>
              </button>
              <button
                type="button"
                className={`ds-format-btn ${format === 'jpeg' ? 'active' : ''}`}
                onClick={() => setFormat('jpeg')}
              >
                <FileImage size={18} />
                <div>
                  <strong>JPEG</strong>
                  <span>Comprimido • Ideal para fotos con calidad configurable</span>
                </div>
              </button>
              <button
                type="button"
                className={`ds-format-btn ${format === 'webp' ? 'active' : ''}`}
                onClick={() => setFormat('webp')}
              >
                <FileImage size={18} />
                <div>
                  <strong>WebP</strong>
                  <span>Compresión moderna con calidad configurable</span>
                </div>
              </button>
              <button
                type="button"
                className={`ds-format-btn ${format === 'tiff' ? 'active' : ''}`}
                onClick={() => setFormat('tiff')}
              >
                <FileImage size={18} />
                <div>
                  <strong>TIFF</strong>
                  <span>Alta fidelidad • 8-bit RGBA sin compresión</span>
                </div>
              </button>
            </div>
          </div>

          {/* Lossy format quality slider */}
          {(format === 'jpeg' || format === 'webp') && (
            <div className="ds-form-group">
              <div className="ds-label-with-val">
                <label className="ds-form-label">Calidad {format.toUpperCase()}</label>
                <span className="ds-badge-val">{Math.round(quality * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.01"
                value={quality}
                onChange={(e) => setQuality(parseFloat(e.target.value))}
                className="ds-range"
              />
            </div>
          )}

          {/* Dimension Controls */}
          <div className="ds-form-group">
            <label className="ds-form-label">Dimensiones de Exportación</label>
            <div className="ds-tab-pills">
              <button
                className={`ds-tab-pill ${scaleMode === 'preset' ? 'active' : ''}`}
                onClick={() => setScaleMode('preset')}
              >
                Multiplicador / Escala
              </button>
              <button
                className={`ds-tab-pill ${scaleMode === 'custom' ? 'active' : ''}`}
                onClick={() => setScaleMode('custom')}
              >
                Dimensiones Exactas (px)
              </button>
            </div>

            {scaleMode === 'preset' ? (
              <div className="ds-scale-pills" style={{ marginTop: '0.75rem' }}>
                {[0.5, 1.0, 2.0, 4.0, 8.0].map((s) => (
                  <button
                    key={s}
                    className={`ds-pill-btn ${scale === s ? 'active' : ''}`}
                    onClick={() => setScale(s)}
                  >
                    {s < 1 ? `${s}x (Reducido)` : `${s}x Pixel-Art`}
                  </button>
                ))}
              </div>
            ) : (
              <div className="ds-custom-dim-row" style={{ marginTop: '0.75rem' }}>
                <div className="ds-input-dim">
                  <span className="ds-dim-prefix">Ancho</span>
                  <input
                    type="number"
                    min="1"
                    max="16384"
                    value={customWidth}
                    onChange={(e) => handleWidthChange(parseInt(e.target.value, 10) || 1)}
                    className="ds-input-number"
                  />
                  <span className="ds-dim-suffix">px</span>
                </div>

                <button
                  type="button"
                  className={`ds-btn-lock ${keepAspect ? 'active' : ''}`}
                  onClick={() => setKeepAspect(!keepAspect)}
                  title={keepAspect ? 'Proporción bloqueada' : 'Proporción libre'}
                >
                  {keepAspect ? <Lock size={15} /> : <Unlock size={15} />}
                </button>

                <div className="ds-input-dim">
                  <span className="ds-dim-prefix">Alto</span>
                  <input
                    type="number"
                    min="1"
                    max="16384"
                    value={customHeight}
                    onChange={(e) => handleHeightChange(parseInt(e.target.value, 10) || 1)}
                    className="ds-input-number"
                  />
                  <span className="ds-dim-suffix">px</span>
                </div>
              </div>
            )}
          </div>

                    {/* Export Layers option */}
          <div className="ds-form-group">
            <label className="ds-form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={exportLayers}
                onChange={(e) => setExportLayers(e.target.checked)}
                style={{ accentColor: 'var(--ds-accent, #6366f1)' }}
              />
              <span>Exportar capas separadas (Separación de color / Serigrafía)</span>
            </label>
            <p className="ds-help-text" style={{ fontSize: '0.8rem', color: 'var(--ds-text-muted, #888)', marginTop: '0.25rem' }}>
              Divide el resultado por cada color presente y exporta archivos independientes por capa.
            </p>
          </div>

          {/* Export Summary Box */}
          <div className="ds-export-summary">
            <div className="ds-summary-row">
              <span className="ds-summary-title">Resolución Final:</span>
              <span className="ds-summary-val">{effectiveWidth} × {effectiveHeight} px</span>
            </div>
            <div className="ds-summary-row">
              <span className="ds-summary-title">Algoritmo:</span>
              <span className="ds-summary-val">{algorithm}</span>
            </div>
            <div className="ds-summary-row">
              <span className="ds-summary-title">Archivo destino:</span>
              <span className="ds-summary-val">
                {imageFileName}_dither_{algorithm}_{effectiveWidth}x{effectiveHeight}.{format}
              </span>
            </div>
          </div>
          <div className="ds-form-group">
            <label className="ds-form-label">Procesamiento batch</label>
            <label className="ds-btn ds-btn-secondary ds-file-button">
              {batchFiles.length ? `${batchFiles.length} imágenes seleccionadas` : 'Seleccionar varias imágenes'}
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(event) => setBatchFiles(Array.from(event.target.files ?? []))}
              />
            </label>
            {batchFiles.length > 0 && (
              <button type="button" className="ds-btn ds-btn-secondary" onClick={() => setBatchFiles([])}>
                Usar solo la imagen actual
              </button>
            )}
            {batchProgress && (
              <div className="ds-export-summary">
                Procesadas {batchProgress.completed} de {batchProgress.total} imágenes
                <button type="button" className="ds-btn ds-btn-danger" onClick={onCancelBatch}>
                  Cancelar lote
                </button>
              </div>
            )}
            {batchErrorLog.length > 0 && (
              <p className="ds-error-text">{batchErrorLog.length} error(es) registrados en errors.json.</p>
            )}
          </div>
        </div>

        <div className="ds-modal-footer">
          <button
            type="button"
            className="ds-btn ds-btn-secondary"
            onClick={onClose}
            disabled={isExporting}
          >
            Cancelar
          </button>

          <button
            type="button"
            className={`ds-btn ds-btn-primary ${completed ? 'ds-btn-success' : ''}`}
            onClick={handleExecuteExport}
            disabled={isExporting || isProcessing}
          >
            {isExporting ? (
              <>
                <span className="ds-spinner" />
                <span>Procesando a resolución completa...</span>
              </>
            ) : completed ? (
              <>
                <Check size={16} />
                <span>¡Descarga Iniciada!</span>
              </>
            ) : (
              <>
                <Download size={16} />
                <span>{batchFiles.length ? `Procesar ${batchFiles.length} imágenes` : 'Generar y Descargar'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
