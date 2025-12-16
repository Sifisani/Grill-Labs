
import React, { useEffect, useState } from 'react';

interface ToastProps {
  message: string;
  type?: 'success' | 'error' | 'warning';
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ message, type = 'success', onClose }) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Small delay to trigger entry animation
    const enterTimer = setTimeout(() => setIsVisible(true), 10);
    const exitTimer = setTimeout(() => {
        setIsVisible(false);
        // Wait for exit animation to finish before unmounting
        setTimeout(onClose, 300);
    }, 3000);

    return () => {
        clearTimeout(enterTimer);
        clearTimeout(exitTimer);
    };
  }, [onClose]);

  const styles = {
    success: { bg: 'bg-green-500', icon: 'fa-check-circle', border: 'border-green-400' },
    error: { bg: 'bg-red-500', icon: 'fa-exclamation-circle', border: 'border-red-400' },
    warning: { bg: 'bg-amber-500', icon: 'fa-exclamation-triangle', border: 'border-amber-400' }
  };

  const style = styles[type];

  return (
    <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-[100] transition-all duration-300 transform ${isVisible ? 'translate-y-0 opacity-100' : '-translate-y-4 opacity-0'}`}>
        <div className={`flex items-center gap-3 px-6 py-3 rounded-full shadow-2xl backdrop-blur-md bg-white/90 border ${style.border}`}>
            <div className={`w-6 h-6 rounded-full flex items-center justify-center ${style.bg} text-white shadow-sm`}>
                <i className={`fas ${style.icon} text-xs`}></i>
            </div>
            <span className="text-sm font-bold text-gray-800 tracking-tight">{message}</span>
            <button onClick={() => setIsVisible(false)} className="ml-2 text-gray-400 hover:text-gray-600 transition-colors">
                <i className="fas fa-times"></i>
            </button>
        </div>
    </div>
  );
};
