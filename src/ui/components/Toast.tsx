import React, { useEffect } from 'react';
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastProps {
  message: string;
  type?: ToastType;
  onClose: () => void;
  duration?: number;
}

export const Toast: React.FC<ToastProps> = ({ message, type = 'info', onClose, duration = 3000 }) => {
  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [duration, onClose]);

  return (
    <div className="fixed bottom-4 right-4 z-[100] animate-in slide-in-from-right-full fade-in duration-300">
      <div
        className={`
          flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border
          ${type === 'success' ? 'bg-white border-emerald-100 text-emerald-800' : ''}
          ${type === 'error' ? 'bg-white border-red-100 text-red-800' : ''}
          ${type === 'info' ? 'bg-white border-blue-100 text-blue-800' : ''}
          ${type === 'warning' ? 'bg-white border-amber-100 text-amber-800' : ''}
        `}
      >
        {type === 'success' && <CheckCircle size={18} className="text-emerald-500" />}
        {type === 'error' && <AlertCircle size={18} className="text-red-500" />}
        {type === 'info' && <Info size={18} className="text-blue-500" />}
        {type === 'warning' && <AlertTriangle size={18} className="text-amber-500" />}
        
        <p className="text-sm font-medium">{message}</p>
        
        <button 
          onClick={onClose}
          className="ml-2 text-slate-400 hover:text-slate-600"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
};
