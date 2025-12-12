
import React, { useEffect, useState, useContext } from 'react';
import { createPortal } from 'react-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { db } from '../services/db';
import { AuthContext } from '../services/AuthContext';
import { InventoryItem, Business, Butchery, TradingHourConfig, CostingMethod } from '../types';
import { Toast } from '../components/Toast';

interface DashboardProps {
  selectedButcheryId: string;
}

// Interceptor Component for Onboarding
const SetupInterceptor = ({ business, onComplete }: { business: Business, onComplete: (data: any) => void }) => {
    const [step, setStep] = useState(1);
    const [butcheryName, setButcheryName] = useState('Main Branch');
    const [costingMethod, setCostingMethod] = useState<CostingMethod>('AVCO');
    const [hours, setHours] = useState<TradingHourConfig[]>(db.getDefaultTradingHours());

    const updateHour = (index: number, field: string, val: any) => {
        const newHours = [...hours];
        // @ts-ignore
        newHours[index][field] = val;
        setHours(newHours);
    };

    const handleFinish = () => {
        onComplete({ butcheryName, costingMethod, tradingHours: hours });
    };

    return (
        <div className="fixed inset-0 bg-gray-900/90 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden animate-pop">
                <div className="bg-primary-600 p-8 text-white text-center">
                    <h2 className="text-2xl font-bold mb-2">Welcome to Grill Labs, {business.name}!</h2>
                    <p className="text-primary-100 text-sm">Let's configure your butchery operations.</p>
                </div>

                <div className="p-8">
                    {/* Step 1: Branch & Costing */}
                    {step === 1 && (
                        <div className="space-y-6 animate-[fadeIn_0.3s]">
                             <div>
                                 <label className="block text-xs font-bold text-gray-500 uppercase mb-1">First Branch Name</label>
                                 <input 
                                     value={butcheryName} onChange={e => setButcheryName(e.target.value)}
                                     className="w-full border-b-2 border-gray-200 focus:border-primary-500 outline-none py-2 text-xl font-bold text-gray-800 bg-transparent transition-colors"
                                 />
                             </div>

                             <div>
                                 <label className="block text-xs font-bold text-gray-500 uppercase mb-3">Costing Strategy</label>
                                 <div className="grid grid-cols-2 gap-4">
                                     <button 
                                        onClick={() => setCostingMethod('AVCO')}
                                        className={`p-4 rounded-xl border-2 text-left transition-all ${costingMethod === 'AVCO' ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-200' : 'border-gray-200 hover:border-gray-300'}`}
                                     >
                                         <div className="font-bold text-gray-900 mb-1">AVCO</div>
                                         <div className="text-xs text-gray-500">Weighted Average. Best for mixed cuts.</div>
                                     </button>
                                     <button 
                                        onClick={() => setCostingMethod('FIFO')}
                                        className={`p-4 rounded-xl border-2 text-left transition-all ${costingMethod === 'FIFO' ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-200' : 'border-gray-200 hover:border-gray-300'}`}
                                     >
                                         <div className="font-bold text-gray-900 mb-1">FIFO</div>
                                         <div className="text-xs text-gray-500">First-In First-Out. Best for batch tracking.</div>
                                     </button>
                                 </div>
                             </div>

                             <button onClick={() => setStep(2)} className="w-full bg-gray-900 text-white py-3 rounded-xl font-bold hover:bg-gray-800 transition-all">
                                 Next: Trading Hours
                             </button>
                        </div>
                    )}

                    {/* Step 2: Trading Hours */}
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
                                <button onClick={handleFinish} className="flex-1 bg-primary-600 text-white py-3 rounded-xl font-bold hover:bg-primary-700 shadow-lg shadow-primary-500/30">
                                    Launch Dashboard
                                </button>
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
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [currentBusiness, setCurrentBusiness] = useState<Business | undefined>(undefined);
  const [lowStockItems, setLowStockItems] = useState<InventoryItem[]>([]);
  const [salesData, setSalesData] = useState<{ date: string; sales: number }[]>([]);
  const [todaySales, setTodaySales] = useState(0);
  const [tradingStatus, setTradingStatus] = useState<{ status: string; message: string; startTime?: string } | null>(null);
  const [toast, setToast] = useState<{ msg: string, type: 'success' | 'error' } | null>(null);
  
  // Chart Filter
  const [chartRange, setChartRange] = useState<'week' | 'month'>('week');

  // Edit Hours Modal State
  const [isEditHoursModalOpen, setIsEditHoursModalOpen] = useState(false);
  const [editableHours, setEditableHours] = useState<TradingHourConfig[]>([]);

  useEffect(() => {
    if (!user) return;

    const loadData = () => {
      // Load Business Structure
      const bizList = db.getBusinesses(user.id);
      setBusinesses(bizList);
      
      let foundBiz: Business | undefined = undefined;
      if (selectedButcheryId) {
        const butchery = db.getButcheryById(selectedButcheryId);
        if (butchery) {
            foundBiz = db.getBusinessById(butchery.businessId);
        }
        setTradingStatus(db.getTradingStatus(selectedButcheryId));
      }
      if (!foundBiz && bizList.length > 0) {
          foundBiz = bizList[0];
      }
      setCurrentBusiness(foundBiz);

      if (selectedButcheryId) {
        // Load Sales Logic...
        const endDate = new Date();
        const startDate = new Date();
        const daysToSubtract = chartRange === 'week' ? 6 : 29;
        startDate.setDate(startDate.getDate() - daysToSubtract);
        const sales = db.getSales(selectedButcheryId, startDate.toISOString());
        
        const salesByDate = new Map<string, number>();
        for (let i = 0; i <= daysToSubtract; i++) {
          const d = new Date(startDate);
          d.setDate(d.getDate() + i);
          salesByDate.set(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), 0);
        }

        let todayTotal = 0;
        const todayStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

        sales.forEach(sale => {
          const dateKey = new Date(sale.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          if (salesByDate.has(dateKey)) {
            salesByDate.set(dateKey, (salesByDate.get(dateKey) || 0) + sale.totalAmount);
          }
          if (dateKey === todayStr) {
            todayTotal += sale.totalAmount;
          }
        });

        setTodaySales(todayTotal);
        setSalesData(Array.from(salesByDate).map(([date, sales]) => ({ date, sales })));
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
      window.location.reload(); // Simple reload to refresh all context/state
  };

  const openEditHours = () => {
    if (currentBusiness?.tradingHours) {
        setEditableHours(JSON.parse(JSON.stringify(currentBusiness.tradingHours))); // Deep copy
    } else {
        setEditableHours(db.getDefaultTradingHours());
    }
    setIsEditHoursModalOpen(true);
  };

  const updateEditableHour = (index: number, field: keyof TradingHourConfig, value: any) => {
      const newHours = [...editableHours];
      newHours[index] = { ...newHours[index], [field]: value };
      setEditableHours(newHours);
  };

  const saveTradingHours = async () => {
      if (!currentBusiness) return;
      await db.updateBusiness(currentBusiness.id, { tradingHours: editableHours });
      setToast({ msg: 'Trading hours updated successfully', type: 'success' });
      setIsEditHoursModalOpen(false);
  };

  // --- INTERCEPTOR LOGIC ---
  if (currentBusiness && currentBusiness.isSetupComplete === false) {
      return <SetupInterceptor business={currentBusiness} onComplete={handleSetupComplete} />;
  }

  return (
    <div className="space-y-8">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className="flex justify-between items-end">
        <div className="animate-pop">
          <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
          <p className="text-gray-500">Overview of your butchery performance</p>
        </div>
      </div>

      {/* Top Controls Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Sales Status Widget */}
          <div className={`p-4 rounded-xl border shadow-sm flex items-center justify-between card-interactive ${
            tradingStatus?.status === 'open' ? 'bg-green-50 border-green-200 text-green-800' : 
            tradingStatus?.status === 'closed' ? 'bg-red-50 border-red-200 text-red-800' : 
            'bg-blue-50 border-blue-200 text-blue-800'
          }`}>
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-full ${
                 tradingStatus?.status === 'open' ? 'bg-green-100 animate-pulse' : 
                 tradingStatus?.status === 'closed' ? 'bg-red-100' : 'bg-blue-100'
              }`}>
                 <i className={`fas ${
                   tradingStatus?.status === 'open' ? 'fa-door-open' : 
                   tradingStatus?.status === 'closed' ? 'fa-lock' : 'fa-clock'
                 }`}></i>
              </div>
              <div>
                <h3 className="font-bold">Sales Status: <span className="uppercase">{tradingStatus?.status || 'Unknown'}</span></h3>
                <p className="text-sm opacity-80">{tradingStatus?.message || 'Select a branch to view status'}</p>
              </div>
            </div>
            {tradingStatus?.startTime && (
              <div className="text-right">
                 <p className="text-xs uppercase font-bold opacity-60">Started At</p>
                 <p className="font-mono font-bold text-lg">{tradingStatus.startTime}</p>
              </div>
            )}
          </div>
          
          {/* Trading Hours Preview */}
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex items-center justify-between card-interactive relative group">
              {currentBusiness ? (
                  <>
                      <div className="flex items-center gap-3">
                          <div className="bg-purple-50 p-2 rounded-full text-purple-600 w-10 h-10 flex items-center justify-center">
                              <i className="fas fa-business-time text-lg"></i>
                          </div>
                          <div>
                              <h3 className="font-bold text-gray-900">Trading Hours</h3>
                              <p className="text-sm text-gray-500">
                                  {(() => {
                                      const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
                                      const config = currentBusiness.tradingHours?.find(h => h.day === today);
                                      return config?.isOpen 
                                          ? `${today}: ${config.openTime} - ${config.closeTime}`
                                          : `${today}: Closed`;
                                  })()}
                              </p>
                          </div>
                      </div>
                      <button 
                          onClick={openEditHours}
                          className="absolute top-4 right-4 text-gray-400 hover:text-primary-600 bg-gray-50 hover:bg-white border border-transparent hover:border-gray-200 p-2 rounded-lg transition-all"
                          title="Edit Trading Hours"
                      >
                          <i className="fas fa-pencil-alt"></i>
                      </button>
                  </>
              ) : (
                  <div className="opacity-50">No Business Selected</div>
              )}
          </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between card-interactive" style={{ animationDelay: '100ms' }}>
          <div>
            <p className="text-sm font-medium text-gray-500">Today's Sales</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">R{todaySales.toFixed(2)}</p>
          </div>
          <div className="bg-green-50 p-3 rounded-full text-green-600 transform transition-transform group-hover:rotate-12">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between card-interactive" style={{ animationDelay: '200ms' }}>
          <div>
            <p className="text-sm font-medium text-gray-500">Low Stock Items</p>
            <p className={`text-3xl font-bold mt-1 ${lowStockItems.length > 0 ? 'text-red-600 animate-pulse' : 'text-gray-900'}`}>{lowStockItems.length}</p>
          </div>
          <div className={`p-3 rounded-full ${lowStockItems.length > 0 ? 'bg-red-50 text-red-600' : 'bg-gray-50 text-gray-600'}`}>
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between card-interactive" style={{ animationDelay: '300ms' }}>
          <div>
            <p className="text-sm font-medium text-gray-500">Businesses</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{businesses.length}</p>
          </div>
          <div className="bg-blue-50 p-3 rounded-full text-blue-600">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 card-interactive">
        <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-gray-900">Revenue Overview</h3>
            <div className="flex bg-gray-100 p-1 rounded-lg">
                <button 
                  onClick={() => setChartRange('week')}
                  className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${chartRange === 'week' ? 'bg-white shadow text-primary-600' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    Week
                </button>
                <button 
                  onClick={() => setChartRange('month')}
                  className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${chartRange === 'month' ? 'bg-white shadow text-primary-600' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    Month
                </button>
            </div>
        </div>
        <div className="h-80">
           <ResponsiveContainer width="100%" height="100%">
             <BarChart data={salesData}>
               <CartesianGrid strokeDasharray="3 3" vertical={false} />
               <XAxis dataKey="date" axisLine={false} tickLine={false} dy={10} fontSize={12} />
               <YAxis axisLine={false} tickLine={false} fontSize={12} />
               <Tooltip cursor={{fill: '#f3f4f6'}} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'}} />
               <Bar dataKey="sales" fill="#16a34a" radius={[4, 4, 0, 0]} barSize={chartRange === 'week' ? 50 : 15} animationDuration={1500} />
             </BarChart>
           </ResponsiveContainer>
        </div>
      </div>
      
      {/* Low Stock Alert */}
      {lowStockItems.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 card-interactive">
          <h3 className="text-red-800 font-bold flex items-center gap-2 mb-4">
            <svg className="w-5 h-5 animate-pulse" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
            Critical Stock Alerts
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {lowStockItems.map(item => (
              <div key={item.id} className="bg-white p-4 rounded-lg border border-red-100 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex justify-between items-start">
                  <h4 className="font-bold text-gray-900">{item.name}</h4>
                  <span className="text-xs bg-red-100 text-red-800 px-2 py-0.5 rounded font-bold animate-pulse">LOW</span>
                </div>
                <div className="mt-2 text-sm">
                  <p className="text-gray-600">Current: <span className="font-bold text-red-600">{item.currentStockLevel} kg</span></p>
                  <p className="text-gray-400">Min Required: {item.minStockLevel} kg</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit Hours Modal */}
      {isEditHoursModalOpen && createPortal(
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[70] p-4 animate-[fadeIn_0.2s_ease-out]">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden animate-pop flex flex-col max-h-[90vh]">
              <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 flex-shrink-0">
                <div>
                    <h3 className="font-bold text-lg text-gray-800">Edit Trading Hours</h3>
                    <p className="text-xs text-gray-500">Configure when sales can be processed.</p>
                </div>
                <button onClick={() => setIsEditHoursModalOpen(false)} className="text-gray-400 hover:text-gray-600 btn-interactive text-2xl leading-none">&times;</button>
              </div>
              
              <div className="p-6 overflow-y-auto custom-scrollbar">
                  <div className="space-y-4">
                    {editableHours.map((h, i) => (
                        <div key={h.day} className="flex items-center gap-3 p-3 rounded-lg border border-gray-100 hover:border-primary-100 transition-colors">
                            <div className="w-28 font-bold text-gray-700">{h.day}</div>
                            <div className="flex items-center gap-2">
                                <label className="relative inline-flex items-center cursor-pointer">
                                  <input type="checkbox" className="sr-only peer" checked={h.isOpen} onChange={e => updateEditableHour(i, 'isOpen', e.target.checked)} />
                                  <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                                </label>
                            </div>
                            <div className={`flex items-center gap-2 transition-opacity ${h.isOpen ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
                                <input 
                                    type="time" 
                                    value={h.openTime} 
                                    onChange={e => updateEditableHour(i, 'openTime', e.target.value)} 
                                    className="border border-gray-300 rounded px-2 py-1 text-sm outline-none focus:border-primary-500" 
                                />
                                <span className="text-gray-400">-</span>
                                <input 
                                    type="time" 
                                    value={h.closeTime} 
                                    onChange={e => updateEditableHour(i, 'closeTime', e.target.value)} 
                                    className="border border-gray-300 rounded px-2 py-1 text-sm outline-none focus:border-primary-500" 
                                />
                            </div>
                        </div>
                    ))}
                  </div>
              </div>

              <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex gap-3 justify-end">
                  <button onClick={() => setIsEditHoursModalOpen(false)} className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-gray-700 font-bold hover:bg-gray-50">
                      Cancel
                  </button>
                  <button onClick={saveTradingHours} className="px-6 py-2 bg-primary-600 text-white rounded-lg font-bold shadow hover:bg-primary-700">
                      Save Schedule
                  </button>
              </div>
            </div>
          </div>,
          document.body
      )}
    </div>
  );
};
