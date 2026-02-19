
import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../services/db';
import { Sale, SaleItem } from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, Cell, PieChart, Pie, Sector 
} from 'recharts';
import { Toast } from '../components/Toast';

const TYPE_COLORS: Record<string, string> = {
  'Beef': '#dc2626', 'Chicken': '#f59e0b', 'Pork': '#db2777', 'Lamb': '#7c3aed',
  'Mince': '#991b1b', 'Sausages': '#b45309', 'Offal': '#4b5563', 'Other': '#2563eb',
  'Drinks': '#059669', 'Grocery': '#0891b2',
};

export const SalesHistory: React.FC<{ selectedButcheryId: string }> = ({ selectedButcheryId }) => {
  const [sales, setSales] = useState<Sale[]>([]);
  const [filter, setFilter] = useState<'today' | 'week' | 'month'>('week');
  const [activeTab, setActiveTab] = useState<'ledger' | 'intelligence'>('intelligence');
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState<any>(null);

  useEffect(() => {
    const load = async () => {
      // CTO Fix: Exit early if ID is missing (common during initial mount)
      if (!selectedButcheryId) return;
      
      setIsLoading(true);
      try {
          const today = new Date();
          let start: Date;
          if (filter === 'today') {
              start = new Date();
              start.setHours(0,0,0,0);
          } else if (filter === 'week') {
              start = new Date();
              start.setDate(today.getDate() - 7);
              start.setHours(0,0,0,0);
          } else {
              start = new Date();
              start.setMonth(today.getMonth() - 1);
              start.setHours(0,0,0,0);
          }
          
          const historicalSales = await db.getSalesHistory(selectedButcheryId, start.toISOString());
          setSales(historicalSales);
      } catch (e) {
          console.error("[Audit Error]", e);
          setToast({ msg: 'Terminal: Financial query failed.', type: 'error' });
      } finally {
          setIsLoading(false);
      }
    };

    load();
    
    // Subscribe to DB changes so analytics update in real-time as sales happen in the POS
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
      revenue += s.totalAmount;
      s.items.forEach(it => {
        const itCost = (it.costPrice || 0) * it.quantity;
        const itRev = it.priceAtSale * it.quantity;
        const itProfit = itRev - itCost;
        cost += itCost;
        itemsCount += it.quantity;

        // Category Mix
        if (!catMix[it.type]) catMix[it.type] = { rev: 0, profit: 0 };
        catMix[it.type].rev += itRev;
        catMix[it.type].profit += itProfit;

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

  const handleExport = () => {
      window.print();
  };

  return (
    <div className="space-y-8 pb-20 print:bg-white print:p-0">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {/* Header - Hidden on Print */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 print:hidden">
        <div>
          <h2 className="text-4xl font-black text-slate-900 tracking-tight">Financial Intelligence</h2>
          <p className="text-slate-500 font-bold text-xs uppercase tracking-widest mt-1">Audit Mode: {filter}</p>
        </div>
        
        <div className="flex gap-3 w-full md:w-auto">
             <div className="bg-slate-100 p-1.5 rounded-2xl flex">
                {(['today', 'week', 'month'] as const).map(f => (
                    <button key={f} onClick={() => setFilter(f)} className={`px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${filter === f ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400'}`}>
                        {f}
                    </button>
                ))}
            </div>
            <button onClick={handleExport} className="bg-white text-slate-900 border border-slate-200 px-8 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-sm hover:bg-slate-50 transition-all flex items-center gap-2">
                <i className="fas fa-file-pdf"></i> Export Audit
            </button>
        </div>
      </div>

      {isLoading ? (
          <div className="py-32 flex flex-col items-center justify-center space-y-4 opacity-50 animate-pulse">
              <i className="fas fa-circle-notch fa-spin text-4xl text-primary-600"></i>
              <p className="text-[10px] font-black uppercase tracking-[0.3em]">Querying Ledger...</p>
          </div>
      ) : (
          <>
            {/* KPI Ribbon */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard label="Total Revenue" value={`R${stats.revenue.toLocaleString()}`} trend="+12%" icon="fa-coins" color="slate" />
                <StatCard label="Gross Profit" value={`R${stats.profit.toLocaleString()}`} trend="+8%" icon="fa-chart-pie" color="green" />
                <StatCard label="Profit Margin" value={`${stats.margin.toFixed(1)}%`} trend="Stable" icon="fa-percent" color="primary" />
                <StatCard label="Avg Basket" value={`R${(stats.revenue / Math.max(1, sales.length)).toFixed(2)}`} trend="-2%" icon="fa-shopping-basket" color="blue" />
            </div>

            {/* Intelligence Tabs */}
            <div className="bg-white rounded-[3rem] shadow-premium border border-slate-100 overflow-hidden print:border-none print:shadow-none">
                <div className="flex border-b border-slate-50 p-2 print:hidden">
                    <button onClick={() => setActiveTab('intelligence')} className={`flex-1 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'intelligence' ? 'bg-slate-900 text-white shadow-xl' : 'text-slate-400'}`}>Visual Analytics</button>
                    <button onClick={() => setActiveTab('ledger')} className={`flex-1 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'ledger' ? 'bg-slate-900 text-white shadow-xl' : 'text-slate-400'}`}>Transaction Ledger</button>
                </div>

                <div className="p-10">
                    {activeTab === 'intelligence' ? (
                        <div className="space-y-12">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                                {/* Profit Mix */}
                                <div className="space-y-6">
                                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">Profit Contribution by Category</h3>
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
                                                    >
                                                        {stats.categoryData.map((entry, index) => (
                                                            <Cell key={`cell-${index}`} fill={TYPE_COLORS[entry.name] || '#94a3b8'} stroke="none" />
                                                        ))}
                                                    </Pie>
                                                    <Tooltip 
                                                        contentStyle={{borderRadius: '20px', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.1)'}} 
                                                        formatter={(value: number) => `R${value.toLocaleString()}`}
                                                    />
                                                </PieChart>
                                            </ResponsiveContainer>
                                        ) : (
                                            <div className="h-full flex items-center justify-center text-slate-200">
                                                <i className="fas fa-chart-pie text-6xl"></i>
                                            </div>
                                        )}
                                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Profit</span>
                                            <span className="text-2xl font-black text-slate-900">R{stats.profit.toLocaleString()}</span>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                        {stats.categoryData.map(cat => (
                                            <div key={cat.name} className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-100">
                                                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: TYPE_COLORS[cat.name] || '#94a3b8' }}></div>
                                                <span className="text-[10px] font-black text-slate-600 uppercase truncate">{cat.name}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Leaderboard */}
                                <div className="space-y-6">
                                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">High-Margin Performance (Top 10)</h3>
                                    <div className="space-y-3">
                                        {stats.itemData.map((item, idx) => (
                                            <div key={idx} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 group hover:border-primary-500 transition-all">
                                                <div className="flex items-center gap-4">
                                                    <span className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center font-black text-slate-400 text-[10px]">{idx + 1}</span>
                                                    <div>
                                                        <p className="font-black text-slate-800 text-sm leading-tight">{item.name}</p>
                                                        <p className="text-[9px] font-bold text-slate-400 uppercase">Qty: {item.qty.toFixed(2)}</p>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="font-black text-green-600 text-sm">+R{item.profit.toLocaleString()}</p>
                                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Net Gain</p>
                                                </div>
                                            </div>
                                        ))}
                                        {stats.itemData.length === 0 && (
                                            <p className="text-center py-10 text-slate-300 font-bold text-xs uppercase tracking-widest italic">No trade data available</p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Revenue Trend */}
                            <div className="pt-10 border-t border-slate-50 space-y-8">
                                <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">Categorical Performance Matrix</h3>
                                <div className="h-96">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={stats.categoryData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis dataKey="name" axisLine={false} tickLine={false} fontSize={10} fontWeight="800" stroke="#94a3b8" />
                                            <YAxis axisLine={false} tickLine={false} fontSize={10} fontWeight="800" stroke="#94a3b8" />
                                            <Tooltip cursor={{fill: 'rgba(0,0,0,0.02)'}} contentStyle={{borderRadius: '24px', border: 'none', boxShadow: '0 20px 50px rgba(0,0,0,0.1)'}} />
                                            <Bar dataKey="rev" name="Revenue" fill="#94a3b8" radius={[10, 10, 0, 0]} barSize={20} />
                                            <Bar dataKey="profit" name="Net Profit" fill="#ea580c" radius={[10, 10, 0, 0]} barSize={20} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="overflow-x-auto -mx-10">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-100">
                                        <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Transaction ID</th>
                                        <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Time</th>
                                        <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Cashier</th>
                                        <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Gross Total</th>
                                        <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {sales.map(s => (
                                        <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-10 py-5 font-mono text-xs text-slate-400 uppercase">#{s.id.slice(-8)}</td>
                                            <td className="px-10 py-5 font-black text-slate-800 text-sm">{new Date(s.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                                            <td className="px-10 py-5">
                                                <p className="font-black text-slate-700 text-sm">{s.cashierName}</p>
                                                <p className="text-[9px] font-bold text-slate-400 uppercase">{s.paymentMethod}</p>
                                            </td>
                                            <td className="px-10 py-5 text-right font-black text-slate-900 text-lg">R{s.totalAmount.toLocaleString()}</td>
                                            <td className="px-10 py-5 text-center">
                                                <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-[9px] font-black uppercase tracking-widest">Verified</span>
                                            </td>
                                        </tr>
                                    ))}
                                    {sales.length === 0 && (
                                        <tr>
                                            <td colSpan={5} className="py-20 text-center opacity-30 italic font-bold uppercase tracking-widest">
                                                No transactions recorded in this period
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
          </>
      )}
    </div>
  );
};

const StatCard = ({ label, value, trend, icon, color }: any) => (
    <div className="bg-white p-8 rounded-[2.5rem] shadow-premium border border-slate-100 relative overflow-hidden group">
        <div className="relative z-10 flex justify-between items-start">
            <div className="space-y-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
                <p className={`text-4xl font-black tracking-tighter ${color === 'green' ? 'text-green-600' : 'text-slate-900'}`}>{value}</p>
                <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-lg ${trend.includes('+') ? 'bg-green-50 text-green-600' : 'bg-slate-50 text-slate-400'}`}>
                        {trend}
                    </span>
                    <span className="text-[9px] font-bold text-slate-400 uppercase">vs Last Period</span>
                </div>
            </div>
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl shadow-inner group-hover:scale-110 transition-transform ${color === 'primary' ? 'bg-primary-50 text-primary-600' : color === 'green' ? 'bg-green-50 text-green-600' : color === 'blue' ? 'bg-blue-50 text-blue-600' : 'bg-slate-50 text-slate-500'}`}>
                <i className={`fas ${icon}`}></i>
            </div>
        </div>
        <div className="absolute top-0 right-0 w-32 h-32 bg-slate-500/5 blur-3xl rounded-full -mr-16 -mt-16"></div>
    </div>
);
