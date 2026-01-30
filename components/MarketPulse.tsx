
import React, { useState, useEffect } from 'react';
import { getMarketIntelligence, MarketInsight } from '../services/ai';

export const MarketPulse: React.FC = () => {
  const [insight, setInsight] = useState<MarketInsight | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchInsight = async () => {
      setIsLoading(true);
      const data = await getMarketIntelligence();
      setInsight(data);
      setIsLoading(false);
    };
    fetchInsight();
  }, []);

  if (isLoading) {
    return (
      <div className="bg-white p-10 rounded-[3.5rem] shadow-premium border border-slate-100 animate-pulse">
        <div className="flex justify-between items-center mb-6">
          <div className="h-4 w-32 bg-slate-100 rounded-full"></div>
          <div className="w-10 h-10 rounded-2xl bg-slate-50"></div>
        </div>
        <div className="space-y-3">
          <div className="h-4 w-full bg-slate-50 rounded-lg"></div>
          <div className="h-4 w-5/6 bg-slate-50 rounded-lg"></div>
          <div className="h-4 w-4/6 bg-slate-50 rounded-lg"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-10 rounded-[3.5rem] shadow-premium border border-slate-100 relative overflow-hidden group transition-all hover:shadow-2xl">
      {/* Dynamic Background Effect */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-primary-500/5 blur-[80px] -mr-20 -mt-20 group-hover:bg-primary-500/10 transition-colors"></div>
      
      <div className="relative z-10">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">Global Market Intelligence</h3>
            <p className="text-[10px] text-primary-600 font-bold uppercase tracking-[0.2em] mt-1 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-primary-600 animate-ping"></span>
              Live Procurement Advisory
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-primary-50 text-primary-600 flex items-center justify-center text-xl shadow-inner group-hover:scale-110 transition-transform">
            <i className="fas fa-microchip"></i>
          </div>
        </div>

        <div className="prose prose-slate max-w-none mb-10">
           <p className="text-slate-700 font-medium leading-relaxed text-sm whitespace-pre-wrap">
             {insight?.text}
           </p>
        </div>

        {insight && insight.sources.length > 0 && (
          <div className="pt-6 border-t border-slate-50">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-4">Verified Sources & Reports</p>
            <div className="flex flex-wrap gap-2">
              {insight.sources.slice(0, 3).map((source, idx) => (
                <a 
                  key={idx} 
                  href={source.uri} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="bg-slate-50 px-4 py-2 rounded-xl text-[10px] font-black text-slate-600 hover:bg-slate-900 hover:text-white transition-all border border-slate-100 flex items-center gap-2"
                >
                  <i className="fas fa-link text-[8px] opacity-50"></i>
                  {source.title.length > 20 ? source.title.substring(0, 20) + '...' : source.title}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
