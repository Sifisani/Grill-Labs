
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
    if (activities.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                <i className="fas fa-stream text-4xl mb-3 opacity-20"></i>
                <p className="text-sm font-medium">No recent activity</p>
            </div>
        );
    }

    const getIcon = (type: string) => {
        switch(type) {
            case 'sale': return { icon: 'fa-shopping-cart', color: 'bg-green-100 text-green-600', border: 'border-green-200' };
            case 'stock': return { icon: 'fa-box', color: 'bg-blue-100 text-blue-600', border: 'border-blue-200' };
            case 'price': return { icon: 'fa-tags', color: 'bg-amber-100 text-amber-600', border: 'border-amber-200' };
            case 'admin': return { icon: 'fa-user-shield', color: 'bg-purple-100 text-purple-600', border: 'border-purple-200' };
            default: return { icon: 'fa-info-circle', color: 'bg-gray-100 text-gray-600', border: 'border-gray-200' };
        }
    };

    const formatTime = (ts: string) => {
        const date = new Date(ts);
        const now = new Date();
        const diff = (now.getTime() - date.getTime()) / 1000;
        if (diff < 60) return 'Just now';
        if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
        if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
        return date.toLocaleDateString();
    };

    return (
        <div className="space-y-6 relative before:absolute before:left-[17px] before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-100">
            {activities.map((activity, idx) => {
                const style = getIcon(activity.type);
                return (
                    <div key={activity.id} className="relative pl-10 animate-[slideUp_0.3s_ease-out]" style={{ animationDelay: `${idx * 50}ms` }}>
                        <div className={`absolute left-0 top-0 w-9 h-9 rounded-full border-4 border-white shadow-sm flex items-center justify-center z-10 ${style.color}`}>
                            <i className={`fas ${style.icon} text-[10px]`}></i>
                        </div>
                        <div className="flex flex-col">
                            <p className="text-sm font-medium text-gray-800 leading-snug">
                                {activity.message}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                                <span className="text-[10px] font-bold text-primary-600 uppercase tracking-tight">{activity.userName}</span>
                                <span className="text-[10px] text-gray-400">•</span>
                                <span className="text-[10px] text-gray-400 font-medium">{formatTime(activity.timestamp)}</span>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

const SetupInterceptor = ({ business, onComplete }: { business: Business, onComplete: (data: any) => void }) => {
    const [step, setStep] = useState(1);
    const [butcheryName, setButcheryName] = useState('Main Branch');
    const [costingMethod, setCostingMethod] = useState<CostingMethod>('AVCO');
    const [hours, setHours] = useState<TradingHourConfig[]>(db.getDefaultTradingHours());

    const updateHour = (index: number, field: string, val: any) => {
        const newHours = [...hours];
        (newHours[index] as any)[field] = val;
        setHours(newHours);
    };

    return (
        <div className="fixed inset-0 bg-gray-900/90 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden animate-pop">
                <div className="bg-primary-600 p-8 text-white text-center">
                    <h2 className="text-2xl font-bold mb-2">Welcome to Grill Labs, {business.name}!</h2>
                    <p className="text-primary-100 text-sm">Let's configure your butchery operations.</p>
                </div>
                <div className="p-8">
                    {step === 1 && (
                        <div className="space-y-6 animate-[fadeIn_0.3s]">
                             <div>
                                 <label className="block text-xs font-bold text-gray-500 uppercase mb-1">First Branch Name</label>
                                 <input value={butcheryName} onChange={e => setButcheryName(e.target.value)} className="w-full border-b-2 border-gray-200 focus:border-primary-500 outline-none py-2 text-xl font-bold text-gray-800 bg-transparent transition-colors" />
                             </div>
                             <div>
                                 <label className="block text-xs font-bold text-gray-500 uppercase mb-3">Costing Strategy</label>
                                 <div className="grid grid-cols-2 gap-4">
                                     <button onClick={() => setCostingMethod('AVCO')} className={`p-4 rounded-xl border-2 text-left transition-all ${costingMethod === 'AVCO' ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-200' : 'border-gray-200 hover:border-gray-300'}`}>
                                         <div className="font-bold text-gray-900 mb-1">AVCO</div>
                                         <div className="text-xs text-gray-500">Weighted Average. Best for mixed cuts.</div>
                                     </button>
                                     <button onClick={() => setCostingMethod('FIFO')} className={`p-4 rounded-xl border-2 text-left transition-all ${costingMethod === 'FIFO' ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-200' : 'border-gray-200 hover:border-gray-300'}`}>
                                         <div className="font-bold text-gray-900 mb-1">FIFO</div>
                                         <div className="text-xs text-gray-500">First-In First-Out. Best for batch tracking.</div>
                                     </button>
                                 </div>
                             </div>
                             <button onClick={() => setStep(2)} className="w-full bg-gray-900 text-white py-3 rounded-xl font-bold hover:bg-gray-800 transition-all">Next: Trading Hours</button>
                        </div>
                    )}
                    {step === 2 && (
                        <div className="space-y-4 animate-[fadeIn_0.3s]">
                            <h3 className="font-bold text-gray-900">Set Trading Hours</h3>
                            <div className="bg-gray-50 rounded-xl p-4 max-h-60 overflow-y-auto custom-scrollbar space-y-2">
                                {hours.map((h, i) => (
                                    <div key={h.day} className="flex items-center gap-2 text-sm">
                                        <div className="w-24 font-medium text-gray-700">{h.day}</div>
                                        <input type="checkbox" checked={h.isOpen} onChange={e => updateHour(i, 'isOpen', e.target.checked)} />
                                        <input type="time" disabled={!h.isOpen} value={h.openTime} onChange={e => updateHour(i, 'openTime', e.target.value)} className="border rounded px-1 disabled:opacity-50" />
                                        <span>-</span>
                                        <input type="time" disabled={!h.isOpen} value={h.closeTime} onChange={e => updateHour(i, 'closeTime', e.target.value)} className="border rounded px-1 disabled:opacity-50" />
                                    </div>
                                ))}
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button onClick={() => setStep(1)} className="px-6 py-3 border border-gray-300 rounded-xl font-bold text-gray-600">Back</button>
                                <button onClick={() => onComplete({ butcheryName, costingMethod, tradingHours: hours })} className="flex-1 bg-primary-600 text-white py-3 rounded-xl font-bold hover:bg-primary-700 shadow-lg shadow-primary-500/30">Launch Dashboard</button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export const Dashboard: React.FC<DashboardProps> = ({ selectedButcheryId }) => {
  const { user, completeSetup } = useContext(AuthContext);
  const [currentBusiness, setCurrentBusiness] = useState<Business | undefined>(undefined);
  const [lowStockItems, setLowStockItems] = useState<InventoryItem[]>([]);
  const [activities, setActivities] = useState<SystemActivity[]>([]);
  const [salesData, setSalesData] = useState<{ date: string; sales: number }[]>([]);
  const [todaySales, setTodaySales] = useState(0);
  const [tradingStatus, setTradingStatus] = useState<{ status: string; message: string; startTime?: string } | null>(null);
  const [toast, setToast] = useState<{ msg: string, type: 'success' | 'error' } | null>(null);
  const [chartRange, setChartRange] = useState<'week' | 'month'>('week');

  useEffect(() => {
    if (!user) return;
    const loadData = () => {
      const bizList = db.getBusinesses(user.id);
      let foundBiz: Business | undefined = undefined;
      
      if (selectedButcheryId) {
        const butchery = db.getButcheryById(selectedButcheryId);
        if (butchery) foundBiz = db.getBusinessById(butchery.businessId);
        setTradingStatus(db.getTradingStatus(selectedButcheryId));
        setActivities(db.getActivities(selectedButcheryId));
      }
      
      if (!foundBiz && bizList.length > 0) foundBiz = bizList[0];
      setCurrentBusiness(foundBiz);

      if (selectedButcheryId) {
        const now = new Date();
        const startDate = new Date();
        const days = chartRange === 'week' ? 7 : 30;
        startDate.setDate(now.getDate() - (days - 1));
        startDate.setHours(0, 0, 0, 0);

        const sales = db.getSales(selectedButcheryId, startDate.toISOString());
        
        // Prepare chart categories based on the range
        const salesByDate = new Map<string, number>();
        const categories: string[] = [];
        
        for (let i = 0; i < days; i++) {
          const d = new Date(startDate);
          d.setDate(d.getDate() + i);
          const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          salesByDate.set(label, 0);
          categories.push(label);
        }

        let todayTotal = 0;
        const todayIso = new Date().toISOString().split('T')[0];
        
        sales.forEach(sale => {
          const saleDate = new Date(sale.timestamp);
          const saleIso = sale.timestamp.split('T')[0];
          const label = saleDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          
          if (salesByDate.has(label)) {
              salesByDate.set(label, (salesByDate.get(label) || 0) + sale.totalAmount);
          }
          if (saleIso === todayIso) {
              todayTotal += sale.totalAmount;
          }
        });

        setTodaySales(todayTotal);
        setSalesData(categories.map(date => ({ date, sales: salesByDate.get(date) || 0 })));
        
        const inventory = db.getInventory(selectedButcheryId);
        setLowStockItems(inventory.filter(i => i.currentStockLevel <= i.minStockLevel));
      }
    };
    
    loadData();
    const unsubscribe = db.subscribe(loadData);
    return unsubscribe;
  }, [user, selectedButcheryId, chartRange]);

  const handleSetupComplete = async (data: any) => {
      if (!currentBusiness) return;
      await completeSetup(currentBusiness.id, data);
      window.location.reload();
  };

  if (currentBusiness && currentBusiness.isSetupComplete === false) {
      return <SetupInterceptor business={currentBusiness} onComplete={handleSetupComplete} />;
  }

  return (
    <div className="space-y-8 pb-12">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className="flex justify-between items-end">
        <div className="animate-pop">
          <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
          <p className="text-gray-500">Real-time status of {currentBusiness?.name || 'your butchery'}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 card-interactive">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Today's Sales</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">R{todaySales.toFixed(2)}</p>
          <div className="mt-4 flex items-center gap-2 text-xs font-medium text-green-600">
             <i className="fas fa-arrow-up"></i>
             <span>Sales active</span>
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 card-interactive">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Stock Health</p>
          <p className={`text-3xl font-bold mt-1 ${lowStockItems.length > 0 ? 'text-red-600' : 'text-gray-900'}`}>{lowStockItems.length === 0 ? 'Optimal' : `${lowStockItems.length} Low`}</p>
          <div className={`mt-4 flex items-center gap-2 text-xs font-medium ${lowStockItems.length > 0 ? 'text-red-600' : 'text-green-600'}`}>
             <i className={`fas ${lowStockItems.length > 0 ? 'fa-exclamation-triangle' : 'fa-check-circle'}`}></i>
             <span>{lowStockItems.length === 0 ? 'No alerts' : 'Immediate action required'}</span>
          </div>
        </div>
        <div className={`p-6 rounded-xl border shadow-sm card-interactive flex flex-col justify-between ${tradingStatus?.status === 'open' ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Status</p>
          <p className={`text-xl font-bold uppercase mt-1 ${tradingStatus?.status === 'open' ? 'text-green-700' : 'text-red-700'}`}>{tradingStatus?.status || 'Closed'}</p>
          <p className="text-xs text-gray-500 mt-4">{tradingStatus?.message}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-gray-100 card-interactive">
          <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-bold text-gray-900">Revenue Performance</h3>
              <div className="flex bg-gray-100 p-1 rounded-lg">
                  <button onClick={() => setChartRange('week')} className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${chartRange === 'week' ? 'bg-white shadow text-primary-600' : 'text-gray-500'}`}>Week</button>
                  <button onClick={() => setChartRange('month')} className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${chartRange === 'month' ? 'bg-white shadow text-primary-600' : 'text-gray-500'}`}>Month</button>
              </div>
          </div>
          <div className="h-80">
             <ResponsiveContainer width="100%" height="100%">
               <BarChart data={salesData}>
                 <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                 <XAxis dataKey="date" axisLine={false} tickLine={false} fontSize={10} fontWeight="600" tick={{fill: '#94a3b8'}} />
                 <YAxis axisLine={false} tickLine={false} fontSize={10} fontWeight="600" tick={{fill: '#94a3b8'}} />
                 <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'}} />
                 <Bar dataKey="sales" fill="#ea580c" radius={[6, 6, 0, 0]} barSize={chartRange === 'week' ? 40 : 12} />
               </BarChart>
             </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 card-interactive flex flex-col h-[500px]">
            <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-bold text-gray-900">Recent Activity</h3>
                <i className="fas fa-history text-gray-300"></i>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
                <ActivityFeed activities={activities} />
            </div>
            <button 
                onClick={() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })}
                className="w-full mt-4 py-2 text-xs font-bold text-gray-400 hover:text-primary-600 uppercase tracking-widest border-t border-gray-50 pt-4"
            >
                View full history
            </button>
        </div>
      </div>
    </div>
  );
};
