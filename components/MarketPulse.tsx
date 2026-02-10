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
      <div className="bg-white p-8 rounded-[2.5rem] shadow-premium border border-slate-100 animate-pulse">
        <div className="flex justify-between items-center mb-4">
          <div className="h-4 w-32 bg-slate-100 rounded-full"></div>
          <div className="w-10 h-10 rounded-2xl bg-slate-50"></div>
        </div>
        <div className="space-y-3">
          <div className="h-3 w-full bg-slate-50 rounded-lg"></div>
          <div className="h-3 w-5/6 bg-slate-50 rounded-lg"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-8 rounded-[2.5rem] shadow-premium border border-slate-100 relative overflow-hidden group transition-all hover:shadow-2xl">
      {/* Dynamic Background Effect */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-primary-500/5 blur-[80px] -mr-20 -mt-20 group-hover:bg-primary-500/10 transition-colors"></div>
      
      <div className="relative z-10">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <i className="fas fa-globe-africa"></i>
                Procurement Intel
            </h3>
            <p className="text-[10px] text-green-600 font-bold uppercase tracking-[0.2em] mt-1 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-ping"></span>
              Market Live
            </p>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-primary-50 text-primary-600 flex items-center justify-center text-lg shadow-inner group-hover:scale-110 transition-transform">
            <i className="fas fa-robot"></i>
          </div>
        </div>

        <div className="prose prose-slate max-w-none mb-6">
           <p className="text-slate-700 font-bold leading-relaxed text-xs border-l-2 border-primary-500 pl-3">
             {insight?.text}
           </p>
        </div>

        {insight && insight.sources.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {insight.sources.slice(0, 2).map((source, idx) => (
              <a 
                key={idx} 
                href={source.uri} 
                target="_blank" 
                rel="noopener noreferrer"
                className="bg-slate-50 px-3 py-1.5 rounded-lg text-[9px] font-black text-slate-500 hover:bg-slate-800 hover:text-white transition-all border border-slate-100 flex items-center gap-2"
              >
                <i className="fas fa-external-link-alt text-[8px] opacity-50"></i>
                {source.title.length > 15 ? source.title.substring(0, 15) + '...' : source.title}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};