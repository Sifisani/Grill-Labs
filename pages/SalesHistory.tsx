
import React, { useState, useEffect } from 'react';
import { db } from '../services/db';
import { Sale } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Toast } from '../components/Toast';

interface SalesHistoryProps {
  selectedButcheryId: string;
}

const ITEM_TYPES = ['All', 'Beef', 'Chicken', 'Pork', 'Lamb', 'Mince', 'Sausages', 'Offal', 'Other'];
const TYPE_COLORS: Record<string, string> = {
  'Beef': '#EF4444', 'Chicken': '#F59E0B', 'Pork': '#EC4899', 'Lamb': '#8B5CF6',
  'Mince': '#7F1D1D', 'Sausages': '#92400E', 'Offal': '#6B7280', 'Other': '#3B82F6',
  'Drinks': '#10B981', 'Snacks': '#6366F1', 'Spices': '#F97316',
};

export const SalesHistory: React.FC<SalesHistoryProps> = ({ selectedButcheryId }) => {
  const [sales, setSales] = useState<Sale[]>([]);
  const [filter, setFilter] = useState<'today' | 'week' | 'month'>('week');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [expandedSaleId, setExpandedSaleId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState<any>(null);

  useEffect(() => {
    const load = async () => {
      if (!selectedButcheryId) return;
      setIsLoading(true);
      try {
          const today = new Date();
          let start: Date;
          if (filter === 'today') start = new Date(today.setHours(0,0,0,0));
          else if (filter === 'week') start = new Date(today.setDate(today.getDate() - 7));
          else start = new Date(today.setMonth(today.getMonth() - 1));
          
          const historicalSales = await db.getSalesHistory(selectedButcheryId, start.toISOString());
          setSales(historicalSales);
      } catch (e) {
          setToast({ msg: 'Failed to fetch history', type: 'error' });
      } finally {
          setIsLoading(false);
      }
    };
    load();
  }, [selectedButcheryId, filter]);

  const toggleExpand = (saleId: string) => setExpandedSaleId(prev => prev === saleId ? null : saleId);

  const getRelevantItems = () => sales.flatMap(sale => sale.items).filter(item => selectedType === 'All' || item.type === selectedType);
  const relevantItems = getRelevantItems();
  const totalRevenue = relevantItems.reduce((sum, item) => sum + (item.priceAtSale * item.quantity), 0);
  const totalCost = relevantItems.reduce((sum, item) => sum + ((item.costPrice || 0) * item.quantity), 0);
  const grossProfit = totalRevenue - totalCost;
  const profitMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

  const salesByTypeMap = new Map<string, number>();
  sales.forEach(sale => sale.items.forEach(item => {
    if (selectedType === 'All' || item.type === selectedType) {
      salesByTypeMap.set(item.type, (salesByTypeMap.get(item.type) || 0) + (item.priceAtSale * item.quantity));
    }
  }));
  const salesByTypeData = Array.from(salesByTypeMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

  const filteredTransactions = selectedType === 'All' ? sales : sales.filter(s => s.items.some(i => i.type === selectedType));

  return (
    <div className="space-y-8 pb-10">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      <div className="flex flex-col md:flex-row justify-between items-center gap-4 animate-slide-up">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Sales Intelligence</h2>
          <p className="text-slate-500 font-medium">Historical audit & margin performance</p>
        </div>
        <div className="flex flex-wrap gap-3 items-center">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm px-4 py-2 flex items-center gap-3">
             <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Type:</span>
             <select value={selectedType} onChange={(e) => setSelectedType(e.target.value)} className="bg-transparent border-none text-sm font-bold text-slate-800 focus:ring-0 outline-none">
               {ITEM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
             </select>
          </div>

          <div className="bg-slate-100 p-1.5 rounded-2xl flex">
            {(['today', 'week', 'month'] as const).map(f => (
              <button key={f} onClick={() => setFilter(f)} className={`px-5 py-2 rounded-xl text-xs font-black capitalize transition-all ${filter === f ? 'bg-white text-primary-600 shadow-sm' : 'text-slate-500'}`}>
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading ? (
          <div className="py-20 text-center text-slate-400 font-black animate-pulse uppercase tracking-[0.3em]">Querying Enterprise Ledger...</div>
      ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <KPICard label="Revenue" value={`R${totalRevenue.toLocaleString()}`} sub="Gross Sales" color="primary" />
                <KPICard label="Profit" value={`R${grossProfit.toLocaleString()}`} sub="Take Home" color="green" />
                <KPICard label="Margin" value={`${profitMargin.toFixed(1)}%`} sub="Efficiency" color="blue" />
                <KPICard label="Volume" value={filteredTransactions.length.toString()} sub="Total Orders" color="slate" />
            </div>

            <div className="bg-white p-8 rounded-[2.5rem] shadow-premium border border-slate-100 overflow-hidden">
                <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={salesByTypeData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} fontSize={10} fontWeight="800" />
                            <YAxis axisLine={false} tickLine={false} fontSize={10} fontWeight="800" />
                            <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.1)' }} />
                            <Bar dataKey="value" radius={[10, 10, 0, 0]} barSize={40}>
                                {salesByTypeData.map((entry, index) => <Cell key={index} fill={TYPE_COLORS[entry.name] || '#9CA3AF'} />)}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="bg-white rounded-[2.5rem] shadow-premium border border-slate-100 overflow-hidden">
                <table className="w-full text-left">
                    <thead>
                        <tr className="bg-slate-50/50 border-b border-slate-100">
                            <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Timestamp</th>
                            <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">ID</th>
                            <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Total</th>
                            <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                        {filteredTransactions.map((sale) => (
                            <React.Fragment key={sale.id}>
                                <tr onClick={() => toggleExpand(sale.id)} className="hover:bg-slate-50 cursor-pointer">
                                    <td className="px-8 py-5 text-xs font-bold text-slate-800">{new Date(sale.timestamp).toLocaleString()}</td>
                                    <td className="px-8 py-5 text-xs font-mono text-slate-400">#{sale.id.slice(-6).toUpperCase()}</td>
                                    <td className="px-8 py-5 text-right font-black text-slate-900">R{sale.totalAmount.toFixed(2)}</td>
                                    <td className="px-8 py-5 text-center"><i className={`fas fa-chevron-${expandedSaleId === sale.id ? 'up' : 'down'} text-slate-300`}></i></td>
                                </tr>
                                {expandedSaleId === sale.id && (
                                    <tr className="bg-slate-50/50">
                                        <td colSpan={4} className="px-8 py-6">
                                            <div className="bg-white p-6 rounded-2xl border border-slate-100">
                                                {sale.items.map((it, i) => (
                                                    <div key={i} className="flex justify-between py-2 border-b border-slate-50 last:border-0">
                                                        <span className="text-xs font-bold text-slate-700">{it.name} x {it.quantity}</span>
                                                        <span className="text-xs font-black text-slate-900">R{(it.quantity * it.priceAtSale).toFixed(2)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </React.Fragment>
                        ))}
                    </tbody>
                </table>
            </div>
          </>
      )}
    </div>
  );
};

const KPICard = ({ label, value, sub, color }: any) => (
    <div className="bg-white p-6 rounded-[2rem] shadow-premium border border-slate-100">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
        <p className={`text-3xl font-black ${color === 'primary' ? 'text-slate-900' : color === 'green' ? 'text-green-600' : 'text-blue-600'}`}>{value}</p>
        <p className="text-[10px] text-slate-400 font-bold mt-2 uppercase">{sub}</p>
    </div>
);
