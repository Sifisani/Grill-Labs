import React from 'react';

export const MarketPulse: React.FC = () => {
  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
      <h3 className="font-bold text-slate-800 mb-4">Market Pulse</h3>
      <div className="text-sm text-slate-500">
        Market intelligence data is currently unavailable.
      </div>
    </div>
  );
};
