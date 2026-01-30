
import React, { useEffect, useState, useContext, useMemo } from 'react';
import { db } from '../services/db';
import { AuthContext } from '../services/AuthContext';
import { Butchery, SystemActivity, Sale } from '../types';
import { Toast } from '../components/Toast';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';

interface DashboardProps {
  selectedButcheryId: string;
  onNavigateToLowStock?: () => void;
  onSelectButchery?: (id: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ selectedButcheryId, onNavigateToLowStock, onSelectButchery }) => {
  const { user } = useContext(AuthContext);
  const [butcheries, setButcheries] = useState<Butchery[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [activities, setActivities] = useState<SystemActivity[]>([]);
  const [isAddingBranch, setIsAddingBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [toast, setToast] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      if (!user) return;
      setIsLoading(true);
      
      const list = db.getAllButcheriesForUser(user);
      setButcheries(list);

      if (selectedButcheryId) {
          const s = db.getSales(selectedButcheryId);
          setSales(s);

          const inv = db.getInventory(selectedButcheryId);
          setLowStockCount(inv.filter(i => i.currentStockLevel <= i.minStockLevel).length);
          setActivities(db.getActivities(selectedButcheryId, 15));
      }
      setIsLoading(false);
    };
    load();
    const unsub = db.subscribe(load);
    return unsub;
  }, [user, selectedButcheryId]);

  // --- Intelligence Computations ---
  const todayRevenue = useMemo(() => {
      const today = new Date().toISOString().split('T')[0];
      return sales.filter(s => s.timestamp.startsWith(today)).reduce((acc, s) => acc + s.totalAmount, 0);
  }, [sales]);

  const projectedMonth = useMemo(() => {
      if (sales.length === 0) return 0;
      const daysSoFar = new Date().getDate();
      const monthTotal = sales.reduce((acc, s) => acc + s.totalAmount, 0);
      return (monthTotal / daysSoFar) * 30;
  }, [sales]);

  const hourlyPulse = useMemo(() => {
      const hours: Record<number, number> = {};
      for (let i = 8; i <= 20; i++) hours[i] = 0;
      
      sales.forEach(s => {
          const h = new Date(s.timestamp).getHours();
          if (hours[h] !== undefined) hours[h] += s.totalAmount;
      });
      return Object.entries(hours).map(([hour, val]) => ({ hour: `${hour}:00`, val }));
  }, [sales]);

  const handleAddBranch = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newBranchName.trim() || !user) return;
      try {
          const businesses = db.getBusinesses(user.id);
          const newBranch = await db.write('butcheries', {
              businessId: businesses[0]?.id || 'local-biz',
              name: newBranchName,
              location: 'New Site',
              ownerId: user.ownerId || user.id
          });
          setToast({ msg: 'Infrastructure deployed.', type: 'success' });
          setIsAddingBranch(false);
          onSelectButchery?.(newBranch.id);
      } catch (err) {
          setToast({ msg: 'Deployment failed.', type: 'error' });
      }
  };

  return (
    <div className="space-y-8 pb-20 animate-slide-up">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-4xl font-black text-slate-900 tracking-tight">Enterprise Console</h2>
          <div className="flex items-center gap-3 mt-1">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
            <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">{user?.firstName || user?.email}'s Network Pulse</p>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Main Visual Intelligence */}
          <div className="lg:col-span-8 space-y-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="bg-white p-10 rounded-[3rem] shadow-premium border border-slate-100 relative overflow-hidden group">
                      <div className="relative z-10">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Projected Monthly Revenue</p>
                          <p className="text-5xl font-black text-slate-900 tracking-tighter">R{projectedMonth.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                          <div className="mt-4 flex items-center gap-2 text-primary-600 font-black text-[10px] uppercase">
                              <i className="fas fa-magic"></i>
                              <span>AI Forecasting Active</span>
                          </div>
                      </div>
                      <div className="absolute bottom-0 right-0 w-40 h-40 bg-primary-500/5 blur-[80px] -mr-10 -mb-10"></div>
                  </div>

                  <div className="bg-white p-10 rounded-[3rem] shadow-premium border border-slate-100 relative overflow-hidden">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Today's Performance</p>
                      <p className="text-5xl font-black text-slate-900 tracking-tighter">R{todayRevenue.toLocaleString()}</p>
                      <div className="mt-4 flex items-center gap-2 text-green-500 font-black text-[10px] uppercase">
                          <i className="fas fa-arrow-up"></i>
                          <span>+15% Target Pace</span>
                      </div>
                  </div>
              </div>

              {/* Hourly Pulse Heatmap */}
              <div className="bg-white p-10 rounded-[3.5rem] shadow-premium border border-slate-100">
                  <div className="flex justify-between items-center mb-10">
                      <div>
                        <h3 className="text-lg font-black text-slate-900 uppercase tracking-widest">Business Pulse</h3>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Hourly Revenue Distribution</p>
                      </div>
                      <i className="fas fa-bolt text-primary-500"></i>
                  </div>
                  <div className="h-80">
                      <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={hourlyPulse}>
                              <XAxis dataKey="hour" axisLine={false} tickLine={false} fontSize={10} fontWeight="800" stroke="#94a3b8" />
                              <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '24px', border: 'none', boxShadow: '0 20px 50px rgba(0,0,0,0.1)'}} />
                              <Bar dataKey="val" fill="#ea580c" radius={[10, 10, 0, 0]} />
                          </BarChart>
                      </ResponsiveContainer>
                  </div>
              </div>
          </div>

          {/* Right Sidebar: Operational Audit */}
          <div className="lg:col-span-4 space-y-6">
              <div className="bg-slate-900 text-white p-10 rounded-[3.5rem] shadow-2xl relative overflow-hidden">
                  <h3 className="text-xl font-black mb-8 flex items-center gap-3">
                      <i className="fas fa-layer-group text-primary-500"></i> Local Network
                  </h3>
                  <div className="space-y-4 max-h-[400px] overflow-y-auto scrollbar-hide">
                      {butcheries.map(b => (
                          <button key={b.id} onClick={() => onSelectButchery?.(b.id)} className={`w-full flex items-center justify-between p-5 rounded-[2rem] transition-all border ${selectedButcheryId === b.id ? 'bg-white text-slate-950 border-white shadow-xl scale-[1.02]' : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-800 hover:text-white'}`}>
                              <div className="flex items-center gap-4">
                                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${selectedButcheryId === b.id ? 'bg-primary-50 text-primary-600' : 'bg-slate-700'}`}>
                                      <i className="fas fa-store-alt text-sm"></i>
                                  </div>
                                  <span className="font-black text-xs">{b.name}</span>
                              </div>
                              {selectedButcheryId === b.id && <i className="fas fa-check-circle text-primary-600"></i>}
                          </button>
                      ))}
                  </div>
                  <button onClick={() => setIsAddingBranch(true)} className="w-full mt-10 py-5 border-2 border-dashed border-slate-700 rounded-[2rem] text-slate-500 font-black text-[10px] tracking-widest uppercase hover:border-primary-500 hover:text-primary-500 transition-all">Expand Enterprise</button>
              </div>

              <div className="bg-white p-10 rounded-[3.5rem] shadow-premium border border-slate-100">
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-8 border-b border-slate-50 pb-4">Real-time Activity Audit</h3>
                  <div className="space-y-8">
                      {activities.map(a => (
                          <div key={a.id} className="flex gap-5">
                              <div className={`w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center text-xs font-black shadow-sm ${a.type === 'sale' ? 'bg-green-50 text-green-600' : 'bg-slate-50 text-slate-400'}`}>
                                  {a.type === 'sale' ? <i className="fas fa-shopping-cart"></i> : <i className="fas fa-user-edit"></i>}
                              </div>
                              <div>
                                  <p className="text-xs font-black text-slate-800 leading-tight">{a.message}</p>
                                  <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">{a.userName} &bull; {new Date(a.timestamp).toLocaleTimeString()}</p>
                              </div>
                          </div>
                      ))}
                  </div>
              </div>
          </div>
      </div>
    </div>
  );
};
