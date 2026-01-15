
import React, { useEffect, useState, useContext } from 'react';
import { db } from '../services/db';
import { AuthContext } from '../services/AuthContext';
import { InventoryItem, Business, Butchery, TradingHourConfig, SystemActivity } from '../types';
import { Toast } from '../components/Toast';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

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

  useEffect(() => {
    const load = () => {
      if (!user) return;
      const list = db.getAllButcheriesForUser(user);
      setButcheries(list);

      // Auto-select if none selected (Autoload logic)
      if (!selectedButcheryId && list.length > 0) {
          const main = list.find((b:any) => b.isMain) || list[0];
          onSelectButchery?.(main.id);
      }

      if (selectedButcheryId) {
          const sales = db.getSales(selectedButcheryId);
          const todayStr = new Date().toISOString().split('T')[0];
          const total = sales.filter(s => s.timestamp.startsWith(todayStr)).reduce((acc, s) => acc + s.totalAmount, 0);
          setTodaySales(total);

          const inv = db.getInventory(selectedButcheryId);
          setLowStockCount(inv.filter(i => i.currentStockLevel <= i.minStockLevel).length);
          setActivities(db.getActivities(selectedButcheryId, 10));

          // Mock Chart Data
          setSalesData([
              { name: 'Mon', sales: 400 }, { name: 'Tue', sales: 600 }, { name: 'Wed', sales: 500 },
              { name: 'Thu', sales: 800 }, { name: 'Fri', sales: 1200 }, { name: 'Sat', sales: 1500 }, { name: 'Sun', sales: 900 }
          ]);
      }
    };
    load();
    return db.subscribe(load);
  }, [user, selectedButcheryId]);

  const handleAddBranch = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newBranchName.trim()) return;
      const businesses = db.getBusinesses(user!.id);
      if (businesses.length === 0) return;

      await db.write('butcheries', {
          businessId: businesses[0].id,
          name: newBranchName,
          location: 'Sub Branch'
      });
      setToast({ msg: 'New sub-branch added!', type: 'success' });
      setNewBranchName('');
      setIsAddingBranch(false);
  };

  return (
    <div className="space-y-8 pb-20">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Enterprise Console</h2>
          <p className="text-slate-500 font-medium capitalize">{user?.firstName || user?.email}'s Network</p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Stats & Reports */}
        <div className="lg:col-span-8 space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="bg-white p-8 rounded-[2.5rem] shadow-premium border border-slate-100 flex justify-between items-center group">
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Today's Branch Revenue</p>
                        <p className="text-4xl font-black text-slate-900">R{todaySales.toLocaleString()}</p>
                    </div>
                    <div className="w-14 h-14 bg-green-50 text-green-500 rounded-2xl flex items-center justify-center text-xl shadow-inner group-hover:scale-110 transition-transform">
                        <i className="fas fa-chart-line"></i>
                    </div>
                </div>
                <button 
                    onClick={() => lowStockCount > 0 && onNavigateToLowStock?.()}
                    className="bg-white p-8 rounded-[2.5rem] shadow-premium border border-slate-100 flex justify-between items-center text-left hover:border-red-200 transition-all group"
                >
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Inventory Vulnerability</p>
                        <p className={`text-4xl font-black ${lowStockCount > 0 ? 'text-red-500' : 'text-slate-900'}`}>{lowStockCount} Alerts</p>
                    </div>
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl shadow-inner group-hover:rotate-12 transition-transform ${lowStockCount > 0 ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'}`}>
                        <i className={`fas ${lowStockCount > 0 ? 'fa-exclamation-triangle' : 'fa-check-circle'}`}></i>
                    </div>
                </button>
            </div>

            <div className="bg-white p-10 rounded-[2.5rem] shadow-premium border border-slate-100">
                <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={salesData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} fontSize={10} fontWeight="800" />
                            <YAxis axisLine={false} tickLine={false} fontSize={10} fontWeight="800" />
                            <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '20px', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.1)'}} />
                            <Bar dataKey="sales" fill="#ea580c" radius={[10, 10, 0, 0]} barSize={40} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>

        {/* Right Column: Branch Management & Control */}
        <div className="lg:col-span-4 space-y-6">
            <div className="bg-slate-900 text-white p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary-600/20 blur-[80px] -mr-10 -mt-10"></div>
                <h3 className="text-xl font-black mb-6 flex items-center gap-3">
                    <i className="fas fa-store-alt text-primary-500"></i> Branch Network
                </h3>
                
                <div className="space-y-3">
                    {butcheries.map(b => (
                        <button 
                            key={b.id}
                            onClick={() => onSelectButchery?.(b.id)}
                            className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all border ${selectedButcheryId === b.id ? 'bg-white text-slate-950 border-white shadow-xl scale-[1.02]' : 'bg-slate-800/50 text-slate-400 border-slate-700 hover:bg-slate-800'}`}
                        >
                            <div className="flex items-center gap-3">
                                <i className={`fas fa-map-marker-alt ${selectedButcheryId === b.id ? 'text-primary-600' : 'text-slate-600'}`}></i>
                                <span className="font-bold text-sm truncate max-w-[150px]">{b.name}</span>
                            </div>
                            {(b as any).isMain && <span className="text-[8px] font-black uppercase bg-primary-600 text-white px-2 py-1 rounded-lg">Primary</span>}
                            {selectedButcheryId === b.id && <i className="fas fa-check-circle text-primary-600"></i>}
                        </button>
                    ))}
                </div>

                <div className="mt-8 pt-8 border-t border-slate-800 space-y-4">
                    {!isAddingBranch ? (
                        <button 
                            onClick={() => setIsAddingBranch(true)}
                            className="w-full py-4 border-2 border-dashed border-slate-700 rounded-2xl text-slate-500 font-bold hover:border-primary-500 hover:text-primary-500 transition-all flex items-center justify-center gap-2"
                        >
                            <i className="fas fa-plus"></i> ADD SUB-BRANCH
                        </button>
                    ) : (
                        <form onSubmit={handleAddBranch} className="space-y-3 animate-pop">
                            <input 
                                required autoFocus
                                className="w-full bg-slate-800 border-none rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:ring-2 focus:ring-primary-500" 
                                placeholder="Branch Name..."
                                value={newBranchName}
                                onChange={e => setNewBranchName(e.target.value)}
                            />
                            <div className="flex gap-2">
                                <button type="button" onClick={() => setIsAddingBranch(false)} className="flex-1 py-3 text-xs font-bold text-slate-500">Cancel</button>
                                <button type="submit" className="flex-1 py-3 bg-primary-600 text-white rounded-xl text-xs font-black shadow-lg">CREATE</button>
                            </div>
                        </form>
                    )}
                </div>
            </div>

            <div className="bg-white p-8 rounded-[2.5rem] shadow-premium border border-slate-100">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-6">Recent Logins</h3>
                <div className="space-y-6">
                    {activities.filter(a => a.type === 'user').map(a => (
                        <div key={a.id} className="flex gap-4">
                            <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-[10px] text-slate-400 font-black">{a.userName.charAt(0)}</div>
                            <div>
                                <p className="text-xs font-bold text-slate-800">{a.userName}</p>
                                <p className="text-[10px] text-slate-400 font-medium">{new Date(a.timestamp).toLocaleTimeString()}</p>
                            </div>
                        </div>
                    ))}
                    {activities.filter(a => a.type === 'user').length === 0 && (
                        <p className="text-xs text-slate-400 font-medium">No recent staff activity.</p>
                    )}
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};
