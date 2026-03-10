import React from 'react';

export const MarketPulse: React.FC = () => {
  return (
    <div className="bg-white p-6 rounded-[3rem] shadow-premium border border-slate-100 hover:shadow-2xl hover:-translate-y-1 transition-all duration-300">
      <h3 className="font-bold text-slate-800 mb-4">Market Pulse</h3>
      <div className="text-sm text-slate-500">
        Market intelligence data is currently unavailable.
      </div>
    </div>
  );
};
