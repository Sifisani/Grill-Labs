import React, { useEffect, useState, useContext, useMemo } from 'react';
import { db } from '@infra/db';
import { canViewFinancials, isOwnerOrDeveloper } from '@core/domain/access';
import { categoryOf } from '@core/domain/audit';
import { useAuthStore } from '@infra/store/authStore';
import { Butchery, SystemActivity, Sale, Business } from '@core/domain/types';
import { Toast } from '../components/Toast';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { MarketPulse } from '../components/MarketPulse';

interface DashboardProps {
  selectedButcheryId: string;
  onNavigateToLowStock?: () => void;
  onSelectButchery?: (id: string) => void;
  onNavigateToSettings?: () => void;
  onNavigateToActivityAudit?: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ 
    selectedButcheryId, 
    onNavigateToLowStock, 
    onSelectButchery,
    onNavigateToSettings,
    onNavigateToActivityAudit
}) => {
  const { user } = useAuthStore();
  const [butcheries, setButcheries] = useState<Butchery[]>([]);
  const [parentBusiness, setParentBusiness] = useState<Business | null>(null);
  const [sales, setSales] = useState<Sale[]>([]);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [activities, setActivities] = useState<SystemActivity[]>([]);
  
  // Branch Creation State
  const [isAddingBranch, setIsAddingBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchLocation, setNewBranchLocation] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [toast, setToast] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!user) return;
      setIsLoading(true);
      
      const list = db.getAllButcheriesForUser(user);
      setButcheries(list);

      const rootOwnerId = user.ownerId || user.id;
      const businesses = db.getBusinesses(rootOwnerId);
      
      if (businesses.length > 0) {
          setParentBusiness(businesses[0]);
      } else {
          console.warn("Dashboard: No parent business found for ID:", rootOwnerId);
      }

      if (selectedButcheryId) {
          const now = new Date();
          const s = await db.getSalesForMonth(selectedButcheryId, now.getFullYear(), now.getMonth());
          setSales(s);

          const inv = db.getInventory(selectedButcheryId);
          setLowStockCount(inv.filter(i => i.currentStock <= i.minStock).length);
          
          // Owners only: the live activity feed (sales, voids, stock changes, logins ...)
          const acts = isOwnerOrDeveloper(user) ? await db.getAuditFeed(selectedButcheryId, 8) : [];
          setActivities(acts);
      }
      setIsLoading(false);
    };
    load();
    const unsub = db.subscribe(load);
    return unsub;
  }, [user, selectedButcheryId]);

  // What this person may see: money figures need "View Analytics"; running the business is for owners.
  const showFinancials = canViewFinancials(user);
  const isOwner = isOwnerOrDeveloper(user);

  // --- Intelligence Computations ---
  const todayRevenue = useMemo(() => {
      // CTO FIX: Parse timestamps to local Date objects to avoid UTC string mismatch
      const todayStr = new Date().toDateString();
      return sales.filter(s => new Date(s.timestamp).toDateString() === todayStr)
                  .reduce((acc, s) => acc + s.totalAmount, 0);
  }, [sales]);

  const todaySaleCount = useMemo(() => {
      const todayStr = new Date().toDateString();
      return sales.filter(s => new Date(s.timestamp).toDateString() === todayStr).length;
  }, [sales]);

  const projectedMonth = useMemo(() => {
      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();
      const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
      const daysSoFar = now.getDate();
      
      // CTO FIX: Compare local month/year instead of UTC string prefix
      const monthSales = sales.filter(s => {
          const d = new Date(s.timestamp);
          return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      });
      const monthTotal = monthSales.reduce((acc, s) => acc + s.totalAmount, 0);
      
      if (daysSoFar === 0) return 0; // Should not happen, but safety first
      
      // Projection: (Average Daily Revenue so far) * Total Days in Month
      return (monthTotal / daysSoFar) * daysInMonth;
  }, [sales]);

  const hourlyPulse = useMemo(() => {
      const hours: Record<number, number> = {};
      
      // CTO FIX: Parse timestamps to local Date objects to avoid UTC string mismatch
      const todayStr = new Date().toDateString();
      const todaysSales = sales.filter(s => new Date(s.timestamp).toDateString() === todayStr);

      // Find the range of hours to display (default 6 AM to 8 PM, expand if needed)
      let minHour = 6;
      let maxHour = 20;

      todaysSales.forEach(s => {
          const h = new Date(s.timestamp).getHours();
          if (h < minHour) minHour = h;
          if (h > maxHour) maxHour = h;
      });

      // Initialize the dynamic range
      for (let i = minHour; i <= maxHour; i++) hours[i] = 0;

      todaysSales.forEach(s => {
          const h = new Date(s.timestamp).getHours();
          hours[h] += s.totalAmount;
      });
      
      return Object.entries(hours).map(([hour, val]) => ({ hour: `${hour}:00`, val }));
  }, [sales]);

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!newBranchName.trim()) {
        setToast({ msg: 'Branch name is required', type: 'warning' });
        return;
    }

    setIsSubmitting(true);
    try {
        const rootOwnerId = user.ownerId || user.id;

        // Auto-heal: If parent business doesn't exist, create it immediately
        let currentBusiness = parentBusiness;
        if (!currentBusiness) {
            const newBizPayload = {
                name: `${user.firstName || user.name || 'My'} Butchery Enterprise`,
                address: newBranchLocation || 'Headquarters',
                contactNumber: user.phoneNumber || '',
                ownerId: rootOwnerId
            };
            const createdBiz = await db.write('businesses', newBizPayload);
            currentBusiness = createdBiz as Business;
            setParentBusiness(currentBusiness);
            if (user.role === 'owner') {
                await db.updateUser(user.id, { businessId: currentBusiness.id });
            }
        }

        const newBranch: Omit<Butchery, 'id'> = {
            businessId: currentBusiness.id,
            name: newBranchName,
            location: newBranchLocation || 'Main Street',
            ownerId: rootOwnerId
        };

        const result = await db.write('butcheries', newBranch);
        setToast({ msg: 'New branch deployed successfully', type: 'success' });
        setIsAddingBranch(false);
        setNewBranchName('');
        setNewBranchLocation('');
        
        // Auto-select the newly created branch
        if (onSelectButchery && result.id) {
            onSelectButchery(result.id);
        }
    } catch (err) {
        console.error("Branch creation failed:", err);
        setToast({ msg: 'Failed to deploy branch. Try again.', type: 'error' });
    } finally {
        setIsSubmitting(false);
    }
  };

  // CTO Helper: Smart Timestamp Formatting
  const formatActivityTime = (isoString: string) => {
      const date = new Date(isoString);
      const now = new Date();
      const isToday = date.toDateString() === now.toDateString();
      const isYesterday = new Date(now.setDate(now.getDate() - 1)).toDateString() === date.toDateString();
      
      const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      
      if (isToday) return `Today, ${timeStr}`;
      if (isYesterday) return `Yesterday, ${timeStr}`;
      return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${timeStr}`;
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

      {/* CTO FEATURE: Onboarding Nudge - Financial Logic */}
      {isOwner && parentBusiness && !parentBusiness.costingMethod && (
          <div className="bg-amber-500 text-white p-8 rounded-[2rem] shadow-glow-orange flex flex-col md:flex-row items-center justify-between gap-6 animate-pop">
              <div className="flex items-center gap-6">
                  <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center text-2xl shrink-0">
                      <i className="fas fa-calculator"></i>
                  </div>
                  <div>
                      <h3 className="text-xl font-black uppercase tracking-wide">Action Required: Financial Logic</h3>
                      <p className="text-white/90 font-medium text-sm mt-1">
                          You haven't selected a Costing Method (FIFO/AVCO) yet. 
                          Your Gross Profit calculations will be disabled until this is configured.
                      </p>
                  </div>
              </div>
              <button 
                  onClick={onNavigateToSettings}
                  className="px-8 py-3 bg-white text-amber-600 rounded-xl font-black text-xs uppercase tracking-widest shadow-lg hover:bg-amber-50 transition-all whitespace-nowrap"
              >
                  Configure Now <i className="fas fa-arrow-right ml-2"></i>
              </button>
          </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Main Visual Intelligence */}
          <div className="lg:col-span-8 space-y-8">
              {!showFinancials && (
                  <div className="bg-white p-10 rounded-[3rem] shadow-premium border border-slate-100">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Stock Alerts</p>
                      <p className="text-5xl font-black text-slate-900 tracking-tighter">{lowStockCount}</p>
                      <p className="mt-2 text-slate-500 text-sm font-medium">item{lowStockCount === 1 ? '' : 's'} at or below minimum stock</p>
                      {lowStockCount > 0 && onNavigateToLowStock && (
                          <button onClick={onNavigateToLowStock} className="mt-6 px-6 py-3 bg-slate-900 text-white rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-slate-700 transition">
                              View low stock
                          </button>
                      )}
                  </div>
              )}
              {showFinancials && (<>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="bg-white p-10 rounded-[3rem] shadow-premium border border-slate-100 relative overflow-hidden group hover:shadow-2xl hover:-translate-y-1 transition-all duration-300">
                      <div className="relative z-10">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Projected Monthly Revenue</p>
                          <p className="text-5xl font-black text-slate-900 tracking-tighter">R{projectedMonth.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                          <div className="mt-4 flex items-center gap-2 text-primary-600 font-black text-[10px] uppercase">
                              <i className="fas fa-magic"></i>
                              <span>Based on this month's daily average</span>
                          </div>
                      </div>
                      <div className="absolute bottom-0 right-0 w-40 h-40 bg-primary-500/5 blur-[80px] -mr-10 -mb-10 group-hover:bg-primary-500/10 transition-colors duration-500"></div>
                  </div>

                  <div className="bg-white p-10 rounded-[3rem] shadow-premium border border-slate-100 relative overflow-hidden hover:shadow-2xl hover:-translate-y-1 transition-all duration-300">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Today's Performance</p>
                      <p className="text-5xl font-black text-slate-900 tracking-tighter">R{todayRevenue.toLocaleString()}</p>
                      <div className="mt-4 flex items-center gap-2 text-green-500 font-black text-[10px] uppercase">
                          <i className="fas fa-receipt"></i>
                          <span>{todaySaleCount} sale{todaySaleCount === 1 ? '' : 's'} today</span>
                      </div>
                  </div>
              </div>

              {/* Gemini Market Pulse (Stage 5 Integration) */}
              <MarketPulse />

              {/* Hourly Pulse Heatmap */}
              <div className="bg-white p-10 rounded-[3.5rem] shadow-premium border border-slate-100 hover:shadow-2xl hover:-translate-y-1 transition-all duration-300">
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
              </>)}
          </div>

          {/* Right Sidebar: Operational Audit */}
          <div className="lg:col-span-4 space-y-6">
              <div className="bg-slate-900 text-white p-10 rounded-[3.5rem] shadow-2xl relative overflow-hidden flex flex-col h-full max-h-[600px] hover:shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] hover:-translate-y-1 transition-all duration-300">
                  <h3 className="text-xl font-black mb-8 flex items-center gap-3 shrink-0">
                      <i className="fas fa-layer-group text-primary-500"></i> Local Network
                  </h3>
                  
                  <div className="space-y-4 overflow-y-auto scrollbar-hide flex-1 pr-2">
                      {butcheries.length === 0 ? (
                          <div className="flex flex-col items-center justify-center h-40 text-center opacity-70">
                              <i className="fas fa-store-slash text-3xl mb-3 text-slate-500"></i>
                              <p className="text-sm font-bold text-slate-300">No Active Branches</p>
                              <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-1">System requires at least one branch</p>
                              {isOwner && (<button 
                                onClick={() => setIsAddingBranch(true)}
                                className="mt-4 px-6 py-2 bg-primary-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-primary-500 transition-colors"
                              >
                                Initialize Main Branch
                              </button>)}
                          </div>
                      ) : (
                          butcheries.map(b => (
                              <button key={b.id} onClick={() => onSelectButchery?.(b.id)} className={`w-full flex items-center justify-between p-5 rounded-[2rem] transition-all border ${selectedButcheryId === b.id ? 'bg-white text-slate-950 border-white shadow-xl scale-[1.02]' : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-800 hover:text-white'}`}>
                                  <div className="flex items-center gap-4">
                                      <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${selectedButcheryId === b.id ? 'bg-primary-50 text-primary-600' : 'bg-slate-700'}`}>
                                          <i className="fas fa-store-alt text-sm"></i>
                                      </div>
                                      <div className="text-left">
                                          <span className="font-black text-xs block">{b.name}</span>
                                          <span className="text-[9px] uppercase tracking-wider opacity-60 block">{b.location}</span>
                                      </div>
                                  </div>
                                  {selectedButcheryId === b.id && <i className="fas fa-check-circle text-primary-600"></i>}
                              </button>
                          ))
                      )}
                  </div>

                  {isOwner && (
                  <div className="mt-8 pt-6 border-t border-slate-800 shrink-0">
                      <button onClick={() => setIsAddingBranch(true)} className="w-full py-5 border-2 border-dashed border-slate-700 rounded-[2rem] text-slate-500 font-black text-[10px] tracking-widest uppercase hover:border-primary-500 hover:text-primary-500 transition-all flex items-center justify-center gap-3">
                          <i className="fas fa-plus"></i> Expand Enterprise
                      </button>
                  </div>
                  )}
              </div>

              {isOwner && (
              <div 
                  className="bg-white p-10 rounded-[3.5rem] shadow-premium border border-slate-100 cursor-pointer hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 group"
                  onClick={onNavigateToActivityAudit}
              >
                  <div className="flex justify-between items-center mb-8 border-b border-slate-50 pb-4">
                      <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Real-time Activity Audit</h3>
                      <i className="fas fa-arrow-right text-slate-300 group-hover:text-primary-500 transition-colors"></i>
                  </div>
                  <div className="space-y-8">
                      {activities.map(a => (
                          <div key={a.id} className="flex gap-5">
                              <div className={`w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center text-xs font-black shadow-sm ${categoryOf(a.type) === 'sales' ? 'bg-green-50 text-green-600' : 'bg-slate-50 text-slate-400'}`}>
                                  {categoryOf(a.type) === 'sales' ? <i className="fas fa-shopping-cart"></i> : <i className="fas fa-user-edit"></i>}
                              </div>
                              <div>
                                  <p className="text-xs font-black text-slate-800 leading-tight">{a.message}</p>
                                  <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">{a.userName} &bull; {formatActivityTime(a.timestamp)}</p>
                              </div>
                          </div>
                      ))}
                      {activities.length === 0 && <p className="text-xs text-slate-400 italic">No recent activity logged.</p>}
                  </div>
              </div>
              )}
          </div>
      </div>

      {/* MODAL: Add Branch */}
      {isAddingBranch && (
        <div className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-2xl flex items-center justify-center p-6 animate-[fadeIn_0.3s]">
          <div className="bg-white rounded-[3rem] p-12 max-w-lg w-full shadow-2xl animate-pop relative overflow-hidden">
             <div className="absolute top-0 right-0 w-32 h-32 bg-primary-500/10 blur-[60px] -mr-10 -mt-10"></div>
             
             <div className="mb-8">
                 <div className="w-16 h-16 bg-slate-900 rounded-3xl flex items-center justify-center text-white text-2xl mb-6 shadow-xl">
                     <i className="fas fa-building"></i>
                 </div>
                 <h3 className="text-3xl font-black text-slate-900 tracking-tight">Expand Enterprise</h3>
                 <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-2">Deploy a new physical branch</p>
             </div>

             <form onSubmit={handleCreateBranch} className="space-y-6">
                 <div>
                     <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Branch Identity</label>
                     <input 
                        required 
                        autoFocus
                        placeholder="e.g. Manzini CBD Branch" 
                        className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-800"
                        value={newBranchName}
                        onChange={e => setNewBranchName(e.target.value)}
                     />
                 </div>
                 <div>
                     <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Physical Location</label>
                     <input 
                        required 
                        placeholder="City / Region" 
                        className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-slate-800"
                        value={newBranchLocation}
                        onChange={e => setNewBranchLocation(e.target.value)}
                     />
                 </div>

                 <div className="pt-8 flex gap-4">
                     <button type="button" onClick={() => setIsAddingBranch(false)} className="flex-1 py-4 font-black text-slate-400 uppercase text-xs hover:text-slate-600 transition-colors">Cancel</button>
                     <button 
                        type="submit" 
                        disabled={isSubmitting} 
                        className="flex-[2] bg-slate-950 text-white rounded-2xl font-black shadow-premium hover:bg-primary-600 transition-all uppercase tracking-widest text-xs flex items-center justify-center gap-3"
                     >
                        {isSubmitting ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-rocket"></i>}
                        Deploy Branch
                     </button>
                 </div>
             </form>
          </div>
        </div>
      )}
    </div>
  );
};