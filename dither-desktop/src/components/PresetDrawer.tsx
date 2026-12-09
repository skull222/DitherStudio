import React, { useState } from 'react';
import { Sparkles, Plus, Trash2, X, Check, Bookmark } from 'lucide-react';
import type { Preset } from '../types';

interface PresetDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  builtinPresets: Preset[];
  userPresets: Preset[];
  onApplyPreset: (preset: Preset) => void;
  onSavePreset: (name: string, description?: string) => void;
  onDeletePreset: (id: string) => void;
}

export const PresetDrawer: React.FC<PresetDrawerProps> = ({
  isOpen,
  onClose,
  builtinPresets,
  userPresets,
  onApplyPreset,
  onSavePreset,
  onDeletePreset,
}) => {
  const [isCreating, setIsCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSavePreset(name.trim(), description.trim());
    setName('');
    setDescription('');
    setIsCreating(false);
  };

  return (
    <div className="ds-drawer-backdrop" onClick={onClose}>
      <div className="ds-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="ds-drawer-header">
          <div className="ds-drawer-title">
            <Sparkles size={18} className="ds-accent-icon" />
            <h2>Presets de Tramado</h2>
          </div>
          <button className="ds-btn-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="ds-drawer-body">
          {/* Create Preset Form */}
          {!isCreating ? (
            <button
              className="ds-btn ds-btn-dashed"
              onClick={() => setIsCreating(true)}
            >
              <Plus size={16} />
              <span>Guardar Configuración Actual como Preset</span>
            </button>
          ) : (
            <form onSubmit={handleSave} className="ds-preset-form">
              <h4>Nuevo Preset Personalizado</h4>
              <input
                type="text"
                placeholder="Nombre del preset (ej: Mi Estilo Retro)..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
                className="ds-input"
              />
              <input
                type="text"
                placeholder="Descripción opcional..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="ds-input"
              />
              <div className="ds-form-actions">
                <button
                  type="button"
                  className="ds-btn ds-btn-secondary ds-btn-sm"
                  onClick={() => setIsCreating(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="ds-btn ds-btn-primary ds-btn-sm"
                  disabled={!name.trim()}
                >
                  <Check size={14} />
                  <span>Guardar</span>
                </button>
              </div>
            </form>
          )}

          {/* User Presets Section */}
          {userPresets.length > 0 && (
            <div className="ds-preset-category">
              <span className="ds-cat-label">Mis Presets ({userPresets.length})</span>
              <div className="ds-preset-cards">
                {userPresets.map((preset) => (
                  <div key={preset.id} className="ds-preset-card">
                    <div className="ds-preset-info" onClick={() => onApplyPreset(preset)}>
                      <Bookmark size={14} className="ds-accent-icon" />
                      <div>
                        <h5>{preset.name}</h5>
                        {preset.description && <p>{preset.description}</p>}
                        <span className="ds-preset-meta">
                          {preset.config.algorithm} • {preset.config.colorMode}
                        </span>
                      </div>
                    </div>
                    <button
                      className="ds-btn-trash"
                      onClick={() => onDeletePreset(preset.id)}
                      title="Eliminar preset"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Built-in Presets Section */}
          <div className="ds-preset-category">
            <span className="ds-cat-label">Presets Clásicos & Artísticos ({builtinPresets.length})</span>
            <div className="ds-preset-cards">
              {builtinPresets.map((preset) => (
                <div
                  key={preset.id}
                  className="ds-preset-card ds-card-clickable"
                  onClick={() => {
                    onApplyPreset(preset);
                    onClose();
                  }}
                >
                  <div className="ds-preset-info">
                    <Sparkles size={14} className="ds-accent-icon" />
                    <div>
                      <h5>{preset.name}</h5>
                      <p>{preset.description}</p>
                      <span className="ds-preset-meta">
                        {preset.config.algorithm} • {preset.config.colorMode}
                        {preset.config.algorithm !== 'golden-tonal' && preset.config.colorMode !== 'indexed'
                          ? ` • ${preset.config.levels} tonos`
                          : ''}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
