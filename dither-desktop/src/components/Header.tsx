import React, { useRef, useState } from 'react';
import {
  FolderOpen,
  Download,
  RotateCcw,
  RotateCw,
  History,
  Sparkles,
  Zap,
  Image as ImageIcon,
  Cpu,
  FlaskConical,
  Layers,
  Crosshair,
  Moon,
  RefreshCw,
  Sun,
  Save,
  FolderInput,
} from 'lucide-react';
import { check } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { SAMPLE_IMAGES } from '../engine/sample-images';
import { isTauriEnvironment } from '../engine/engine-bridge';
import type { EngineStats } from '../types';
import pkg from '../../package.json';

interface HeaderProps {
  imageName: string;
  originalWidth?: number;
  originalHeight?: number;
  onOpenFile: (file: File) => void;
  onOpenProject: (file: File) => void;
  onSaveProject: () => void;
  onSelectSample: (sampleId: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onTogglePresets: () => void;
  onToggleHistory: () => void;
  onToggleLab?: () => void;
  onToggleDitherEffect: () => void;
  onToggleCMYK: () => void;
  onOpenExport: () => void;
  stats: EngineStats | null;
  isProcessing: boolean;
  isNightMode: boolean;
  onToggleNightMode: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  imageName,
  originalWidth,
  originalHeight,
  onOpenFile,
  onOpenProject,
  onSaveProject,
  onSelectSample,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onTogglePresets,
  onToggleHistory,
  onToggleLab,
  onToggleDitherEffect,
  onToggleCMYK,
  onOpenExport,
  stats,
  isProcessing,
  isNightMode,
  onToggleNightMode,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);
  const [isCheckingUpdates, setIsCheckingUpdates] = useState(false);
  const [updateMessage, setUpdateMessage] = useState('');

  const handleCheckUpdates = async () => {
    setIsCheckingUpdates(true);
    setUpdateMessage('');
    try {
      const update = await check();
      if (!update) {
        setUpdateMessage('Ya tienes la última versión.');
        return;
      }

      const notes = update.body?.trim() ? `\n\n${update.body}` : '';
      if (!window.confirm(`Está disponible la versión ${update.version}.${notes}\n\n¿Instalar ahora?`)) {
        setUpdateMessage(`La versión ${update.version} está disponible.`);
        return;
      }

      setUpdateMessage(`Instalando la versión ${update.version}...`);
      await update.downloadAndInstall();
      await relaunch();
    } catch (error) {
      setUpdateMessage(
        `No se pudieron buscar o instalar actualizaciones: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    } finally {
      setIsCheckingUpdates(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onOpenFile(file);
    }
    // Reset so same file can be reloaded if needed
    e.target.value = '';
  };

  const handleProjectChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onOpenProject(file);
    }
    e.target.value = '';
  };

  return (
    <header className="ds-header">
      {/* Brand logo & identity */}
      <div className="ds-brand">
        <div className="ds-logo-mark">
          <span className="ds-pixel-dot" />
          <span className="ds-pixel-dot" />
          <span className="ds-pixel-dot" />
        </div>
        <div className="ds-brand-text">
          <span className="ds-title">
            DITHER<span className="ds-accent">STUDIO</span>
            <span className="ds-version-badge" title={`Versión ${pkg.version}`}>
              v{pkg.version}
            </span>
          </span>
          <span className="ds-tagline">Tauri 2 • Precision Halftone Engine</span>
        </div>
      </div>

      {/* Center controls: Image info, Open, Samples */}
      <div className="ds-header-center">
        {/* Open Image Button */}
        <input
          type="file"
          ref={fileInputRef}
          style={{ display: 'none' }}
          accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml"
          onChange={handleFileChange}
        />
        <button
          className="ds-btn ds-btn-secondary"
          onClick={() => fileInputRef.current?.click()}
          title="Abrir imagen local o arrastra cualquier archivo a la ventana"
        >
          <FolderOpen size={16} />
          <span>Abrir Imagen</span>
        </button>

        <input
          type="file"
          ref={projectInputRef}
          style={{ display: 'none' }}
          accept=".ditherproj,.json,application/json"
          onChange={handleProjectChange}
        />
        <div className="ds-btn-group">
          <button
            className="ds-btn ds-btn-secondary"
            onClick={() => projectInputRef.current?.click()}
            title="Abrir proyecto guardado (.ditherproj)"
          >
            <FolderInput size={15} />
            <span>Abrir Proyecto</span>
          </button>
          <button
            className="ds-btn ds-btn-secondary"
            onClick={onSaveProject}
            title="Guardar proyecto completo: imagen, ajustes, historial y vista (Ctrl+S)"
          >
            <Save size={15} />
            <span>Guardar</span>
          </button>
        </div>

        {/* Sample Images Picker */}
        <div className="ds-sample-picker">
          <ImageIcon size={14} className="ds-icon-muted" />
          <select
            className="ds-select-sm"
            onChange={(e) => onSelectSample(e.target.value)}
            defaultValue=""
          >
            <option value="" disabled>Muestras de prueba...</option>
            {SAMPLE_IMAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.width}×{s.height})
              </option>
            ))}
          </select>
        </div>

        {/* Current Image Details */}
        {originalWidth && originalHeight && (
          <div className="ds-meta-pill" title={`Archivo: ${imageName}`}>
            <span className="ds-meta-name">{imageName}</span>
            <span className="ds-meta-dim">{originalWidth}×{originalHeight}px</span>
          </div>
        )}

        {/* Engine Performance & Status Badge */}
        <div
          className="ds-engine-badge"
          title={
            stats?.backend === 'rust-native'
              ? 'Motor nativo Rust (Tauri)'
              : 'Motor Web Worker (JavaScript)'
          }
        >
          {isProcessing ? (
            <span className="ds-engine-busy">
              <span className="ds-spinner" /> Procesando...
            </span>
          ) : stats ? (
            <span className="ds-engine-idle">
              {stats.backend === 'rust-native' ? (
                <Cpu size={13} className="ds-text-rust" />
              ) : (
                <Zap size={13} className="ds-text-worker" />
              )}
              <span>{stats.durationMs}ms</span>
              <span className="ds-backend-label">
                {stats.backend === 'rust-native' ? 'Rust Native' : 'Worker'}
              </span>
            </span>
          ) : (
            <span className="ds-engine-idle">
              <Zap size={13} /> Listo
            </span>
          )}
        </div>
      </div>

      {/* Right controls: Undo/Redo, Presets, History, Export */}
      <div className="ds-header-actions">
        <button
          className="ds-btn ds-btn-secondary ds-theme-toggle"
          onClick={onToggleNightMode}
          title={isNightMode ? 'Cambiar al modo claro' : 'Cambiar al modo nocturno'}
          aria-label={isNightMode ? 'Cambiar al modo claro' : 'Cambiar al modo nocturno'}
          aria-pressed={isNightMode}
        >
          {isNightMode ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        {/* Undo / Redo */}
        <div className="ds-btn-group">
          <button
            className="ds-btn ds-btn-icon"
            onClick={onUndo}
            disabled={!canUndo}
            title="Deshacer cambio (Ctrl+Z)"
          >
            <RotateCcw size={15} />
          </button>
          <button
            className="ds-btn ds-btn-icon"
            onClick={onRedo}
            disabled={!canRedo}
            title="Rehacer cambio (Ctrl+Y)"
          >
            <RotateCw size={15} />
          </button>
        </div>

        {/* Presets library button */}
        <button
          className="ds-btn ds-btn-secondary"
          onClick={onTogglePresets}
          title="Biblioteca de Presets guardables y estilos retro"
        >
          <Sparkles size={15} />
          <span>Presets</span>
        </button>

        <button
          className="ds-btn ds-btn-secondary"
          onClick={onToggleDitherEffect}
          title="Usar el motor DitherEffect instalado localmente"
        >
          <Layers size={15} />
          <span>DitherEffect</span>
        </button>

        <button
          className="ds-btn ds-btn-secondary"
          onClick={onToggleCMYK}
          title="Separación CMYK, tintas directas y capas de impresión"
        >
          <Crosshair size={15} />
          <span>CMYK</span>
        </button>

        {/* Visual Lab button */}
        {onToggleLab && (
          <button
            className="ds-btn ds-btn-secondary"
            onClick={onToggleLab}
            title="Laboratorio de Experimentación Visual (Sprint 6)"
          >
            <FlaskConical size={15} />
            <span>Visual Lab</span>
          </button>
        )}

        {/* History drawer button */}
        <button
          className="ds-btn ds-btn-secondary"
          onClick={onToggleHistory}
          title="Historial de cambios y puntos de restauración"
        >
          <History size={15} />
          <span>Historial</span>
        </button>

        {isTauriEnvironment() && (
          <>
            <button
              className="ds-btn ds-btn-secondary"
              onClick={handleCheckUpdates}
              disabled={isCheckingUpdates}
              title="Buscar e instalar actualizaciones firmadas"
            >
              <RefreshCw size={15} />
              <span>{isCheckingUpdates ? 'Buscando...' : 'Buscar actualizaciones'}</span>
            </button>
            <span className="ds-update-status" role="status" aria-live="polite">
              {updateMessage}
            </span>
          </>
        )}

        {/* Primary Export Button */}
        <button
          className="ds-btn ds-btn-primary"
          onClick={onOpenExport}
          title="Exportar imagen procesada en PNG o JPEG a cualquier resolución"
        >
          <Download size={16} />
          <span>Exportar</span>
        </button>
      </div>
    </header>
  );
};
