import React, { useEffect, useState } from 'react';

export const AppWalkthrough: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0); // 0: Dashboard, 1: Inventory, 2: POS

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveTab((prev) => (prev + 1) % 3);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative w-full max-w-5xl mx-auto aspect-[16/10] bg-slate-50 rounded-[2rem] border border-slate-200/50 shadow-2xl overflow-hidden select-none flex flex-col font-sans">
      {/* Browser Chrome - Dark Mode for contrast */}
      <div className="bg-slate-950 px-5 py-3 flex items-center gap-4 border-b border-white/5 shrink-0">
        <div className="flex gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-red-500/20 border border-red-500/50"></div>
          <div className="w-2.5 h-2.5 rounded-full bg-amber-500/20 border border-amber-500/50"></div>
          <div className="w-2.5 h-2.5 rounded-full bg-green-500/20 border border-green-500/50"></div>
        </div>
        <div className="flex-1 bg-white/5 rounded-lg px-4 py-1.5 text-[10px] font-mono text-slate-400 flex items-center justify-between border border-white/5">
          <span className="flex items-center gap-2"><i className="fas fa-lock text-[8px] text-green-500"></i> app.grilllabs.com/enterprise</span>
        </div>
      </div>

      {/* App Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <div className="w-20 bg-slate-900 flex flex-col items-center py-6 gap-6 shrink-0 z-10">
          <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-primary-600 shadow-glow-orange mb-4">
             <span className="font-['Lobster'] text-lg">G</span>
          </div>
          
          {[
            { icon: 'fa-th-large', id: 0 },
            { icon: 'fa-layer-group', id: 1 },
            { icon: 'fa-cash-register', id: 2 },
            { icon: 'fa-chart-pie', id: 3 },
            { icon: 'fa-users', id: 4 }
          ].map((item) => (
            <div 
                key={item.id} 
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-500 ${activeTab === item.id ? 'bg-primary-600 text-white shadow-lg scale-110' : 'text-slate-500 hover:bg-white/5'}`}
            >
              <i className={`fas ${item.icon} text-sm`}></i>
            </div>
          ))}
        </div>

        {/* Main Content Area */}
        <div className="flex-1 bg-slate-50 p-6 relative overflow-hidden flex flex-col">
            {/* Header */}
            <div className="flex justify-between items-end mb-8 shrink-0">
                <div>
                    <div className="text-2xl font-black text-slate-900 tracking-tight">Enterprise Console</div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Sifisani Meats &bull; HQ</div>
                </div>
                <div className="flex items-center gap-3">
                    <div className="px-4 py-2 bg-white rounded-full border border-slate-100 text-[10px] font-black text-slate-600 shadow-sm">
                        <i className="fas fa-circle text-green-500 mr-2 text-[8px]"></i> ONLINE
                    </div>
                    <div className="w-10 h-10 bg-slate-200 rounded-full border-2 border-white shadow-sm"></div>
                </div>
            </div>

            {/* Content Transition Container */}
            <div className="relative flex-1">
                
                {/* DASHBOARD VIEW */}
                <div className={`absolute inset-0 transition-all duration-700 ease-out ${activeTab === 0 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'}`}>
                    <div className="grid grid-cols-3 gap-6 h-full">
                        <div className="col-span-2 space-y-6">
                            <div className="grid grid-cols-2 gap-6">
                                <div className="bg-white p-6 rounded-[2rem] shadow-xl border border-slate-100 relative overflow-hidden group">
                                    <div className="relative z-10">
                                        <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Revenue</div>
                                        <div className="text-3xl font-black text-slate-900">R84,250</div>
                                        <div className="mt-2 text-[9px] font-black text-green-500 bg-green-50 inline-block px-2 py-1 rounded-lg">+12.5% vs last week</div>
                                    </div>
                                    <div className="absolute bottom-0 right-0 w-24 h-24 bg-primary-500/10 blur-2xl -mr-6 -mb-6"></div>
                                </div>
                                <div className="bg-white p-6 rounded-[2rem] shadow-xl border border-slate-100">
                                    <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Gross Profit</div>
                                    <div className="text-3xl font-black text-slate-900">R32,400</div>
                                    <div className="mt-2 text-[9px] font-black text-blue-500 bg-blue-50 inline-block px-2 py-1 rounded-lg">38.4% Margin</div>
                                </div>
                            </div>
                            <div className="bg-white p-6 rounded-[2rem] shadow-xl border border-slate-100 h-48 flex items-end justify-between gap-2 pb-0 overflow-hidden">
                                {[35, 55, 45, 70, 60, 85, 75, 65, 90, 80, 95, 85].map((h, i) => (
                                    <div key={i} className="w-full bg-slate-100 rounded-t-lg relative overflow-hidden group" style={{ height: `${h}%` }}>
                                        <div className="absolute bottom-0 inset-x-0 bg-primary-500 rounded-t-lg transition-all duration-1000" style={{ height: activeTab === 0 ? '100%' : '0%', transitionDelay: `${i * 50}ms` }}></div>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="bg-slate-900 rounded-[2rem] p-6 text-white shadow-2xl flex flex-col">
                            <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-6">Live Activity</div>
                            <div className="space-y-4">
                                {[1,2,3,4].map((i) => (
                                    <div key={i} className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-[10px]"><i className="fas fa-receipt"></i></div>
                                        <div>
                                            <div className="h-2 w-16 bg-white/20 rounded-full mb-1"></div>
                                            <div className="h-1.5 w-10 bg-white/10 rounded-full"></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* INVENTORY VIEW */}
                <div className={`absolute inset-0 transition-all duration-700 ease-out ${activeTab === 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'}`}>
                     <div className="grid grid-cols-3 gap-6">
                        {[1, 2, 3, 4, 5, 6].map((i) => (
                            <div key={i} className="bg-white p-5 rounded-[2rem] shadow-lg border border-slate-100 flex flex-col gap-4 group">
                                <div className="flex justify-between items-start">
                                    <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-500 flex items-center justify-center text-lg shadow-sm group-hover:scale-110 transition-transform">
                                        <i className="fas fa-drumstick-bite"></i>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-[8px] font-black text-slate-400 uppercase">Stock</div>
                                        <div className="text-lg font-black text-slate-900">45kg</div>
                                    </div>
                                </div>
                                <div>
                                    <div className="text-sm font-black text-slate-800">Prime Cut A{i}</div>
                                    <div className="text-[9px] font-bold text-slate-400">R125.00 / kg</div>
                                </div>
                                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                    <div className="h-full bg-green-500 w-3/4 rounded-full"></div>
                                </div>
                            </div>
                        ))}
                     </div>
                </div>

                {/* POS VIEW */}
                <div className={`absolute inset-0 transition-all duration-700 ease-out ${activeTab === 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'}`}>
                    <div className="flex gap-6 h-full">
                        <div className="flex-1 bg-white rounded-[2rem] shadow-lg border border-slate-100 p-4 grid grid-cols-3 gap-3 content-start">
                             {[1,2,3,4,5,6,7,8,9].map(i => (
                                 <div key={i} className="aspect-square bg-slate-50 rounded-xl flex flex-col items-center justify-center gap-2 hover:bg-primary-50 transition-colors">
                                     <i className="fas fa-hamburger text-slate-300 text-xl"></i>
                                     <div className="h-1.5 w-8 bg-slate-200 rounded-full"></div>
                                 </div>
                             ))}
                        </div>
                        <div className="w-64 bg-slate-900 rounded-[2rem] shadow-2xl p-6 text-white flex flex-col">
                            <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4">Current Tray</div>
                            <div className="flex-1 space-y-3">
                                <div className="bg-white/10 p-3 rounded-xl flex justify-between items-center">
                                    <div className="h-2 w-12 bg-white/50 rounded-full"></div>
                                    <div className="h-2 w-8 bg-white/30 rounded-full"></div>
                                </div>
                                <div className="bg-white/10 p-3 rounded-xl flex justify-between items-center">
                                    <div className="h-2 w-16 bg-white/50 rounded-full"></div>
                                    <div className="h-2 w-8 bg-white/30 rounded-full"></div>
                                </div>
                            </div>
                            <div className="mt-4 pt-4 border-t border-white/10">
                                <div className="flex justify-between items-end mb-4">
                                    <div className="text-[8px] font-black text-slate-500 uppercase">Total</div>
                                    <div className="text-2xl font-black">R450</div>
                                </div>
                                <div className="w-full py-3 bg-primary-600 rounded-xl text-center text-[9px] font-black uppercase tracking-widest shadow-lg shadow-primary-900/50">Checkout</div>
                            </div>
                        </div>
                    </div>
                </div>

            </div>
        </div>
      </div>
    </div>
  );
};
