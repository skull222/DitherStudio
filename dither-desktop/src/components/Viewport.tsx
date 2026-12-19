import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Grid,
  Columns,
  Square,
  Eye,
  SlidersHorizontal,
} from 'lucide-react';

interface ViewportProps {
  originalImage: ImageData | null;
  ditheredImage: ImageData | null;
  zoom: number;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  pan: { x: number; y: number };
  setPan: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
  viewMode: 'split' | 'side-by-side' | 'dither-only' | 'original-only';
  setViewMode: (mode: 'split' | 'side-by-side' | 'dither-only' | 'original-only') => void;
  splitPos: number;
  setSplitPos: (pos: number) => void;
  crispPixels: boolean;
  setCrispPixels: React.Dispatch<React.SetStateAction<boolean>>;
  onFileDrop: (file: File) => void;
}

export const Viewport: React.FC<ViewportProps> = ({
  originalImage,
  ditheredImage,
  zoom,
  setZoom,
  pan,
  setPan,
  viewMode,
  setViewMode,
  splitPos,
  setSplitPos,
  crispPixels,
  setCrispPixels,
  onFileDrop,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isSplitting, setIsSplitting] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  // Hidden offscreen canvases to hold original and dithered bitmaps
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ditheredCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Update cached canvases whenever images change
  useEffect(() => {
    if (originalImage) {
      if (!originalCanvasRef.current) {
        originalCanvasRef.current = document.createElement('canvas');
      }
      originalCanvasRef.current.width = originalImage.width;
      originalCanvasRef.current.height = originalImage.height;
      const ctx = originalCanvasRef.current.getContext('2d');
      ctx?.putImageData(originalImage, 0, 0);
    }
  }, [originalImage]);

  useEffect(() => {
    if (ditheredImage) {
      if (!ditheredCanvasRef.current) {
        ditheredCanvasRef.current = document.createElement('canvas');
      }
      ditheredCanvasRef.current.width = ditheredImage.width;
      ditheredCanvasRef.current.height = ditheredImage.height;
      const ctx = ditheredCanvasRef.current.getContext('2d');
      ctx?.putImageData(ditheredImage, 0, 0);
    }
  }, [ditheredImage]);

  // Fit to screen calculation
  const handleFitToScreen = useCallback(() => {
    if (!containerRef.current || !originalImage) return;
    const rect = containerRef.current.getBoundingClientRect();
    const padding = 60;
    const availW = Math.max(100, rect.width - padding);
    const availH = Math.max(100, rect.height - padding);

    const scaleW = availW / originalImage.width;
    const scaleH = availH / originalImage.height;
    const fitScale = Math.min(scaleW, scaleH, 1.0);

    setZoom(Math.max(0.1, Math.round(fitScale * 100) / 100));
    setPan({ x: 0, y: 0 });
  }, [originalImage, setZoom, setPan]);

  // Redraw main viewport canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear background
    ctx.clearRect(0, 0, width, height);

    if (!originalImage || !ditheredCanvasRef.current) {
      return;
    }

    // Set crisp or smooth rendering
    ctx.imageSmoothingEnabled = !crispPixels;
    if (!crispPixels) {
      ctx.imageSmoothingQuality = 'high';
    }

    const imgW = originalImage.width;
    const imgH = originalImage.height;
    const drawW = imgW * zoom;
    const drawH = imgH * zoom;

    // Centered coordinates + pan
    const startX = width / 2 - drawW / 2 + pan.x;
    const startY = height / 2 - drawH / 2 + pan.y;

    if (viewMode === 'dither-only') {
      ctx.drawImage(ditheredCanvasRef.current, startX, startY, drawW, drawH);
    } else if (viewMode === 'original-only' && originalCanvasRef.current) {
      ctx.drawImage(originalCanvasRef.current, startX, startY, drawW, drawH);
    } else if (viewMode === 'side-by-side' && originalCanvasRef.current) {
      // Side by side: left original, right dithered
      const halfW = drawW / 2;
      ctx.save();
      // Draw left original
      ctx.drawImage(originalCanvasRef.current, startX - halfW / 2 - 10, startY, drawW * 0.8, drawH * 0.8);
      // Draw right dithered
      ctx.drawImage(ditheredCanvasRef.current, startX + halfW / 2 + 10, startY, drawW * 0.8, drawH * 0.8);
      ctx.restore();
    } else {
      // Split mode with curtain divider
      if (originalCanvasRef.current) {
        // 1. Draw dithered base
        ctx.drawImage(ditheredCanvasRef.current, startX, startY, drawW, drawH);

        // 2. Draw original clipped to splitPos
        const curtainX = startX + drawW * splitPos;
        ctx.save();
        ctx.beginPath();
        ctx.rect(startX, startY, drawW * splitPos, drawH);
        ctx.clip();
        ctx.drawImage(originalCanvasRef.current, startX, startY, drawW, drawH);
        ctx.restore();

        // 3. Draw split separator line
        ctx.save();
<<<<<<< HEAD
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 2;
        ctx.shadowColor = 'rgba(0, 240, 255, 0.6)';
=======
        ctx.strokeStyle = '#007aff';
        ctx.lineWidth = 2;
        ctx.shadowColor = 'rgba(0, 122, 255, 0.35)';
>>>>>>> d1c9028 (Preparar release 0.1.2)
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.moveTo(curtainX, startY);
        ctx.lineTo(curtainX, startY + drawH);
        ctx.stroke();

        // Handle handle knob
        const knobY = startY + drawH / 2;
        ctx.fillStyle = '#0f172a';
<<<<<<< HEAD
        ctx.strokeStyle = '#00f0ff';
=======
        ctx.strokeStyle = '#007aff';
>>>>>>> d1c9028 (Preparar release 0.1.2)
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(curtainX, knobY, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Arrows inside knob
        ctx.fillStyle = '#ffffff';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('◄►', curtainX, knobY);
        ctx.restore();
      }
    }
  }, [originalImage, ditheredImage, zoom, pan, viewMode, splitPos, crispPixels]);

  // Mouse wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 0.85;
    setZoom((prev) => {
      const next = Math.max(0.1, Math.min(16.0, Math.round(prev * factor * 100) / 100));
      return next;
    });
  };

  // Mouse down: start pan or start split dragging
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!originalImage || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const imgW = originalImage.width;
    const drawW = imgW * zoom;
    const startX = rect.width / 2 - drawW / 2 + pan.x;
    const curtainX = startX + drawW * splitPos;

    // If clicked near curtain line in split mode, drag curtain
    if (viewMode === 'split' && Math.abs(mouseX - curtainX) < 20) {
      setIsSplitting(true);
      return;
    }

    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  // Mouse move: update pan or update split position
  const handleMouseMove = (e: React.MouseEvent) => {
    if (isSplitting && containerRef.current && originalImage) {
      const rect = containerRef.current.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const imgW = originalImage.width;
      const drawW = imgW * zoom;
      const startX = rect.width / 2 - drawW / 2 + pan.x;

      const relativeX = (mouseX - startX) / drawW;
      const clamped = Math.max(0.01, Math.min(0.99, relativeX));
      setSplitPos(clamped);
      return;
    }

    if (isDragging) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setIsSplitting(false);
  };

  // Drag & Drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      onFileDrop(files[0]);
    }
  };

  return (
    <div
      className={`ds-viewport-container ${isDragOver ? 'ds-drag-active' : ''}`}
      ref={containerRef}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{
        cursor: isSplitting ? 'col-resize' : isDragging ? 'grabbing' : 'grab',
      }}
    >
      {/* Background canvas */}
      <canvas
        ref={canvasRef}
        className="ds-viewport-canvas"
        style={{
          imageRendering: crispPixels ? 'pixelated' : 'auto',
        }}
      />

      {/* Drag & drop overlay indicator */}
      {isDragOver && (
        <div className="ds-drop-overlay">
          <div className="ds-drop-card">
            <span className="ds-drop-icon">📥</span>
            <h3>Soltar imagen aquí</h3>
            <p>Se procesará localmente sin subirla a ningún servidor</p>
          </div>
        </div>
      )}

      {/* Floating Viewport Toolbar */}
      <div className="ds-viewport-toolbar" onMouseDown={(e) => e.stopPropagation()}>
        {/* View mode buttons */}
        <div className="ds-tool-group">
          <button
            className={`ds-tool-btn ${viewMode === 'split' ? 'active' : ''}`}
            onClick={() => setViewMode('split')}
            title="Comparación dividida interactiva (Antes / Después)"
          >
            <Columns size={15} />
            <span>Dividida</span>
          </button>
          <button
            className={`ds-tool-btn ${viewMode === 'side-by-side' ? 'active' : ''}`}
            onClick={() => setViewMode('side-by-side')}
            title="Lado a lado"
          >
            <SlidersHorizontal size={15} />
            <span>Dual</span>
          </button>
          <button
            className={`ds-tool-btn ${viewMode === 'dither-only' ? 'active' : ''}`}
            onClick={() => setViewMode('dither-only')}
            title="Solo trama procesada"
          >
            <Grid size={15} />
            <span>Tramado</span>
          </button>
          <button
            className={`ds-tool-btn ${viewMode === 'original-only' ? 'active' : ''}`}
            onClick={() => setViewMode('original-only')}
            title="Solo imagen original"
          >
            <Eye size={15} />
            <span>Original</span>
          </button>
        </div>

        <div className="ds-tool-separator" />

        {/* Zoom controls */}
        <div className="ds-tool-group">
          <button
            className="ds-tool-btn"
            onClick={() => setZoom((z) => Math.max(0.1, Math.round((z - 0.25) * 100) / 100))}
            title="Reducir zoom"
          >
            <ZoomOut size={15} />
          </button>

          <span
            className="ds-zoom-label"
            onClick={() => setZoom(1.0)}
            title="Clic para zoom al 100%"
          >
            {Math.round(zoom * 100)}%
          </span>

          <button
            className="ds-tool-btn"
            onClick={() => setZoom((z) => Math.min(16.0, Math.round((z + 0.25) * 100) / 100))}
            title="Aumentar zoom"
          >
            <ZoomIn size={15} />
          </button>

          <button
            className="ds-tool-btn"
            onClick={handleFitToScreen}
            title="Ajustar imagen completa a pantalla"
          >
            <Maximize2 size={15} />
            <span>Ajustar</span>
          </button>

          <button
            className="ds-tool-btn"
            onClick={() => {
              setZoom(1.0);
              setPan({ x: 0, y: 0 });
            }}
            title="Ver a escala real 100%"
          >
            <Square size={14} />
            <span>1:1</span>
          </button>
        </div>

        <div className="ds-tool-separator" />

        {/* Crisp pixels toggle */}
        <button
          className={`ds-tool-btn ${crispPixels ? 'active' : ''}`}
          onClick={() => setCrispPixels((p) => !p)}
          title="Alternar suavizado vs píxeles nítidos retro (Pixel-Crisp)"
        >
          <span>Píxeles Nítidos</span>
        </button>
      </div>

      {/* Split mode visual indicator badges */}
      {viewMode === 'split' && originalImage && (
        <div className="ds-split-indicators" pointer-events="none">
          <div className="ds-indicator-badge ds-badge-left">
            <span>ORIGINAL</span>
          </div>
          <div className="ds-indicator-badge ds-badge-right">
            <span>DITHERED</span>
          </div>
        </div>
      )}
    </div>
  );
};
