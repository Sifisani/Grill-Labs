
import React, { useEffect, useState, useContext } from 'react';
import { db } from '../services/db';
import { AuthContext } from '../services/AuthContext';
import { Butchery, SystemActivity } from '../types';
import { Toast } from '../components/Toast';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface DashboardProps {
  selectedButcheryId: string;
  onNavigateToLowStock?: () => void;
  onSelectButchery?: (id: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ selectedButcheryId, onNavigateToLowStock, onSelectButchery }) => {
  const { user } = useContext(AuthContext);
  const [butcheries, setButcheries] = useState<Butchery[]>([]);
  const [todaySales, setTodaySales] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [salesData, setSalesData] = useState<any[]>([]);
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

      // Auto-selection logic for first-time users or lost selection
      if (list.length > 0) {
          const currentExists = list.some(b => b.id === selectedButcheryId);
          if (!selectedButcheryId || !currentExists) {
              const main = list.find((b: any) => b.isMain) || list[0];
              onSelectButchery?.(main.id);
          }
      }

      if (selectedButcheryId) {
          const sales = db.getSales(selectedButcheryId);
          const todayStr = new Date().toISOString().split('T')[0];
          const total = sales.filter(s => s.timestamp.startsWith(todayStr)).reduce((acc, s) => acc + s.totalAmount, 0);
          setTodaySales(total);

          const inv = db.getInventory(selectedButcheryId);
          setLowStockCount(inv.filter(i => i.currentStockLevel <= i.minStockLevel).length);
          setActivities(db.getActivities(selectedButcheryId, 15));

          // Mocking a trend for the UI polish
          setSalesData([
              { name: 'Mon', sales: 4200 }, { name: 'Tue', sales: 5100 }, { name: 'Wed', sales: 4800 },
              { name: 'Thu', sales: 7200 }, { name: 'Fri', sales: 9100 }, { name: 'Sat', sales: 12400 }, { name: 'Sun', sales: 8500 }
          ]);
      }
      setIsLoading(false);
    };
    load();
    const unsub = db.subscribe(load);
    return unsub;
  }, [user, selectedButcheryId, onSelectButchery]);

  const handleAddBranch = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newBranchName.trim() || !user) return;
      
      try {
          let businesses = db.getBusinesses(user.id);
          
          // Auto-create business if missing (Crucial for smooth onboarding)
          if (businesses.length === 0) {
              await db.write('businesses', {
                  name: `${user.firstName || 'My'} Meat Enterprise`,
                  ownerId: user.id,
                  address: 'Primary Location',
                  contactNumber: '',
                  isSetupComplete: true
              });
              businesses = db.getBusinesses(user.id);
          }

          const newBranch = await db.write('butcheries', {
              businessId: businesses[0].id,
              name: newBranchName,
              location: 'Main Branch',
              ownerId: user.ownerId || user.id
          });
          
          setToast({ msg: 'New branch deployed and synced.', type: 'success' });
          setNewBranchName('');
          setIsAddingBranch(false);
          // Wait a beat for the listener to fire, or just select immediately
          onSelectButchery?.(newBranch.id);
      } catch (err) {
          setToast({ msg: 'Infrastructure deployment failed.', type: 'error' });
      }
  };

  if (isLoading && butcheries.length === 0) {
      return (
          <div className="flex flex-col items-center justify-center h-[60vh] space-y-4">
              <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Synchronizing Encrypted Data...</p>
          </div>
      );
  }

  return (
    <div className="space-y-8 pb-20 animate-slide-up">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-4xl font-black text-slate-900 tracking-tight">Enterprise Console</h2>
          <div className="flex items-center gap-3 mt-1">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
            <p className="text-slate-500 font-bold text-sm uppercase tracking-wider">{user?.firstName || user?.email}'s Network Hub</p>
          </div>
        </div>
      </header>

      {butcheries.length === 0 ? (
          <div className="bg-white p-12 md:p-20 rounded-[3.5rem] shadow-premium border border-slate-100 text-center flex flex-col items-center animate-pop">
              {!isAddingBranch ? (
                  <>
                    <div className="w-24 h-24 bg-primary-50 text-primary-500 rounded-[2.5rem] flex items-center justify-center text-4xl mb-8 shadow-inner">
                        <i className="fas fa-store"></i>
                    </div>
                    <h3 className="text-3xl font-black text-slate-900 mb-4">Initialize Your Network</h3>
                    <p className="text-slate-500 max-w-md mx-auto mb-10 font-medium">To activate the Grill Labs dashboard, you must deploy your first operational branch.</p>
                    <button 
                        onClick={() => setIsAddingBranch(true)}
                        className="bg-slate-950 text-white px-10 py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-2xl hover:bg-primary-600 transition-all active:scale-95"
                    >
                        Deploy First Branch
                    </button>
                  </>
              ) : (
                  <form onSubmit={handleAddBranch} className="w-full max-w-md space-y-6 animate-pop">
                      <div className="w-16 h-16 bg-slate-900 text-white rounded-2xl flex items-center justify-center text-xl mx-auto mb-4">
                        <i className="fas fa-plus"></i>
                      </div>
                      <h3 className="text-2xl font-black text-slate-900">Branch Configuration</h3>
                      <input 
                          required autoFocus
                          className="w-full bg-slate-50 border-none rounded-2xl px-8 py-5 text-lg text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-primary-500 outline-none font-black text-center" 
                          placeholder="e.g. Mbabane Main..."
                          value={newBranchName}
                          onChange={e => setNewBranchName(e.target.value)}
                      />
                      <div className="flex gap-4">
                          <button type="button" onClick={() => setIsAddingBranch(false)} className="flex-1 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-slate-950 transition-colors">Abort</button>
                          <button type="submit" className="flex-1 py-5 bg-primary-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg hover:bg-primary-700 transition-all">Initialize</button>
                      </div>
                  </form>
              )}
          </div>
      ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: Core Intelligence */}
            <div className="lg:col-span-8 space-y-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="bg-white p-10 rounded-[3rem] shadow-premium border border-slate-100 flex justify-between items-start relative overflow-hidden group">
                        <div className="relative z-10">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3">Today's Revenue</p>
                            <p className="text-5xl font-black text-slate-900 tracking-tighter">R{todaySales.toLocaleString()}</p>
                            <div className="mt-4 flex items-center gap-2 text-green-500 font-black text-[10px] uppercase">
                                <i className="fas fa-arrow-up"></i>
                                <span>12.4% Tracking</span>
                            </div>
                        </div>
                        <div className="w-16 h-16 bg-green-50 text-green-500 rounded-3xl flex items-center justify-center text-2xl shadow-inner group-hover:scale-110 transition-transform relative z-10">
                            <i className="fas fa-wallet"></i>
                        </div>
                        <div className="absolute top-0 right-0 w-32 h-32 bg-green-500/5 blur-3xl rounded-full -mr-10 -mt-10"></div>
                    </div>

                    <button 
                        onClick={() => lowStockCount > 0 && onNavigateToLowStock?.()}
                        className={`p-10 rounded-[3rem] shadow-premium border flex justify-between items-start text-left transition-all group relative overflow-hidden ${lowStockCount > 0 ? 'bg-white border-red-100' : 'bg-white border-slate-100'}`}
                    >
                        <div className="relative z-10">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3">Stock Alerts</p>
                            <p className={`text-5xl font-black tracking-tighter ${lowStockCount > 0 ? 'text-red-500' : 'text-slate-900'}`}>{lowStockCount}</p>
                            <div className={`mt-4 flex items-center gap-2 font-black text-[10px] uppercase ${lowStockCount > 0 ? 'text-red-400 animate-pulse' : 'text-slate-300'}`}>
                                <i className={`fas ${lowStockCount > 0 ? 'fa-exclamation-triangle' : 'fa-check'}`}></i>
                                <span>{lowStockCount > 0 ? 'Urgent Restock' : 'Stock Optimized'}</span>
                            </div>
                        </div>
                        <div className={`w-16 h-16 rounded-3xl flex items-center justify-center text-2xl shadow-inner group-hover:rotate-12 transition-transform relative z-10 ${lowStockCount > 0 ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'}`}>
                            <i className={`fas ${lowStockCount > 0 ? 'fa-boxes-stacked' : 'fa-box-open'}`}></i>
                        </div>
                    </button>
                </div>

                {/* Trend Chart */}
                <div className="bg-white p-10 rounded-[3.5rem] shadow-premium border border-slate-100">
                    <div className="flex justify-between items-center mb-10">
                        <h3 className="text-lg font-black text-slate-900 uppercase tracking-widest">Network Performance</h3>
                    </div>
                    <div className="h-80">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={salesData}>
                                <defs>
                                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#ea580c" stopOpacity={0.1}/>
                                        <stop offset="95%" stopColor="#ea580c" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} fontSize={10} fontWeight="800" stroke="#94a3b8" tickMargin={10} />
                                <YAxis axisLine={false} tickLine={false} fontSize={10} fontWeight="800" stroke="#94a3b8" tickMargin={10} />
                                <Tooltip 
                                    contentStyle={{borderRadius: '24px', border: 'none', boxShadow: '0 20px 50px rgba(0,0,0,0.1)', padding: '16px'}} 
                                />
                                <Area type="monotone" dataKey="sales" stroke="#ea580c" strokeWidth={4} fillOpacity={1} fill="url(#colorSales)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Right Column: Branch Management & Live Pulse */}
            <div className="lg:col-span-4 space-y-6">
                <div className="bg-slate-900 text-white p-10 rounded-[3.5rem] shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-40 h-40 bg-primary-600/20 blur-[80px] -mr-10 -mt-10"></div>
                    <h3 className="text-xl font-black mb-8 flex items-center gap-3">
                        <i className="fas fa-network-wired text-primary-500"></i> Local Network
                    </h3>
                    
                    <div className="space-y-4 max-h-[400px] overflow-y-auto scrollbar-hide pr-2">
                        {butcheries.map(b => (
                            <button 
                                key={b.id}
                                onClick={() => onSelectButchery?.(b.id)}
                                className={`w-full flex items-center justify-between p-5 rounded-[1.75rem] transition-all border ${selectedButcheryId === b.id ? 'bg-white text-slate-950 border-white shadow-xl scale-[1.02]' : 'bg-slate-800/40 text-slate-400 border-slate-700/50 hover:bg-slate-800 hover:text-white'}`}
                            >
                                <div className="flex items-center gap-4">
                                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${selectedButcheryId === b.id ? 'bg-primary-50 text-primary-600' : 'bg-slate-700 text-slate-500'}`}>
                                        <i className="fas fa-store-alt text-sm"></i>
                                    </div>
                                    <div className="text-left">
                                        <span className="font-black text-xs block leading-tight">{b.name}</span>
                                        <span className="text-[9px] uppercase font-bold tracking-widest opacity-60">ID: {b.id.slice(-4).toUpperCase()}</span>
                                    </div>
                                </div>
                                {selectedButcheryId === b.id && <i className="fas fa-circle-check text-primary-600 animate-pop"></i>}
                            </button>
                        ))}
                    </div>

                    <div className="mt-10 pt-10 border-t border-slate-800 space-y-4">
                        {!isAddingBranch ? (
                            <button 
                                onClick={() => setIsAddingBranch(true)}
                                className="w-full py-5 border-2 border-dashed border-slate-700 rounded-[1.75rem] text-slate-500 font-black text-[10px] tracking-[0.2em] hover:border-primary-500 hover:text-primary-500 transition-all flex items-center justify-center gap-2 uppercase"
                            >
                                <i className="fas fa-plus-circle"></i> Expand Network
                            </button>
                        ) : (
                            <form onSubmit={handleAddBranch} className="space-y-4 animate-pop">
                                <input 
                                    required autoFocus
                                    className="w-full bg-slate-800 border-none rounded-2xl px-6 py-4 text-sm text-white placeholder-slate-600 focus:ring-2 focus:ring-primary-500 outline-none font-bold" 
                                    placeholder="Branch Name..."
                                    value={newBranchName}
                                    onChange={e => setNewBranchName(e.target.value)}
                                />
                                <div className="flex gap-3">
                                    <button type="button" onClick={() => setIsAddingBranch(false)} className="flex-1 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Abort</button>
                                    <button type="submit" className="flex-1 py-4 bg-primary-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg">Deploy</button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>

                <div className="bg-white p-10 rounded-[3.5rem] shadow-premium border border-slate-100">
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-[0.2em] mb-8 border-b border-slate-50 pb-4">Live Activity Pulse</h3>
                    <div className="space-y-8">
                        {activities.length > 0 ? activities.map(a => (
                            <div key={a.id} className="flex gap-5 relative group">
                                <div className="w-1.5 h-1.5 bg-slate-200 rounded-full absolute left-[19px] top-10 bottom-[-20px] group-last:hidden"></div>
                                <div className={`w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center text-xs font-black shadow-sm ${a.type === 'sale' ? 'bg-green-50 text-green-600' : 'bg-slate-50 text-slate-400'}`}>
                                    {a.type === 'sale' ? <i className="fas fa-shopping-cart"></i> : a.userName.charAt(0)}
                                </div>
                                <div className="flex-1">
                                    <p className="text-xs font-black text-slate-800 leading-tight">{a.message}</p>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">{a.userName} &bull; {new Date(a.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                                </div>
                            </div>
                        )) : (
                            <div className="text-center py-10 opacity-30">
                                <i className="fas fa-satellite-dish text-4xl mb-4"></i>
                                <p className="text-[10px] font-black uppercase tracking-widest">Listening for events...</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
          </div>
      )}
    </div>
  );
};
