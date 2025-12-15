
import React, { useState, useEffect } from 'react';
import { db } from '../services/db';
import { Sale } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { Toast } from '../components/Toast';

interface SalesHistoryProps {
  selectedButcheryId: string;
}

const ITEM_TYPES = ['All', 'Beef', 'Chicken', 'Pork', 'Lamb', 'Mince', 'Sausages', 'Offal', 'Other'];

// Custom colors for different item types for the chart
const TYPE_COLORS: Record<string, string> = {
  'Beef': '#EF4444',   // Red
  'Chicken': '#F59E0B', // Amber
  'Pork': '#EC4899',   // Pink
  'Lamb': '#8B5CF6',   // Violet
  'Mince': '#7F1D1D',  // Dark Red
  'Sausages': '#92400E', // Brown
  'Offal': '#6B7280',  // Gray
  'Other': '#3B82F6',  // Blue
  'Drinks': '#10B981', // Emerald
  'Snacks': '#6366F1', // Indigo
  'Spices': '#F97316', // Orange
};

const DEFAULT_COLOR = '#9CA3AF';

export const SalesHistory: React.FC<SalesHistoryProps> = ({ selectedButcheryId }) => {
  const [sales, setSales] = useState<Sale[]>([]);
  const [filter, setFilter] = useState<'today' | 'week' | 'month'>('week');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [expandedSaleId, setExpandedSaleId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string, type: 'success' } | null>(null);

  // Computed Date Range for Export
  const [dateRange, setDateRange] = useState<{ start: Date, end: Date }>({ start: new Date(), end: new Date() });

  useEffect(() => {
    const load = () => {
      const today = new Date();
      let start: Date;
      
      if (filter === 'today') {
        start = new Date(today.setHours(0,0,0,0));
      } else if (filter === 'week') {
        start = new Date(today.setDate(today.getDate() - 7));
      } else {
        start = new Date(today.setMonth(today.getMonth() - 1));
      }
      
      setDateRange({ start, end: new Date() });
      setSales(db.getSales(selectedButcheryId, start.toISOString()));
    };
    load();
    const unsub = db.subscribe(load);
    return unsub;
  }, [selectedButcheryId, filter]);

  const toggleExpand = (saleId: string) => {
    setExpandedSaleId(prev => prev === saleId ? null : saleId);
  };

  const handleExportCSV = () => {
      const csvContent = db.exportSalesToCSV(selectedButcheryId, dateRange.start.toISOString());
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `sales_report_${filter}_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setToast({ msg: 'Sales report downloaded!', type: 'success' });
  };

  // Filter items based on selection for Analytics Calculations
  const getRelevantItems = () => {
    return sales.flatMap(sale => sale.items).filter(item => 
      selectedType === 'All' || item.type === selectedType
    );
  };

  const relevantItems = getRelevantItems();

  // KPIs
  const totalRevenue = relevantItems.reduce((sum, item) => sum + (item.priceAtSale * item.quantity), 0);
  const totalCost = relevantItems.reduce((sum, item) => sum + ((item.costPrice || 0) * item.quantity), 0);
  const grossProfit = totalRevenue - totalCost;
  const profitMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

  // Data for Charts
  // 1. Sales Distribution by Type
  const salesByTypeMap = new Map<string, number>();
  
  sales.forEach(sale => {
    sale.items.forEach(item => {
      if (selectedType === 'All' || item.type === selectedType) {
        const key = item.type;
        salesByTypeMap.set(key, (salesByTypeMap.get(key) || 0) + (item.priceAtSale * item.quantity));
      }
    });
  });

  const salesByTypeData = Array.from(salesByTypeMap)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  // 2. Top Items Data
  const itemMap = new Map<string, number>();
  relevantItems.forEach(item => {
    itemMap.set(item.name, (itemMap.get(item.name) || 0) + item.quantity);
  });
  const topItemsData = Array.from(itemMap)
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  // Filter Transactions for Table
  const filteredTransactions = selectedType === 'All' 
    ? sales 
    : sales.filter(s => s.items.some(i => i.type === selectedType));

  return (
    <div className="space-y-8">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      <div className="flex flex-col md:flex-row justify-between items-center gap-4 animate-pop">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Analytics & Sales</h2>
          <p className="text-gray-500">Deep dive into your business performance</p>
        </div>
        <div className="flex flex-wrap gap-3 items-center">
          <button 
            onClick={handleExportCSV}
            className="btn-interactive bg-white border border-gray-200 text-gray-600 px-4 py-1.5 rounded-lg text-sm font-bold shadow-sm hover:bg-gray-50 flex items-center gap-2"
          >
             <i className="fas fa-download"></i> Report
          </button>

          {/* Item Type Filter */}
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm px-3 py-1.5 btn-interactive cursor-default">
             <span className="text-xs text-gray-400 mr-2 font-semibold uppercase">Filter By:</span>
             <select 
               value={selectedType}
               onChange={(e) => setSelectedType(e.target.value)}
               className="bg-transparent border-none text-sm font-medium text-gray-700 focus:ring-0 cursor-pointer outline-none"
             >
               {ITEM_TYPES.map(t => (
                 <option key={t} value={t}>{t}</option>
               ))}
             </select>
          </div>

          {/* Date Filter */}
          <div className="bg-white p-1 rounded-lg border border-gray-200 shadow-sm flex">
            {(['today', 'week', 'month'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`btn-interactive px-4 py-1.5 rounded-md text-sm font-medium capitalize ${
                  filter === f 
                    ? 'bg-primary-100 text-primary-700 shadow-sm' 
                    : 'text-gray-500 hover:bg-gray-50'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 card-interactive" style={{ animationDelay: '100ms' }}>
          <p className="text-sm font-medium text-gray-500">Revenue {selectedType !== 'All' && `(${selectedType})`}</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">R{totalRevenue.toFixed(2)}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 card-interactive" style={{ animationDelay: '200ms' }}>
          <p className="text-sm font-medium text-gray-500">Gross Profit</p>
          <p className="text-3xl font-bold text-green-600 mt-2">R{grossProfit.toFixed(2)}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 card-interactive" style={{ animationDelay: '300ms' }}>
          <p className="text-sm font-medium text-gray-500">Profit Margin</p>
          <p className="text-3xl font-bold text-blue-600 mt-2">{profitMargin.toFixed(1)}%</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 card-interactive" style={{ animationDelay: '400ms' }}>
          <p className="text-sm font-medium text-gray-500">Total Orders</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{filteredTransactions.length}</p>
        </div>
      </div>

      {/* Multi-colored Bar Chart */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 card-interactive">
        <h3 className="text-lg font-bold text-gray-900 mb-6">
          Total Sales by Item Type
        </h3>
        <div className="h-96">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={salesByTypeData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" axisLine={false} tickLine={false} />
              <YAxis axisLine={false} tickLine={false} tickFormatter={(value) => `R${value}`} />
              <Tooltip 
                cursor={{ fill: '#f3f4f6' }}
                formatter={(value: number) => [`R${value.toFixed(2)}`, 'Revenue']}
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={60} animationDuration={1500}>
                {salesByTypeData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={TYPE_COLORS[entry.name] || DEFAULT_COLOR} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sales Distribution Pie */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 card-interactive">
          <h3 className="text-lg font-bold text-gray-900 mb-6">
             Sales Distribution
          </h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={salesByTypeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  fill="#8884d8"
                  paddingAngle={5}
                  dataKey="value"
                  animationDuration={1500}
                >
                  {salesByTypeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={TYPE_COLORS[entry.name] || DEFAULT_COLOR} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => `R${value.toFixed(2)}`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Items Bar */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 card-interactive">
          <h3 className="text-lg font-bold text-gray-900 mb-6">Top Selling Items (Qty)</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topItemsData} layout="vertical" margin={{ left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" width={100} tick={{fontSize: 12}} />
                <Tooltip cursor={{fill: 'transparent'}} />
                <Bar dataKey="quantity" fill="#EA580C" radius={[0, 4, 4, 0]} barSize={30} animationDuration={1500} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Transaction List */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden card-interactive">
        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
          <h3 className="font-bold text-gray-900">Transaction History</h3>
          <span className="text-xs text-gray-500">Click a transaction to view details</span>
        </div>
        
        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-white border-b border-gray-100">
              <tr>
                <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase">Date & Time</th>
                <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase">Sale ID</th>
                <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase">Sold By</th>
                <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase text-center">Method</th>
                <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase text-right">Items</th>
                <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase text-right">Total</th>
                <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredTransactions.map((sale, idx) => {
                 const isExpanded = expandedSaleId === sale.id;
                 const borderColor = sale.paymentMethod === 'card' ? 'border-l-4 border-blue-500' : 'border-l-4 border-green-500';
                 const rowBg = sale.paymentMethod === 'card' ? 'bg-blue-50/30' : 'bg-green-50/30';
                 
                 return (
                  <React.Fragment key={sale.id}>
                    <tr 
                      onClick={() => toggleExpand(sale.id)}
                      className={`row-interactive cursor-pointer border-b border-gray-50 ${borderColor} ${isExpanded ? 'bg-gray-50' : rowBg} animate-[slideUp_0.3s_ease-out]`}
                      style={{ animationDelay: `${idx * 30}ms` }}
                    >
                      <td className="px-6 py-4 text-sm text-gray-600">
                        <div className="font-medium text-gray-900">{new Date(sale.timestamp).toLocaleDateString()}</div>
                        <div className="text-xs text-gray-400">{new Date(sale.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500 font-mono">{sale.id.split('-').slice(1).join('-')}</td>
                      <td className="px-6 py-4">
                          <div className="font-medium text-gray-900 text-sm">{sale.cashierName || 'Unknown'}</div>
                          <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${
                              sale.cashierRole === 'owner' ? 'bg-purple-100 text-purple-700' :
                              sale.cashierRole === 'manager' ? 'bg-blue-100 text-blue-700' :
                              'bg-gray-100 text-gray-600'
                          }`}>
                              {sale.cashierRole || 'Staff'}
                          </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`text-xs font-bold px-2 py-1 rounded uppercase ${sale.paymentMethod === 'card' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                          {sale.paymentMethod || 'Cash'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right text-sm text-gray-600">
                        {sale.items.length}
                      </td>
                      <td className="px-6 py-4 text-sm font-bold text-gray-900 text-right">R{sale.totalAmount.toFixed(2)}</td>
                      <td className="px-6 py-4 text-center">
                        <button className="text-gray-400 hover:text-primary-600 transition-colors btn-interactive p-1 rounded-full">
                           <i className={`fas fa-chevron-${isExpanded ? 'up' : 'down'}`}></i>
                        </button>
                      </td>
                    </tr>
                    
                    {/* Expanded Details Row */}
                    {isExpanded && (
                      <tr className="bg-gray-50 border-b border-gray-200 animate-[fadeIn_0.3s]">
                         <td colSpan={7} className="px-6 py-4">
                           <div className="bg-white rounded-lg border border-gray-200 shadow-inner p-4">
                              <h4 className="font-bold text-sm text-gray-700 mb-3 uppercase tracking-wide">Items Breakdown</h4>
                              <table className="w-full text-sm">
                                <thead>
                                   <tr className="text-gray-500 border-b border-gray-100">
                                      <th className="text-left py-2">Item Name</th>
                                      <th className="text-left py-2">Type</th>
                                      <th className="text-right py-2">Qty</th>
                                      <th className="text-right py-2">Price</th>
                                      <th className="text-right py-2">Total</th>
                                   </tr>
                                </thead>
                                <tbody>
                                   {sale.items.map((item, idx) => (
                                     <tr key={idx} className="border-b border-gray-50 last:border-0">
                                        <td className="py-2 text-gray-800">{item.name}</td>
                                        <td className="py-2 text-gray-500 text-xs uppercase">{item.type}</td>
                                        <td className="py-2 text-right text-gray-600">{item.quantity}</td>
                                        <td className="py-2 text-right text-gray-600">R{item.priceAtSale.toFixed(2)}</td>
                                        <td className="py-2 text-right font-medium text-gray-900">R{(item.quantity * item.priceAtSale).toFixed(2)}</td>
                                     </tr>
                                   ))}
                                </tbody>
                                <tfoot>
                                   <tr>
                                      <td colSpan={4} className="py-3 text-right font-bold text-gray-600">Total Transaction</td>
                                      <td className="py-3 text-right font-bold text-primary-600 text-lg">R{sale.totalAmount.toFixed(2)}</td>
                                   </tr>
                                </tfoot>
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

        {/* Mobile List View */}
        <div className="md:hidden">
            {filteredTransactions.map((sale, idx) => {
                const isExpanded = expandedSaleId === sale.id;
                
                return (
                    <div key={sale.id} className="border-b border-gray-100 last:border-0">
                        <div 
                            onClick={() => toggleExpand(sale.id)}
                            className={`p-4 active:bg-gray-50 transition-colors ${isExpanded ? 'bg-gray-50' : ''}`}
                        >
                            <div className="flex justify-between items-start mb-2">
                                <div>
                                    <div className="font-bold text-gray-900">{new Date(sale.timestamp).toLocaleDateString()}</div>
                                    <div className="text-xs text-gray-500 mb-1">{new Date(sale.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} • #{sale.id.split('-').slice(1,2).join('')}</div>
                                    {/* Mobile: Show cashier info */}
                                    <div className="text-[10px] text-gray-400 font-medium">
                                        Sold by: <span className="text-gray-600">{sale.cashierName || 'Unknown'}</span>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="font-bold text-lg text-gray-900">R{sale.totalAmount.toFixed(2)}</div>
                                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${sale.paymentMethod === 'card' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                                        {sale.paymentMethod || 'Cash'}
                                    </span>
                                </div>
                            </div>
                            <div className="flex justify-between items-center text-xs text-gray-500">
                                <span>{sale.items.length} Items</span>
                                <i className={`fas fa-chevron-${isExpanded ? 'up' : 'down'}`}></i>
                            </div>
                        </div>

                        {isExpanded && (
                            <div className="bg-gray-50 px-4 pb-4 animate-[fadeIn_0.3s]">
                                <div className="bg-white rounded-lg border border-gray-200 p-3 shadow-sm">
                                    {sale.items.map((item, idx) => (
                                        <div key={idx} className="flex justify-between py-2 border-b border-gray-50 last:border-0 text-sm">
                                            <div>
                                                <div className="text-gray-800 font-medium">{item.name}</div>
                                                <div className="text-xs text-gray-500">{item.quantity} x R{item.priceAtSale}</div>
                                            </div>
                                            <div className="font-bold text-gray-700">
                                                R{(item.quantity * item.priceAtSale).toFixed(2)}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                );
            })}
        </div>

        {filteredTransactions.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">No transactions found for this period.</p>
          </div>
        )}
      </div>
    </div>
  );
};
