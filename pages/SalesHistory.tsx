
import React, { useState, useEffect } from 'react';
import { db } from '../services/db';
import { Sale } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { Toast } from '../components/Toast';

interface SalesHistoryProps {
  selectedButcheryId: string;
}

const ITEM_TYPES = ['All', 'Beef', 'Chicken', 'Pork', 'Lamb', 'Mince', 'Sausages', 'Offal', 'Other'];

const TYPE_COLORS: Record<string, string> = {
  'Beef': '#EF4444',
  'Chicken': '#F59E0B',
  'Pork': '#EC4899',
  'Lamb': '#8B5CF6',
  'Mince': '#7F1D1D',
  'Sausages': '#92400E',
  'Offal': '#6B7280',
  'Other': '#3B82F6',
  'Drinks': '#10B981',
  'Snacks': '#6366F1',
  'Spices': '#F97316',
};

const DEFAULT_COLOR = '#9CA3AF';

export const SalesHistory: React.FC<SalesHistoryProps> = ({ selectedButcheryId }) => {
  const [sales, setSales] = useState<Sale[]>([]);
  const [filter, setFilter] = useState<'today' | 'week' | 'month'>('week');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [expandedSaleId, setExpandedSaleId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string, type: 'success' } | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  useEffect(() => {
    const load = () => {
      const today = new Date();
      let start: Date;
      if (filter === 'today') start = new Date(today.setHours(0,0,0,0));
      else if (filter === 'week') start = new Date(today.setDate(today.getDate() - 7));
      else start = new Date(today.setMonth(today.getMonth() - 1));
      setSales(db.getSales(selectedButcheryId, start.toISOString()));
    };
    load();
    return db.subscribe(load);
  }, [selectedButcheryId, filter]);

  const toggleExpand = (saleId: string) => setExpandedSaleId(prev => prev === saleId ? null : saleId);

  // --- Analytics Calculations ---
  const getRelevantItems = () => sales.flatMap(sale => sale.items).filter(item => selectedType === 'All' || item.type === selectedType);
  const relevantItems = getRelevantItems();
  const totalRevenue = relevantItems.reduce((sum, item) => sum + (item.priceAtSale * item.quantity), 0);
  const totalCost = relevantItems.reduce((sum, item) => sum + ((item.costPrice || 0) * item.quantity), 0);
  const grossProfit = totalRevenue - totalCost;
  const profitMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

  // Chart Data
  const salesByTypeMap = new Map<string, number>();
  sales.forEach(sale => sale.items.forEach(item => {
    if (selectedType === 'All' || item.type === selectedType) {
      salesByTypeMap.set(item.type, (salesByTypeMap.get(item.type) || 0) + (item.priceAtSale * item.quantity));
    }
  }));
  const salesByTypeData = Array.from(salesByTypeMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

  const topItemsMap = new Map<string, number>();
  relevantItems.forEach(item => topItemsMap.set(item.name, (topItemsMap.get(item.name) || 0) + item.quantity));
  const topItemsData = Array.from(topItemsMap).map(([name, quantity]) => ({ name, quantity })).sort((a, b) => b.quantity - a.quantity).slice(0, 5);

  const filteredTransactions = selectedType === 'All' ? sales : sales.filter(s => s.items.some(i => i.type === selectedType));

  // --- Report Generation Engine ---
  const handleDownloadPDF = () => {
    const butchery = db.getButcheryById(selectedButcheryId);
    const business = db.getBusinessById(butchery?.businessId || '');
    const timestamp = new Date().toLocaleString();
    const reportId = Math.random().toString(36).substr(2, 9).toUpperCase();

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Sales Audit Report - ${filter.toUpperCase()}</title>
          <style>
            body { font-family: 'Inter', system-ui, sans-serif; padding: 40px; color: #1e293b; line-height: 1.5; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 30px; }
            .logo-area { font-family: 'Lobster', cursive; font-size: 24px; color: #ea580c; }
            .title { font-size: 24px; font-weight: 800; color: #0f172a; margin: 0; text-transform: uppercase; }
            .meta { font-size: 11px; color: #64748b; margin-top: 5px; }
            .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 30px; }
            .card { background: #f8fafc; padding: 15px; border-radius: 12px; border: 1px solid #f1f5f9; }
            .card-label { font-size: 9px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; }
            .card-value { font-size: 16px; font-weight: 800; color: #0f172a; margin-top: 5px; }
            .section-title { font-size: 12px; font-weight: 800; text-transform: uppercase; color: #64748b; margin: 30px 0 10px 0; border-left: 4px solid #ea580c; padding-left: 10px; }
            table { width: 100%; border-collapse: collapse; }
            th { text-align: left; background: #f1f5f9; padding: 10px; font-size: 10px; text-transform: uppercase; color: #475569; }
            td { padding: 10px; font-size: 11px; border-bottom: 1px solid #f1f5f9; }
            .text-right { text-align: right; }
            .footer { margin-top: 50px; text-align: center; font-size: 9px; color: #cbd5e1; border-top: 1px solid #f1f5f9; padding-top: 20px; }
            @media print { .no-print { display: none; } }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">Sales Z-Report</h1>
              <div class="meta">
                ${business?.name} - ${butchery?.name}<br/>
                Period: ${filter.toUpperCase()} • Generated: ${timestamp} • Ref: ${reportId}
              </div>
            </div>
            <div class="logo-area">Grill Labs</div>
          </div>

          <div class="section-title">Executive Summary</div>
          <div class="grid">
            <div class="card"><div class="card-label">Gross Revenue</div><div class="card-value">R${totalRevenue.toFixed(2)}</div></div>
            <div class="card"><div class="card-label">Total COGS</div><div class="card-value">R${totalCost.toFixed(2)}</div></div>
            <div class="card"><div class="card-label">Gross Profit</div><div class="card-value">R${grossProfit.toFixed(2)}</div></div>
            <div class="card"><div class="card-label">Avg Margin</div><div class="card-value">${profitMargin.toFixed(1)}%</div></div>
          </div>

          <div class="section-title">Category Performance</div>
          <table>
            <thead>
              <tr><th>Category</th><th class="text-right">Revenue Share</th><th class="text-right">Percentage</th></tr>
            </thead>
            <tbody>
              ${salesByTypeData.map(d => `
                <tr>
                  <td style="font-weight:700">${d.name}</td>
                  <td class="text-right">R${d.value.toFixed(2)}</td>
                  <td class="text-right">${((d.value / totalRevenue) * 100).toFixed(1)}%</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="section-title">Transaction Audit Log</div>
          <table>
            <thead>
              <tr><th>ID</th><th>Time</th><th>Cashier</th><th>Method</th><th class="text-right">Total</th></tr>
            </thead>
            <tbody>
              ${filteredTransactions.map(s => `
                <tr>
                  <td style="font-family:monospace">${s.id.slice(-6).toUpperCase()}</td>
                  <td>${new Date(s.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</td>
                  <td>${s.cashierName || 'System'}</td>
                  <td>${s.paymentMethod.toUpperCase()}</td>
                  <td class="text-right" style="font-weight:700">R${s.totalAmount.toFixed(2)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="footer">
            Certified System Record • Grill Labs Precision Platform • Powered by Egrogen Studios
          </div>
          <script>window.onload = () => { window.print(); window.close(); }</script>
        </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
    setIsReportModalOpen(false);
    setToast({ msg: 'PDF Z-Report generated', type: 'success' });
  };

  const handleDownloadCSV = () => {
    const today = new Date();
    let start: Date;
    if (filter === 'today') start = new Date(today.setHours(0,0,0,0));
    else if (filter === 'week') start = new Date(today.setDate(today.getDate() - 7));
    else start = new Date(today.setMonth(today.getMonth() - 1));

    const csvContent = db.exportSalesToCSV(selectedButcheryId, start.toISOString());
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `GrillLabs_Sales_${filter}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setIsReportModalOpen(false);
    setToast({ msg: 'Excel report downloaded', type: 'success' });
  };

  return (
    <div className="space-y-8 pb-10">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      <div className="flex flex-col md:flex-row justify-between items-center gap-4 animate-slide-up">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Sales Intelligence</h2>
          <p className="text-slate-500 font-medium">Historical audit & margin performance</p>
        </div>
        <div className="flex flex-wrap gap-3 items-center">
          <button 
            onClick={() => setIsReportModalOpen(true)}
            className="bg-slate-900 text-white px-6 py-2.5 rounded-xl font-black text-xs shadow-premium hover:bg-slate-800 transition-all flex items-center gap-2"
          >
             <i className="fas fa-file-invoice"></i> GENERATE REPORT
          </button>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm px-4 py-2 flex items-center gap-3">
             <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Filter:</span>
             <select 
               value={selectedType}
               onChange={(e) => setSelectedType(e.target.value)}
               className="bg-transparent border-none text-sm font-bold text-slate-800 focus:ring-0 cursor-pointer outline-none"
             >
               {ITEM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
             </select>
          </div>

          <div className="bg-slate-100 p-1.5 rounded-2xl flex">
            {(['today', 'week', 'month'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-5 py-2 rounded-xl text-xs font-black capitalize transition-all ${filter === f ? 'bg-white text-primary-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Section */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-[2rem] shadow-premium border border-slate-100 relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 w-20 h-20 bg-primary-500/5 rounded-full"></div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Revenue</p>
          <p className="text-3xl font-black text-slate-900">R{totalRevenue.toLocaleString()}</p>
          <p className="text-[10px] text-primary-600 font-bold mt-2 uppercase">Gross Sales</p>
        </div>
        <div className="bg-white p-6 rounded-[2rem] shadow-premium border border-slate-100 relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 w-20 h-20 bg-green-500/5 rounded-full"></div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Gross Profit</p>
          <p className="text-3xl font-black text-green-600">R{grossProfit.toLocaleString()}</p>
          <p className="text-[10px] text-green-600 font-bold mt-2 uppercase">Take Home</p>
        </div>
        <div className="bg-white p-6 rounded-[2rem] shadow-premium border border-slate-100 relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 w-20 h-20 bg-blue-500/5 rounded-full"></div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Profit Margin</p>
          <p className="text-3xl font-black text-blue-600">{profitMargin.toFixed(1)}%</p>
          <p className="text-[10px] text-blue-600 font-bold mt-2 uppercase">Efficiency</p>
        </div>
        <div className="bg-white p-6 rounded-[2rem] shadow-premium border border-slate-100 relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 w-20 h-20 bg-slate-500/5 rounded-full"></div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Volume</p>
          <p className="text-3xl font-black text-slate-900">{filteredTransactions.length}</p>
          <p className="text-[10px] text-slate-400 font-bold mt-2 uppercase">Total Orders</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[2.5rem] shadow-premium border border-slate-100">
          <h3 className="text-lg font-black text-slate-900 mb-8 uppercase tracking-tight flex items-center gap-2">
              <i className="fas fa-chart-bar text-primary-500"></i> Category Contribution
          </h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={salesByTypeData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} fontSize={10} fontWeight="800" />
                <YAxis axisLine={false} tickLine={false} fontSize={10} fontWeight="800" />
                <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }} />
                <Bar dataKey="value" radius={[10, 10, 0, 0]} barSize={40}>
                  {salesByTypeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={TYPE_COLORS[entry.name] || DEFAULT_COLOR} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] shadow-premium border border-slate-100">
          <h3 className="text-lg font-black text-slate-900 mb-8 uppercase tracking-tight flex items-center gap-2">
              <i className="fas fa-crown text-yellow-500"></i> Top Perishables (Qty)
          </h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topItemsData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" width={100} fontSize={10} fontWeight="800" />
                <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '20px', border: 'none' }} />
                <Bar dataKey="quantity" fill="#EA580C" radius={[0, 10, 10, 0]} barSize={25} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Transaction Feed */}
      <div className="bg-white rounded-[2.5rem] shadow-premium border border-slate-100 overflow-hidden">
        <div className="px-8 py-6 border-b border-slate-50 flex justify-between items-center bg-slate-50/50">
          <h3 className="font-black text-slate-900 uppercase tracking-wider text-sm">Transactional Audit Trail</h3>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{filteredTransactions.length} Verified Entries</span>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Temporal Log</th>
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Sale ID</th>
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Authorized By</th>
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Protocol</th>
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Value</th>
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredTransactions.map((sale, idx) => {
                 const isExpanded = expandedSaleId === sale.id;
                 return (
                  <React.Fragment key={sale.id}>
                    <tr 
                      onClick={() => toggleExpand(sale.id)}
                      className={`hover:bg-slate-50/80 cursor-pointer transition-colors animate-slide-up`}
                      style={{ animationDelay: `${idx * 20}ms` }}
                    >
                      <td className="px-8 py-5">
                        <p className="text-xs font-black text-slate-800">{new Date(sale.timestamp).toLocaleDateString()}</p>
                        <p className="text-[10px] text-slate-400 font-bold">{new Date(sale.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                      </td>
                      <td className="px-8 py-5 text-xs font-mono font-bold text-slate-500 uppercase">#ID-${sale.id.slice(-6)}</td>
                      <td className="px-8 py-5">
                          <div className="flex items-center gap-2">
                             <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-black text-slate-400 uppercase">{sale.cashierName?.charAt(0) || 'S'}</div>
                             <span className="text-xs font-bold text-slate-700">{sale.cashierName || 'System'}</span>
                          </div>
                      </td>
                      <td className="px-8 py-5 text-center">
                        <span className={`text-[9px] font-black px-2.5 py-1 rounded-lg uppercase tracking-widest ${sale.paymentMethod === 'card' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                          {sale.paymentMethod}
                        </span>
                      </td>
                      <td className="px-8 py-5 text-sm font-black text-slate-900 text-right">R{sale.totalAmount.toFixed(2)}</td>
                      <td className="px-8 py-5 text-center">
                        <button className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${isExpanded ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-400'}`}>
                           <i className={`fas fa-chevron-${isExpanded ? 'up' : 'down'} text-[10px]`}></i>
                        </button>
                      </td>
                    </tr>
                    
                    {isExpanded && (
                      <tr className="bg-slate-50/50">
                         <td colSpan={6} className="px-8 py-6">
                           <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
                              <table className="w-full text-sm">
                                <thead>
                                   <tr className="border-b border-slate-100">
                                      <th className="text-left py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Product SKU</th>
                                      <th className="text-left py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Category</th>
                                      <th className="text-right py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Qty</th>
                                      <th className="text-right py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Unit Price</th>
                                      <th className="text-right py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Total</th>
                                   </tr>
                                </thead>
                                <tbody>
                                   {sale.items.map((item, idx) => (
                                     <tr key={idx} className="border-b border-slate-50 last:border-0">
                                        <td className="py-4 font-bold text-slate-800">{item.name}</td>
                                        <td className="py-4"><span className="text-[9px] font-black uppercase text-primary-600 bg-primary-50 px-2 py-1 rounded-lg">{item.type}</span></td>
                                        <td className="py-4 text-right font-bold text-slate-600">{item.quantity}</td>
                                        <td className="py-4 text-right text-slate-500">R{item.priceAtSale.toFixed(2)}</td>
                                        <td className="py-4 text-right font-black text-slate-900">R{(item.quantity * item.priceAtSale).toFixed(2)}</td>
                                     </tr>
                                   ))}
                                </tbody>
                              </table>
                           </div>
                         </td>
                      </tr>
                    )}
                  </React.Fragment>
                 );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reporting Modal */}
      {isReportModalOpen && (
          <div className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-md flex items-center justify-center p-6 animate-[fadeIn_0.2s]">
              <div className="bg-white rounded-[3rem] p-10 max-w-md w-full shadow-2xl animate-pop text-center">
                  <div className="w-20 h-20 bg-primary-50 text-primary-600 rounded-full flex items-center justify-center text-3xl mx-auto mb-8 shadow-inner">
                      <i className="fas fa-file-invoice-dollar"></i>
                  </div>
                  <h3 className="text-2xl font-black text-slate-900 tracking-tight mb-2">Export Sales Data</h3>
                  <p className="text-slate-500 font-medium mb-10 leading-relaxed">Select your preferred format for the <span className="text-slate-900 font-black uppercase">${filter}</span> period. PDF includes full visual analytics.</p>
                  
                  <div className="space-y-4 mb-10">
                      <button 
                        onClick={handleDownloadPDF}
                        className="w-full group flex items-center justify-between p-5 bg-white border-2 border-slate-100 rounded-[1.5rem] hover:border-primary-500 hover:bg-primary-50 transition-all"
                      >
                          <div className="flex items-center gap-4 text-left">
                              <div className="w-12 h-12 rounded-xl bg-red-50 text-red-500 flex items-center justify-center text-xl group-hover:bg-red-500 group-hover:text-white transition-all"><i className="fas fa-file-pdf"></i></div>
                              <div>
                                  <p className="font-black text-slate-800">Executive PDF</p>
                                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Formatted Z-Report</p>
                              </div>
                          </div>
                          <i className="fas fa-chevron-right text-slate-200"></i>
                      </button>

                      <button 
                        onClick={handleDownloadCSV}
                        className="w-full group flex items-center justify-between p-5 bg-white border-2 border-slate-100 rounded-[1.5rem] hover:border-green-500 hover:bg-green-50 transition-all"
                      >
                          <div className="flex items-center gap-4 text-left">
                              <div className="w-12 h-12 rounded-xl bg-green-50 text-green-600 flex items-center justify-center text-xl group-hover:bg-green-500 group-hover:text-white transition-all"><i className="fas fa-file-excel"></i></div>
                              <div>
                                  <p className="font-black text-slate-800">Excel / CSV</p>
                                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Raw Data Export</p>
                              </div>
                          </div>
                          <i className="fas fa-chevron-right text-slate-200"></i>
                      </button>
                  </div>

                  <button 
                    onClick={() => setIsReportModalOpen(false)}
                    className="w-full py-4 text-xs font-black text-slate-400 hover:text-slate-900 transition-colors uppercase tracking-widest"
                  >
                      Cancel Export
                  </button>
              </div>
          </div>
      )}
    </div>
  );
};
