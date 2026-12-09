import React from 'react';
import { History, X, CheckCircle2, Clock } from 'lucide-react';
import type { HistoryItem } from '../types';

interface HistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  history: HistoryItem[];
  currentIndex: number;
  onJumpTo: (index: number) => void;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  isOpen,
  onClose,
  history,
  currentIndex,
  onJumpTo,
}) => {
  if (!isOpen) return null;

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  return (
    <div className="ds-drawer-backdrop" onClick={onClose}>
      <div className="ds-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="ds-drawer-header">
          <div className="ds-drawer-title">
            <History size={18} className="ds-accent-icon" />
            <h2>Historial de Cambios</h2>
          </div>
          <button className="ds-btn-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="ds-drawer-body">
          <p className="ds-drawer-subtitle">
            Haz clic en cualquier punto para restaurar la configuración exacta en ese momento.
          </p>

          <div className="ds-timeline">
            {history.map((item, idx) => {
              const isActive = idx === currentIndex;
              const isFuture = idx > currentIndex;

              return (
                <div
                  key={item.id}
                  className={`ds-timeline-item ${isActive ? 'active' : ''} ${isFuture ? 'future' : ''}`}
                  onClick={() => onJumpTo(idx)}
                >
                  <div className="ds-timeline-marker">
                    {isActive ? (
                      <CheckCircle2 size={16} className="ds-marker-active" />
                    ) : (
                      <span className="ds-marker-dot" />
                    )}
                    {idx < history.length - 1 && <span className="ds-timeline-line" />}
                  </div>

                  <div className="ds-timeline-content">
                    <div className="ds-timeline-top">
                      <span className="ds-timeline-label">{item.label}</span>
                      <span className="ds-timeline-time">
                        <Clock size={11} />
                        {formatTime(item.timestamp)}
                      </span>
                    </div>
                    <span className="ds-timeline-details">
                      {item.config.algorithm} • {item.config.colorMode}
                      {item.config.algorithm !== 'golden-tonal' && item.config.colorMode !== 'indexed'
                        ? ` (${item.config.levels}L)`
                        : ''}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
