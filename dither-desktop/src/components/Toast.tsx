import React, { useEffect } from 'react';
import { AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import type { AppError } from '../types';

interface ToastProps {
  error: AppError | null;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ error, onClose }) => {
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => {
        onClose();
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, onClose]);

  if (!error) return null;

  return (
    <div className={`ds-toast ds-toast-${error.type}`}>
      <div className="ds-toast-icon">
        {error.type === 'error' && <AlertCircle size={18} />}
        {error.type === 'warning' && <AlertTriangle size={18} />}
        {error.type === 'info' && <Info size={18} />}
      </div>
      <div className="ds-toast-content">
        <p className="ds-toast-message">{error.message}</p>
      </div>
      <button className="ds-toast-close" onClick={onClose}>
        <X size={14} />
      </button>
    </div>
  );
};
