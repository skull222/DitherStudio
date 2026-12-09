import React, { useMemo, useState } from 'react';
import { Crosshair, Download, Plus, RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_CMYK_SETTINGS,
  separateCMYK,
  type CMYKSeparationSettings,
  type ProcessPlateName,
  type SeparatedPlate,
  type SpotInk,
} from '../engine/cmyk-separation';
import './CMYKSeparationModal.css';

interface CMYKSeparationModalProps {
  isOpen: boolean;
  sourceImage: ImageData | null;
  imageFileName: string;
  isProcessing: boolean;
  onClose: () => void;
  onExport: (settings: CMYKSeparationSettings) => Promise<void>;
}

const PROCESS_CHANNELS: ProcessPlateName[] = ['C', 'M', 'Y', 'K'];
const PROCESS_NAMES: Record<ProcessPlateName, string> = {
  C: 'Cian',
  M: 'Magenta',
  Y: 'Amarillo',
  K: 'Negro',
};

function imageDataUrl(image: ImageData): string {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D context is unavailable for plate preview.');
  context.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}

function platePreviewUrl(plate: SeparatedPlate, width: number, height: number): string {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let pixel = 0; pixel < plate.coverage.length; pixel += 1) {
    const offset = pixel * 4;
    pixels[offset] = plate.color[0];
    pixels[offset + 1] = plate.color[1];
    pixels[offset + 2] = plate.color[2];
    pixels[offset + 3] = plate.coverage[pixel];
  }
  return imageDataUrl(new ImageData(pixels, width, height));
}

function boundedNumber(value: string, min: number, max: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : 0;
}

const INITIAL_SETTINGS: CMYKSeparationSettings = {
  ...DEFAULT_CMYK_SETTINGS,
  angles: { ...DEFAULT_CMYK_SETTINGS.angles },
  registration: { ...DEFAULT_CMYK_SETTINGS.registration },
  spots: [],
};

export const CMYKSeparationModal: React.FC<CMYKSeparationModalProps> = ({
  isOpen,
  sourceImage,
  imageFileName,
  isProcessing,
  onClose,
  onExport,
}) => {
  const [settings, setSettings] = useState<CMYKSeparationSettings>(INITIAL_SETTINGS);
  const [selectedPlateId, setSelectedPlateId] = useState<string>('C');
  const [spotName, setSpotName] = useState('Tinta directa');
  const [spotColor, setSpotColor] = useState('#ff6a00');
  const [exportError, setExportError] = useState<string | null>(null);

  const separation = useMemo(
    () => (isOpen && sourceImage ? separateCMYK(sourceImage, settings) : null),
    [isOpen, sourceImage, settings],
  );
  const previewUrls = useMemo(() => {
    if (!separation) return new Map<string, string>();
    return new Map(separation.plates.map((plate) => [
      plate.id,
      platePreviewUrl(plate, separation.width, separation.height),
    ]));
  }, [separation]);
  const compositePreviewUrl = useMemo(
    () => separation ? imageDataUrl(separation.composite) : '',
    [separation],
  );

  if (!isOpen) return null;

  const selectedPlate = separation?.plates.find((plate) => plate.id === selectedPlateId) ?? separation?.plates[0];
  const selectedRegistration = settings.registration[selectedPlate?.id ?? ''] ?? { x: 0, y: 0 };

  const updateAngle = (channel: ProcessPlateName, angle: number) => {
    setSettings((current) => ({
      ...current,
      angles: { ...current.angles, [channel]: Math.max(-180, Math.min(180, angle)) },
    }));
  };

  const updateRegistration = (axis: 'x' | 'y', value: number) => {
    if (!selectedPlate) return;
    setSettings((current) => ({
      ...current,
      registration: {
        ...current.registration,
        [selectedPlate.id]: {
          ...(current.registration[selectedPlate.id] ?? { x: 0, y: 0 }),
          [axis]: Math.max(-32, Math.min(32, value)),
        },
      },
    }));
  };

  const addSpotInk = () => {
    const trimmedName = spotName.trim();
    if (!trimmedName) {
      setExportError('Escribe un nombre para la tinta directa.');
      return;
    }
    const spot: SpotInk = {
      id: `spot-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: trimmedName,
      color: spotColor,
      angle: 30,
    };
    setSettings((current) => ({ ...current, spots: [...current.spots, spot] }));
    setSelectedPlateId(spot.id);
    setSpotName(`Tinta ${settings.spots.length + 2}`);
    setExportError(null);
  };

  const updateSpot = (id: string, change: Partial<SpotInk>) => {
    setSettings((current) => ({
      ...current,
      spots: current.spots.map((spot) => spot.id === id ? { ...spot, ...change } : spot),
    }));
  };

  const handleExport = async () => {
    setExportError(null);
    try {
      await onExport(settings);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : String(error));
    }
  };

  const resetSettings = () => {
    setSettings({
      ...DEFAULT_CMYK_SETTINGS,
      angles: { ...DEFAULT_CMYK_SETTINGS.angles },
      registration: {},
      spots: [],
    });
    setSelectedPlateId('C');
    setExportError(null);
  };

  return (
    <div className="cmyk-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="cmyk-modal" role="dialog" aria-modal="true" aria-labelledby="cmyk-title">
        <header className="cmyk-header">
          <div>
            <div className="cmyk-eyebrow"><Crosshair size={14} /> PREPRENSA · SEPARACIÓN REAL</div>
            <h2 id="cmyk-title">Separación CMYK</h2>
            <p>{imageFileName}{sourceImage ? ` · ${sourceImage.width} × ${sourceImage.height}px` : ''}</p>
          </div>
          <button className="cmyk-icon-button" type="button" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </header>

        <div className="cmyk-content">
          <aside className="cmyk-controls">
            <section className="cmyk-control-section">
              <h3>Tramado y roseta</h3>
              <label className="cmyk-field">
                <span>Frecuencia de trama <b>{settings.frequency}px</b></span>
                <input
                  type="range"
                  min="2"
                  max="32"
                  value={settings.frequency}
                  onChange={(event) => setSettings((current) => ({
                    ...current,
                    frequency: Number(event.target.value),
                  }))}
                />
              </label>
              <div className="cmyk-angle-grid">
                {PROCESS_CHANNELS.map((channel) => (
                  <label key={channel} className="cmyk-angle-field">
                    <span><i className={`cmyk-swatch cmyk-swatch-${channel.toLowerCase()}`} />{channel} · {PROCESS_NAMES[channel]}</span>
                    <div className="cmyk-number-input">
                      <input
                        type="number"
                        min="-180"
                        max="180"
                        value={settings.angles[channel]}
                        onChange={(event) => updateAngle(channel, boundedNumber(event.target.value, -180, 180))}
                      />
                      <small>°</small>
                    </div>
                  </label>
                ))}
              </div>
              <p className="cmyk-help">Las cuatro tramas anguladas generan la roseta de impresión.</p>
            </section>

            <section className="cmyk-control-section">
              <h3>Comportamiento de tinta</h3>
              <div className="cmyk-mode-toggle">
                <button
                  type="button"
                  className={settings.printMode === 'overprint' ? 'active' : ''}
                  onClick={() => setSettings((current) => ({ ...current, printMode: 'overprint' }))}
                >Overprint</button>
                <button
                  type="button"
                  className={settings.printMode === 'knockout' ? 'active' : ''}
                  onClick={() => setSettings((current) => ({ ...current, printMode: 'knockout' }))}
                >Knockout</button>
              </div>
              <p className="cmyk-help">
                {settings.printMode === 'overprint'
                  ? 'Las tintas directas se imprimen sobre las placas de proceso.'
                  : 'Las tintas directas eliminan la cobertura CMYK que queda debajo.'}
              </p>
            </section>

            <section className="cmyk-control-section">
              <h3>Spread / choke</h3>
              <label className="cmyk-field">
                <span>{settings.spreadChoke > 0 ? 'Spread' : settings.spreadChoke < 0 ? 'Choke' : 'Sin ajuste'} <b>{Math.abs(settings.spreadChoke)}px</b></span>
                <input
                  type="range"
                  min="-4"
                  max="4"
                  value={settings.spreadChoke}
                  onChange={(event) => setSettings((current) => ({
                    ...current,
                    spreadChoke: Number(event.target.value),
                  }))}
                />
              </label>
              <div className="cmyk-range-labels"><span>Choke</span><span>Spread</span></div>
            </section>

            <section className="cmyk-control-section">
              <h3>Registro de placa · {selectedPlate?.name ?? '—'}</h3>
              <div className="cmyk-register-grid">
                <label>X <input type="number" min="-32" max="32" value={selectedRegistration.x} onChange={(event) => updateRegistration('x', boundedNumber(event.target.value, -32, 32))} /> px</label>
                <label>Y <input type="number" min="-32" max="32" value={selectedRegistration.y} onChange={(event) => updateRegistration('y', boundedNumber(event.target.value, -32, 32))} /> px</label>
              </div>
              <p className="cmyk-help">Desplazamiento aplicado a la placa seleccionada.</p>
            </section>

            <section className="cmyk-control-section">
              <h3>Tintas directas (spot)</h3>
              <div className="cmyk-spot-create">
                <input aria-label="Nombre tinta directa" value={spotName} onChange={(event) => setSpotName(event.target.value)} />
                <input aria-label="Color tinta directa" type="color" value={spotColor} onChange={(event) => setSpotColor(event.target.value)} />
                <button type="button" onClick={addSpotInk} title="Añadir tinta directa"><Plus size={16} /></button>
              </div>
              <label className="cmyk-field cmyk-tolerance">
                <span>Similitud de color <b>{settings.spotTolerance}</b></span>
                <input
                  type="range"
                  min="8"
                  max="180"
                  value={settings.spotTolerance}
                  onChange={(event) => setSettings((current) => ({
                    ...current,
                    spotTolerance: Number(event.target.value),
                  }))}
                />
              </label>
              {settings.spots.map((spot) => (
                <div className="cmyk-spot-row" key={spot.id}>
                  <button type="button" className="cmyk-spot-select" onClick={() => setSelectedPlateId(spot.id)}>
                    <i style={{ backgroundColor: spot.color }} />
                    <span>{spot.name}</span>
                  </button>
                  <input aria-label={`${spot.name} ángulo`} type="number" min="-180" max="180" value={spot.angle} onChange={(event) => updateSpot(spot.id, { angle: boundedNumber(event.target.value, -180, 180) })} />
                  <button
                    type="button"
                    className="cmyk-remove-spot"
                    aria-label={`Eliminar ${spot.name}`}
                    onClick={() => {
                      setSettings((current) => ({ ...current, spots: current.spots.filter((item) => item.id !== spot.id) }));
                      if (selectedPlateId === spot.id) setSelectedPlateId('C');
                    }}
                  ><X size={14} /></button>
                </div>
              ))}
              <p className="cmyk-help">Las zonas de la imagen similares al color elegido se extraen a una placa independiente.</p>
            </section>
          </aside>

          <main className="cmyk-preview-area">
            <div className="cmyk-preview-toolbar">
              <div><strong>Vista de separaciones</strong><span>Selecciona una placa para revisar su registro.</span></div>
              <button type="button" onClick={resetSettings}><RotateCcw size={14} /> Restaurar</button>
            </div>

            {!separation || !selectedPlate ? (
              <div className="cmyk-empty">Carga una imagen para generar las placas CMYK.</div>
            ) : (
              <>
                <div className="cmyk-main-preview">
                  <div className="cmyk-preview-image">
                    <img src={previewUrls.get(selectedPlate.id)} alt={`Placa ${selectedPlate.name}`} />
                  </div>
                  <div className="cmyk-main-caption">
                    <div><i style={{ backgroundColor: `rgb(${selectedPlate.color.join(',')})` }} /><strong>{selectedPlate.name}</strong></div>
                    <span>{selectedPlate.angle}° · registro {settings.registration[selectedPlate.id]?.x ?? 0}, {settings.registration[selectedPlate.id]?.y ?? 0}px</span>
                  </div>
                </div>
                <div className="cmyk-plate-grid">
                  {separation.plates.map((plate) => (
                    <button
                      type="button"
                      key={plate.id}
                      className={`cmyk-plate-card ${selectedPlate.id === plate.id ? 'selected' : ''}`}
                      onClick={() => setSelectedPlateId(plate.id)}
                    >
                      <div className="cmyk-plate-thumb">
                        <img src={previewUrls.get(plate.id)} alt="" />
                      </div>
                      <span><i style={{ backgroundColor: `rgb(${plate.color.join(',')})` }} />{plate.name}</span>
                      <small>{plate.angle}°</small>
                    </button>
                  ))}
                </div>
                <div className="cmyk-composite">
                  <div>
                    <strong>Simulación de sobreimpresión</strong>
                    <span>{settings.printMode === 'overprint' ? 'Mezcla sustractiva de placas' : 'Knockout de tintas directas'}</span>
                  </div>
                  <img src={compositePreviewUrl} alt="Simulación compuesta CMYK" />
                </div>
              </>
            )}
          </main>
        </div>

        <footer className="cmyk-footer">
          <div className="cmyk-export-note">
            <span>{separation?.plates.length ?? 4} placas · capas PNG con transparencia</span>
            {exportError && <strong role="alert">{exportError}</strong>}
          </div>
          <button type="button" className="cmyk-cancel" onClick={onClose}>Cerrar</button>
          <button type="button" className="cmyk-export" onClick={handleExport} disabled={!sourceImage || isProcessing}>
            <Download size={16} />{isProcessing ? 'Generando placas…' : 'Exportar capas ZIP'}
          </button>
        </footer>
      </section>
    </div>
  );
};
