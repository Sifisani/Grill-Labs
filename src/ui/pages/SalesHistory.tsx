
import React, { useState, useEffect, useMemo, useContext } from 'react';
import { db } from '@infra/db';
import { Sale } from '@core/domain/types';
import { periodStart, comparisonWindow, periodTotals, percentChange, trendText, pointsText } from '@core/domain/trend';
import { useAuthStore } from '@infra/store/authStore';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, Cell, PieChart, Pie 
} from 'recharts';
import { Toast } from '../components/Toast';
import { AlertTriangle, RotateCcw, X, Check } from 'lucide-react';

const TYPE_COLORS: Record<string, string> = {
  'Beef': '#dc2626', 'Chicken': '#f59e0b', 'Pork': '#db2777', 'Lamb': '#7c3aed',
  'Mince': '#991b1b', 'Sausages': '#b45309', 'Offal': '#4b5563', 'Other': '#2563eb',
  'Drinks': '#059669', 'Grocery': '#0891b2',
};

export const SalesHistory: React.FC<{ selectedButcheryId: string }> = ({ selectedButcheryId }) => {
  const { user } = useAuthStore();
  const [sales, setSales] = useState<Sale[]>([]);
  const [filter, setFilter] = useState<'today' | 'week' | 'month'>('week');
  const [previousSales, setPreviousSales] = useState<Sale[] | null>(null);
  const [activeTab, setActiveTab] = useState<'ledger' | 'intelligence'>('intelligence');
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState<{ msg: string, type: 'success' | 'error' } | null>(null);
  
  // Void State
  const [voidModalOpen, setVoidModalOpen] = useState(false);
  const [selectedSaleForVoid, setSelectedSaleForVoid] = useState<Sale | null>(null);
  const [voidReason, setVoidReason] = useState('');

  useEffect(() => {
    const load = async () => {
      if (!selectedButcheryId) return;
      
      setIsLoading(true);
      try {
          const now = new Date();
          const start = periodStart(filter, now);
          const win = comparisonWindow(filter, now);

          // Load from the start of the comparison period (when there is one), then split it in two
          const loaded = await db.getSalesHistory(selectedButcheryId, (win ? win.prevStart : start).toISOString());
          setSales(loaded.filter(s => new Date(s.timestamp) >= start));
          setPreviousSales(win
              ? loaded.filter(s => { const t = new Date(s.timestamp).getTime(); return t >= win.prevStart.getTime() && t < win.prevEnd.getTime(); })
              : null);
      } catch (e) {
          console.error("[Audit Error]", e);
          setToast({ msg: 'Terminal: Financial query failed.', type: 'error' });
      } finally {
          setIsLoading(false);
      }
    };

    load();
    const unsub = db.subscribe(load);
    return unsub;
  }, [selectedButcheryId, filter]);

  // --- Financial Aggregations ---
  const stats = useMemo(() => {
    let revenue = 0;
    let cost = 0;
    let itemsCount = 0;
    const catMix: Record<string, { rev: number, profit: number }> = {};
    const itemPerformance: Record<string, { name: string, qty: number, rev: number, profit: number }> = {};

    sales.forEach(s => {
      if (s.status === 'voided') return; // Skip voided sales

      revenue += s.totalAmount;
      s.items.forEach(it => {
        const itCost = (it.costPrice || 0) * it.quantity;
        const itRev = it.priceAtSale * it.quantity;
        const itProfit = itRev - itCost;
        cost += itCost;
        itemsCount += it.quantity;

        // Category Mix
        if (!catMix[it.category]) catMix[it.category] = { rev: 0, profit: 0 };
        catMix[it.category].rev += itRev;
        catMix[it.category].profit += itProfit;

        // Item Leaderboard
        if (!itemPerformance[it.inventoryItemId]) {
            itemPerformance[it.inventoryItemId] = { name: it.name, qty: 0, rev: 0, profit: 0 };
        }
        itemPerformance[it.inventoryItemId].qty += it.quantity;
        itemPerformance[it.inventoryItemId].rev += itRev;
        itemPerformance[it.inventoryItemId].profit += itProfit;
      });
    });

    const profit = revenue - cost;
    const margin = revenue > 0 ? (profit / revenue) * 100 : 0;

    return {
        revenue, cost, profit, margin, itemsCount,
        categoryData: Object.entries(catMix).map(([name, data]) => ({ name, ...data })),
        itemData: Object.values(itemPerformance).sort((a, b) => b.profit - a.profit).slice(0, 10)
    };
  }, [sales]);

  // Real comparisons with the previous period; a figure is only shown when it can be worked out honestly.
  const trends = useMemo<Record<string, string | undefined>>(() => {
      const win = comparisonWindow(filter, new Date());
      if (!win || !previousSales) return {};
      const cur = periodTotals(sales);
      const prev = periodTotals(previousSales);
      return {
          revenue: trendText(percentChange(cur.revenue, prev.revenue), win.label),
          profit: trendText(percentChange(cur.profit, prev.profit), win.label),
          margin: pointsText(cur.margin, prev.margin, win.label, prev.revenue > 0),
          basket: trendText(percentChange(cur.avgBasket, prev.avgBasket), win.label),
      };
  }, [sales, previousSales, filter]);

  const handleExport = () => {
      window.print();
  };

  const handleVoidClick = (sale: Sale) => {
      setSelectedSaleForVoid(sale);
      setVoidReason('');
      setVoidModalOpen(true);
  };

  const confirmVoid = async () => {
      if (!selectedSaleForVoid || !user) return;
      if (!voidReason.trim()) {
          setToast({ msg: 'Please provide a reason for voiding.', type: 'error' });
          return;
      }

      try {
          await db.voidSale(selectedSaleForVoid, voidReason, user);
          setToast({ msg: 'Sale voided and inventory restored.', type: 'success' });
          setVoidModalOpen(false);
          // Update local state
          setSales(sales.map(s => s.id === selectedSaleForVoid.id ? { ...s, status: 'voided', voidDetails: { reason: voidReason, voidedBy: user.id, voidedByName: user.firstName, timestamp: new Date().toISOString() } } as Sale : s));
      } catch (e: any) {
          console.error("Void Error:", e);
          setToast({ msg: e.message || 'Failed to void sale.', type: 'error' });
      }
  };

  return (
    <div className="space-y-10 pb-20 print:bg-white print:p-0">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {/* Header - Hidden on Print */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 print:hidden animate-slide-up">
        <div>
          <h2 className="text-4xl font-black text-slate-900 tracking-tight mb-2">Financial Intelligence</h2>
          <p className="text-slate-500 font-medium text-lg">Real-time audit of sales, revenue, and profit margins.</p>
        </div>
        
        <div className="flex gap-4 w-full md:w-auto">
             <div className="bg-white p-2 rounded-[1.5rem] shadow-sm border border-slate-100 flex">
                {(['today', 'week', 'month'] as const).map(f => (
                    <button key={f} onClick={() => setFilter(f)} className={`px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${filter === f ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}>
                        {{ today: 'Today', week: 'Last 7 days', month: 'Last 30 days' }[f]}
                    </button>
                ))}
            </div>
            <button onClick={handleExport} className="bg-white text-slate-900 border border-slate-200 px-8 py-4 rounded-[1.5rem] font-black text-[10px] uppercase tracking-widest shadow-sm hover:bg-slate-50 hover:border-slate-300 transition-all flex items-center gap-3">
                <i className="fas fa-file-pdf text-lg"></i> Export Audit
            </button>
        </div>
      </div>

      {isLoading ? (
          <div className="py-32 flex flex-col items-center justify-center space-y-6 opacity-50 animate-pulse">
              <div className="w-16 h-16 rounded-full border-4 border-slate-200 border-t-primary-600 animate-spin"></div>
              <p className="text-xs font-black text-slate-400 uppercase tracking-[0.3em]">Querying Ledger...</p>
          </div>
      ) : (
          <>
            {/* KPI Ribbon */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 animate-slide-up">
                <StatCard label="Total Revenue" value={`R${stats.revenue.toLocaleString()}`} trend={trends.revenue} icon="fa-coins" color="slate" />
                <StatCard label="Gross Profit" value={`R${stats.profit.toLocaleString()}`} trend={trends.profit} icon="fa-chart-pie" color="green" />
                <StatCard label="Profit Margin" value={`${stats.margin.toFixed(1)}%`} trend={trends.margin} icon="fa-percent" color="primary" />
                <StatCard label="Avg Basket" value={`R${periodTotals(sales).avgBasket.toFixed(2)}`} trend={trends.basket} icon="fa-shopping-basket" color="blue" />
            </div>

            {/* Intelligence Tabs */}
            <div className="bg-white rounded-[3rem] shadow-premium border border-slate-100 overflow-hidden print:border-none print:shadow-none animate-pop">
                <div className="flex border-b border-slate-50 p-4 print:hidden gap-4">
                    <button onClick={() => setActiveTab('intelligence')} className={`flex-1 py-5 rounded-[2rem] text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-3 ${activeTab === 'intelligence' ? 'bg-slate-900 text-white shadow-xl' : 'text-slate-400 hover:bg-slate-50'}`}>
                        <i className="fas fa-chart-bar"></i> Visual Analytics
                    </button>
                    <button onClick={() => setActiveTab('ledger')} className={`flex-1 py-5 rounded-[2rem] text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-3 ${activeTab === 'ledger' ? 'bg-slate-900 text-white shadow-xl' : 'text-slate-400 hover:bg-slate-50'}`}>
                        <i className="fas fa-list"></i> Transaction Ledger
                    </button>
                </div>

                <div className="p-10">
                    {activeTab === 'intelligence' ? (
                        <div className="space-y-12">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                                {/* Profit Mix */}
                                <div className="space-y-8">
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-500">
                                            <i className="fas fa-chart-pie"></i>
                                        </div>
                                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Profit Contribution</h3>
                                    </div>
                                    
                                    <div className="h-80 relative">
                                        {stats.categoryData.length > 0 ? (
                                            <ResponsiveContainer width="100%" height="100%">
                                                <PieChart>
                                                    <Pie
                                                        data={stats.categoryData}
                                                        innerRadius={80}
                                                        outerRadius={120}
                                                        paddingAngle={5}
                                                        dataKey="profit"
                                                        stroke="none"
                                                    >
                                                        {stats.categoryData.map((entry, index) => (
                                                            <Cell key={`cell-${index}`} fill={TYPE_COLORS[entry.name] || '#94a3b8'} />
                                                        ))}
                                                    </Pie>
                                                    <Tooltip 
                                                        contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.1)', padding: '12px 20px'}}
                                                        itemStyle={{fontWeight: 'bold', color: '#0f172a'}}
                                                        formatter={(value: number) => `R${value.toLocaleString()}`}
                                                    />
                                                </PieChart>
                                            </ResponsiveContainer>
                                        ) : (
                                            <div className="h-full flex flex-col items-center justify-center text-slate-300 gap-4">
                                                <i className="fas fa-chart-pie text-6xl opacity-20"></i>
                                                <p className="font-black text-xs uppercase tracking-widest">No Data Available</p>
                                            </div>
                                        )}
                                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Profit</span>
                                            <span className="text-3xl font-black text-slate-900 tracking-tight">R{stats.profit.toLocaleString()}</span>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                        {stats.categoryData.map(cat => (
                                            <div key={cat.name} className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-100">
                                                <div className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: TYPE_COLORS[cat.name] || '#94a3b8' }}></div>
                                                <span className="text-[10px] font-black text-slate-600 uppercase truncate">{cat.name}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Leaderboard */}
                                <div className="space-y-8">
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-500">
                                            <i className="fas fa-trophy"></i>
                                        </div>
                                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Top Performers</h3>
                                    </div>

                                    <div className="space-y-3">
                                        {stats.itemData.map((item, idx) => (
                                            <div key={idx} className="flex items-center justify-between p-5 bg-white rounded-[1.5rem] border border-slate-100 shadow-sm hover:shadow-md hover:border-primary-200 transition-all group">
                                                <div className="flex items-center gap-5">
                                                    <span className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-[10px] ${idx < 3 ? 'bg-yellow-100 text-yellow-700' : 'bg-slate-100 text-slate-400'}`}>
                                                        {idx + 1}
                                                    </span>
                                                    <div>
                                                        <p className="font-black text-slate-800 text-sm leading-tight mb-1">{item.name}</p>
                                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Qty: {item.qty.toFixed(2)}</p>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="font-black text-emerald-600 text-sm">+R{item.profit.toLocaleString()}</p>
                                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Net Gain</p>
                                                </div>
                                            </div>
                                        ))}
                                        {stats.itemData.length === 0 && (
                                            <div className="py-20 text-center border-2 border-dashed border-slate-100 rounded-[2rem]">
                                                <p className="text-slate-300 font-black text-xs uppercase tracking-widest">No trade data available</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Revenue Trend */}
                            <div className="pt-10 border-t border-slate-50 space-y-8">
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-500">
                                        <i className="fas fa-chart-bar"></i>
                                    </div>
                                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Performance Matrix</h3>
                                </div>
                                <div className="h-96 bg-slate-50 rounded-[2.5rem] p-6 border border-slate-100">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={stats.categoryData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                            <XAxis dataKey="name" axisLine={false} tickLine={false} fontSize={10} fontWeight="800" stroke="#64748b" dy={10} />
                                            <YAxis axisLine={false} tickLine={false} fontSize={10} fontWeight="800" stroke="#64748b" dx={-10} tickFormatter={(value) => `R${value}`} />
                                            <Tooltip 
                                                cursor={{fill: 'rgba(0,0,0,0.04)', radius: 10}} 
                                                contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.1)', padding: '12px 20px'}}
                                                itemStyle={{fontWeight: 'bold', fontSize: '12px'}}
                                            />
                                            <Bar dataKey="rev" name="Revenue" fill="#94a3b8" radius={[6, 6, 6, 6]} barSize={12} />
                                            <Bar dataKey="profit" name="Net Profit" fill="#ea580c" radius={[6, 6, 6, 6]} barSize={12} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {sales.length === 0 ? (
                                <div className="py-32 text-center border-2 border-dashed border-slate-100 rounded-[2.5rem] flex flex-col items-center justify-center gap-6">
                                    <div className="w-20 h-20 rounded-full bg-slate-50 flex items-center justify-center text-slate-300 text-3xl">
                                        <i className="fas fa-receipt"></i>
                                    </div>
                                    <p className="text-slate-400 font-black text-xs uppercase tracking-widest">No transactions recorded in this period</p>
                                </div>
                            ) : (
                                <div className="grid gap-4">
                                    {sales.map(s => (
                                        <div key={s.id} className={`bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm transition-all group flex flex-col md:flex-row items-center justify-between gap-6 ${s.status === 'voided' ? 'opacity-60 bg-slate-50' : 'hover:shadow-md hover:border-primary-200'}`}>
                                            <div className="flex items-center gap-6 w-full md:w-auto">
                                                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center font-mono text-xs font-bold border transition-colors ${s.status === 'voided' ? 'bg-red-50 text-red-400 border-red-100' : 'bg-slate-50 text-slate-400 border-slate-100 group-hover:bg-primary-50 group-hover:text-primary-600 group-hover:border-primary-100'}`}>
                                                    #{s.id.slice(-4)}
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-3 mb-1">
                                                        <h4 className={`font-black text-lg ${s.status === 'voided' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>R{s.totalAmount.toLocaleString()}</h4>
                                                        {s.status === 'voided' ? (
                                                            <span className="px-3 py-1 rounded-full bg-red-100 text-red-600 text-[9px] font-black uppercase tracking-widest border border-red-200">Voided</span>
                                                        ) : (
                                                            <span className="px-3 py-1 rounded-full bg-green-50 text-green-600 text-[9px] font-black uppercase tracking-widest border border-green-100">Paid</span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                                                        <span className="flex items-center gap-1"><i className="fas fa-clock"></i> {new Date(s.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                        <span className="flex items-center gap-1"><i className="fas fa-user"></i> {s.cashierName}</span>
                                                        <span className="flex items-center gap-1"><i className="fas fa-credit-card"></i> {s.paymentMethod}</span>
                                                    </div>
                                                    {s.status === 'voided' && s.voidDetails && (
                                                        <div className="mt-2 text-[10px] text-red-500 font-bold">
                                                            Reason: {s.voidDetails.reason}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            
                                            <div className="flex items-center gap-4 w-full md:w-auto justify-end">
                                                <div className="text-right hidden md:block">
                                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Items</p>
                                                    <div className="flex -space-x-2 justify-end">
                                                        {s.items.slice(0, 3).map((item, i) => (
                                                            <div key={i} className="w-8 h-8 rounded-full bg-white border-2 border-white shadow-sm flex items-center justify-center text-[8px] font-bold text-slate-600" title={item.name}>
                                                                {item.name.charAt(0)}
                                                            </div>
                                                        ))}
                                                        {s.items.length > 3 && (
                                                            <div className="w-8 h-8 rounded-full bg-slate-100 border-2 border-white flex items-center justify-center text-[8px] font-bold text-slate-500">
                                                                +{s.items.length - 3}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                                
                                                {s.status !== 'voided' && (
                                                    <button 
                                                        onClick={() => handleVoidClick(s)}
                                                        className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-400 hover:bg-red-50 hover:text-red-500 hover:border-red-100 border border-transparent transition-all flex items-center justify-center shadow-sm"
                                                        title="Void Transaction"
                                                    >
                                                        <RotateCcw size={18} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
          </>
      )}

      {/* Void Confirmation Modal */}
      {voidModalOpen && selectedSaleForVoid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
            <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden animate-pop">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center text-red-500">
                            <AlertTriangle size={20} />
                        </div>
                        <div>
                            <h3 className="font-black text-slate-900 text-lg">Void Transaction</h3>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">#{selectedSaleForVoid.id.slice(-4)} • R{selectedSaleForVoid.totalAmount.toFixed(2)}</p>
                        </div>
                    </div>
                    <button onClick={() => setVoidModalOpen(false)} className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors">
                        <X size={16} />
                    </button>
                </div>
                
                <div className="p-6 space-y-6">
                    <div className="bg-red-50 p-4 rounded-xl border border-red-100">
                        <p className="text-xs text-red-700 font-medium leading-relaxed">
                            <span className="font-black uppercase tracking-wide block mb-1">Warning</span>
                            Voiding this sale will immediately reverse the revenue and restore stock levels for <strong>{selectedSaleForVoid.items.length} items</strong>. This action is logged for audit purposes.
                        </p>
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-black text-slate-900 uppercase tracking-widest ml-1">Reason for Voiding</label>
                        <select 
                            value={voidReason}
                            onChange={(e) => setVoidReason(e.target.value)}
                            className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                        >
                            <option value="">Select a reason...</option>
                            <option value="Customer Return">Customer Return</option>
                            <option value="Cashier Error">Cashier Error</option>
                            <option value="Payment Failed">Payment Failed</option>
                            <option value="System Glitch">System Glitch</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>
                </div>

                <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex gap-3">
                    <button 
                        onClick={() => setVoidModalOpen(false)}
                        className="flex-1 py-4 rounded-xl font-bold text-slate-500 hover:bg-white hover:text-slate-700 hover:shadow-sm transition-all border border-transparent hover:border-slate-200"
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={confirmVoid}
                        disabled={!voidReason}
                        className="flex-1 py-4 rounded-xl font-bold text-white bg-red-500 hover:bg-red-600 shadow-lg shadow-red-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                        <RotateCcw size={18} />
                        Confirm Void
                    </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

const StatCard = ({ label, value, trend, icon, color }: any) => {
    const colorStyles = {
        slate: 'bg-slate-50 text-slate-600',
        green: 'bg-green-50 text-green-600',
        primary: 'bg-orange-50 text-orange-600',
        blue: 'bg-blue-50 text-blue-600'
    };

    const iconColor = colorStyles[color as keyof typeof colorStyles] || colorStyles.slate;

    return (
        <div className="bg-white p-8 rounded-[2.5rem] shadow-premium border border-slate-100 relative overflow-hidden group hover:-translate-y-1 transition-transform duration-300">
            <div className="relative z-10 flex justify-between items-start">
                <div className="space-y-4">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
                    <p className="text-4xl font-black text-slate-900 tracking-tighter">{value}</p>
                    {trend ? (
                        <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-black uppercase px-2 py-1 rounded-lg ${trend.startsWith('+') ? 'bg-green-50 text-green-600' : trend.startsWith('-') ? 'bg-red-50 text-red-600' : 'bg-slate-50 text-slate-500'}`}>
                                {trend}
                            </span>
                        </div>
                    ) : (
                        <div className="h-6"></div>
                    )}
                </div>
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl shadow-sm group-hover:scale-110 transition-transform ${iconColor}`}>
                    <i className={`fas ${icon}`}></i>
                </div>
            </div>
            <div className="absolute top-0 right-0 w-32 h-32 bg-slate-500/5 blur-3xl rounded-full -mr-16 -mt-16 pointer-events-none"></div>
        </div>
    );
};
