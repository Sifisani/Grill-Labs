import React from 'react';

interface LogoProps {
  className?: string;
  showText?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ className = "h-10 w-10", showText = true }) => {
  return (
    <div className="flex items-center gap-3 select-none">
      {/* Icon Container */}
      <div className={`relative bg-white rounded-xl shadow-sm flex items-center justify-center overflow-hidden ${className}`}>
        <div className="font-['Lobster'] text-2xl leading-none pt-1 pr-0.5">
          <span className="text-[#F97316]">G</span>
          <span className="text-[#3B82F6] -ml-0.5">L</span>
        </div>
      </div>
      
      {/* Text Logo */}
      {showText && (
        <div className="font-['Lobster'] text-2xl tracking-wide">
          <span className="text-[#F97316]">Grill</span>
          <span className="text-white ml-1.5">Labs</span>
        </div>
      )}
    </div>
  );
};
