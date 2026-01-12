
import React, { useEffect, useState, useContext } from 'react';
import { db } from '../services/db';
import { AuthContext } from '../services/AuthContext';
import { InventoryItem, Business, TradingHourConfig, CostingMethod, SystemActivity } from '../types';
import { Toast } from '../components/Toast';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface DashboardProps {
  selectedButcheryId: string;
}

const ActivityFeed = ({ activities }: { activities: SystemActivity[] }) => {
    if (activities.length === 0) return <div className="text-center py-20 text-slate-400 text-sm font-medium">No system events logged today.</div>;
    return (
        <div className="space-y-8 relative before:absolute before:left-[17px] before:top-2 before:bottom-2 before:w-px before:bg-slate-100">
            {activities.map((a, idx) => (
                <div key={a.id} className="relative pl-12 group animate-slide-up" style={{ animationDelay: `${idx * 40}ms` }}>
                    <div className={`absolute left-0 top-0 w-9 h-9 rounded-xl border-4 border-white shadow-premium flex items-center justify-center z-10 transition-transform group-hover:scale-110 ${
                        a.type === 'sale' ? 'bg-green-500 text-white' : 
                        a.type === 'stock' ? 'bg-blue-500 text-white' : 
                        'bg-slate-800 text-white'
                    }`}>
                        <i className={`fas ${a.type === 'sale' ? 'fa-shopping-cart' : 'fa-box'} text-[10px]`}></i>
                    </div>
                    <div>
                        <p className="text-sm font-bold text-slate-800 leading-tight mb-1">{a.message}</p>
                        <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            <span className="text-primary-600">{a.userName}</span>
                            <span className="opacity-30">•</span>
                            <span>{new Date(a.timestamp).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};

export const Dashboard: React.FC<DashboardProps> = ({ selectedButcheryId }) => {
  const { user } = useContext(AuthContext);
  const [currentBusiness, setCurrentBusiness] = useState<Business | undefined>();
  const [lowStockCount, setLowStockCount] = useState(0);
  const [activities, setActivities] = useState<SystemActivity[]>([]);
  const [salesData, setSalesData] = useState<any[]>([]);
  const [todaySales, setTodaySales] = useState(0);
  const [status, setStatus] = useState<any>(null);

  useEffect(() => {
    const load = () => {
      if (!user || !selectedButcheryId) return;
      const b = db.getButcheryById(selectedButcheryId);
      if (b) setCurrentBusiness(db.getBusinessById(b.businessId));
      
      setStatus(db.getTradingStatus(selectedButcheryId));
      setActivities(db.getActivities(selectedButcheryId));
      
      const inv = db.getInventory(selectedButcheryId);
      setLowStockCount(inv.filter(i => i.currentStockLevel <= i.minStockLevel).length);

      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 6);
      const sales = db.getSales(selectedButcheryId, startDate.toISOString());
      
      let dayTotal = 0;
      const todayStr = new Date().toISOString().split('T')[0];
      sales.forEach(s => { if(s.timestamp.startsWith(todayStr)) dayTotal += s.totalAmount; });
      setTodaySales(dayTotal);

      // Simple Chart Prep
      const chart = [];
      for(let i=0; i<7; i++) {
        const d = new Date(startDate); d.setDate(d.getDate() + i);
        const label = d.toLocaleDateString('en-US', {weekday:'short'});
        const total = sales.filter(s => s.timestamp.startsWith(d.toISOString().split('T')[0])).reduce((acc, s) => acc + s.totalAmount, 0);
        chart.push({ name: label, sales: total });
      }
      setSalesData(chart);
    };
    load();
    return db.subscribe(load);
  }, [user, selectedButcheryId]);

  return (
    <div className="space-y-10 pb-10">
      <header className="flex justify-between items-end animate-slide-up">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Intelligence Hub</h2>
          <p className="text-slate-500 font-medium">{currentBusiness?.name || 'Monitoring branch activity...'}</p>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="bg-white p-8 rounded-[2rem] shadow-premium card-premium group overflow-hidden relative">
          <div className="absolute -right-6 -top-6 w-24 h-24 bg-green-500/5 rounded-full group-hover:scale-150 transition-transform duration-700"></div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Today's Revenue</p>
          <p className="text-4xl font-black text-slate-900">R{todaySales.toLocaleString()}</p>
          <div className="mt-6 flex items-center gap-2 text-xs font-bold text-green-600 bg-green-50 px-3 py-1.5 rounded-full w-fit">
             <i className="fas fa-chart-line"></i>
             <span>Live Performance</span>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2rem] shadow-premium card-premium group relative">
          <div className="absolute -right-6 -top-6 w-24 h-24 bg-red-500/5 rounded-full group-hover:scale-150 transition-transform duration-700"></div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Stock Vulnerability</p>
          <p className={`text-4xl font-black ${lowStockCount > 0 ? 'text-red-500' : 'text-slate-900'}`}>{lowStockCount} Alerts</p>
          <div className={`mt-6 flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-full w-fit ${lowStockCount > 0 ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'}`}>
             <i className={`fas ${lowStockCount > 0 ? 'fa-warning' : 'fa-check-circle'}`}></i>
             <span>{lowStockCount > 0 ? 'Action Required' : 'Inventory Optimal'}</span>
          </div>
        </div>

        <div className={`p-8 rounded-[2rem] shadow-premium card-premium relative ${status?.status === 'open' ? 'bg-gradient-to-br from-primary-600 to-orange-500 text-white' : 'bg-slate-900 text-white'}`}>
          <p className="text-[10px] font-black text-white/60 uppercase tracking-widest mb-2">Terminal Status</p>
          <p className="text-3xl font-black uppercase">{status?.status || 'Closed'}</p>
          <p className="text-sm font-medium mt-6 text-white/80">{status?.message}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-8 bg-white p-10 rounded-[2.5rem] shadow-premium border border-slate-100">
          <div className="flex justify-between items-center mb-12">
              <h3 className="text-xl font-black text-slate-900 tracking-tight">Revenue Trajectory</h3>
              <div className="flex bg-slate-100 p-1.5 rounded-2xl">
                  <button className="px-5 py-2 text-xs font-black rounded-xl bg-white shadow-sm text-primary-600">Last 7 Days</button>
              </div>
          </div>
          <div className="h-[350px]">
             <ResponsiveContainer width="100%" height="100%">
               <BarChart data={salesData}>
                 <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                 <XAxis dataKey="name" axisLine={false} tickLine={false} fontSize={10} fontWeight="800" tick={{fill: '#94a3b8'}} dy={10} />
                 <YAxis axisLine={false} tickLine={false} fontSize={10} fontWeight="800" tick={{fill: '#94a3b8'}} dx={-10} />
                 <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '24px', border: 'none', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.1)'}} />
                 <Bar dataKey="sales" fill="#ea580c" radius={[12, 12, 0, 0]} barSize={40} />
               </BarChart>
             </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white p-10 rounded-[2.5rem] shadow-premium border border-slate-100 flex flex-col max-h-[550px]">
            <div className="flex justify-between items-center mb-10">
                <h3 className="text-xl font-black text-slate-900 tracking-tight">Activity Audit</h3>
                <span className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 text-xs"><i className="fas fa-history"></i></span>
            </div>
            <div className="flex-1 overflow-y-auto scrollbar-hide">
                <ActivityFeed activities={activities} />
            </div>
            <button className="w-full mt-8 py-4 text-xs font-black text-slate-400 hover:text-primary-600 uppercase tracking-widest border-t border-slate-50 transition-colors">
                View Full Audit Log
            </button>
        </div>
      </div>
    </div>
  );
};
