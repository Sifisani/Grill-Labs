
import React, { useEffect, useState, useContext } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { db } from '../services/db';
import { AuthContext } from '../services/AuthContext';
import { InventoryItem, Business, Butchery, TradingHourConfig, CostingMethod } from '../types';
import { Toast } from '../components/Toast';

interface DashboardProps {
  selectedButcheryId: string;
}

export const Dashboard: React.FC<DashboardProps> = ({ selectedButcheryId }) => {
  const { user } = useContext(AuthContext);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [currentBusiness, setCurrentBusiness] = useState<Business | undefined>(undefined);
  const [lowStockItems, setLowStockItems] = useState<InventoryItem[]>([]);
  const [salesData, setSalesData] = useState<{ date: string; sales: number }[]>([]);
  const [todaySales, setTodaySales] = useState(0);
  const [tradingStatus, setTradingStatus] = useState<{ status: string; message: string; startTime?: string } | null>(null);
  const [toast, setToast] = useState<{ msg: string, type: 'success' | 'error' } | null>(null);
  
  // Chart Filter
  const [chartRange, setChartRange] = useState<'week' | 'month'>('week');

  // Forms State
  const [showBizForm, setShowBizForm] = useState(false);
  const [showBranchForm, setShowBranchForm] = useState(false);
  const [showHoursModal, setShowHoursModal] = useState(false);
  const [editingBizId, setEditingBizId] = useState<string | null>(null);
  const [editingHours, setEditingHours] = useState<TradingHourConfig[]>([]);
  
  const [newBizName, setNewBizName] = useState('');
  const [newBizAddress, setNewBizAddress] = useState('');
  const [newBizContact, setNewBizContact] = useState('');
  const [newBizCosting, setNewBizCosting] = useState<CostingMethod>('AVCO');
  
  const [selectedBizForBranch, setSelectedBizForBranch] = useState<string>('');
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchLoc, setNewBranchLoc] = useState('');

  useEffect(() => {
    if (!user) return;

    const loadData = () => {
      // Load Business Structure
      const bizList = db.getBusinesses(user.id);
      setBusinesses(bizList);
      
      // Auto-select business for branch creation form if none selected
      if (!selectedBizForBranch && bizList.length > 0) {
          setSelectedBizForBranch(bizList[0].id);
      }

      // Determine Current Business Context
      let foundBiz: Business | undefined = undefined;
      if (selectedButcheryId) {
        const butchery = db.getButcheryById(selectedButcheryId);
        if (butchery) {
            foundBiz = db.getBusinessById(butchery.businessId);
        }
        // Trading Status (depends on butchery)
        setTradingStatus(db.getTradingStatus(selectedButcheryId));
      }
      
      // Fallback: Use first business if specific butchery context isn't ready or found
      if (!foundBiz && bizList.length > 0) {
          foundBiz = bizList[0];
      }
      setCurrentBusiness(foundBiz);

      if (selectedButcheryId) {
        // Load Sales for Chart
        const endDate = new Date();
        const startDate = new Date();
        
        // Dynamic Range Logic
        const daysToSubtract = chartRange === 'week' ? 6 : 29;
        startDate.setDate(startDate.getDate() - daysToSubtract);
        
        const sales = db.getSales(selectedButcheryId, startDate.toISOString());
        
        const salesByDate = new Map<string, number>();
        // Init days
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

        // Low Stock
        const inventory = db.getInventory(selectedButcheryId);
        setLowStockItems(inventory.filter(i => i.currentStockLevel <= i.minStockLevel));
      }
    };

    loadData();
    const unsubscribe = db.subscribe(loadData);
    return unsubscribe;
  }, [user, selectedButcheryId, chartRange]);

  const handleCreateBusiness = (e: React.FormEvent) => {
    e.preventDefault();
    if(user) {
      db.createBusiness({ 
          name: newBizName, 
          address: newBizAddress, 
          contactNumber: newBizContact, 
          ownerId: user.id,
          costingMethod: newBizCosting
      });
      setShowBizForm(false);
      setNewBizName(''); setNewBizAddress(''); setNewBizContact(''); setNewBizCosting('AVCO');
    }
  };

  const handleCreateBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBizForBranch) return; // Prevention
    db.createButchery({ name: newBranchName, location: newBranchLoc, businessId: selectedBizForBranch });
    setShowBranchForm(false);
    setNewBranchName(''); setNewBranchLoc('');
  };

  const openHoursModal = (biz: Business) => {
    setEditingBizId(biz.id);
    const hours = (biz.tradingHours && biz.tradingHours.length > 0) 
      ? biz.tradingHours 
      : db.getDefaultTradingHours(); 
    setEditingHours(hours);
    setShowHoursModal(true);
  };

  const handleSaveHours = () => {
    if (editingBizId) {
      db.updateBusiness(editingBizId, { tradingHours: editingHours });
      setShowHoursModal(false);
      setToast({ msg: 'Trading hours updated successfully', type: 'success' });
    }
  };

  const updateHourRow = (index: number, field: keyof TradingHourConfig, value: any) => {
    const newHours = [...editingHours];
    newHours[index] = { ...newHours[index], [field]: value };
    setEditingHours(newHours);
  };

  const toggleCostingMethod = (biz: Business) => {
      const newMethod = biz.costingMethod === 'FIFO' ? 'AVCO' : 'FIFO';
      if (confirm(`Switching costing method to ${newMethod}. This will affect how future stock costs are calculated. Continue?`)) {
          db.updateBusiness(biz.id, { costingMethod: newMethod });
          setToast({ msg: `Method switched to ${newMethod}`, type: 'success' });
      }
  };

  return (
    <div className="space-y-8">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className="flex justify-between items-end">
        <div className="animate-pop">
          <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
          <p className="text-gray-500">Overview of your butchery performance</p>
        </div>
        <div className="flex gap-2">
           <button onClick={() => setShowBizForm(true)} className="btn-interactive text-sm bg-primary-600 text-white px-4 py-2 rounded-lg font-medium">
             + New Business
           </button>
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

          {/* Quick Trading Hours Edit Card */}
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex items-center justify-between card-interactive">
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
                        onClick={() => openHoursModal(currentBusiness)}
                        className="btn-interactive bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm font-bold hover:bg-gray-50 hover:text-primary-600 transition-colors shadow-sm"
                    >
                        Edit
                    </button>
                  </>
              ) : (
                  <div className="flex items-center gap-3 w-full opacity-60">
                      <div className="bg-gray-100 p-2 rounded-full text-gray-400 w-10 h-10 flex items-center justify-center">
                          <i className="fas fa-store-slash"></i>
                      </div>
                      <div>
                          <h3 className="font-bold text-gray-600">No Business Selected</h3>
                          <p className="text-sm text-gray-400">Create a business to configure hours.</p>
                      </div>
                  </div>
              )}
          </div>
      </div>

      {/* Forms Modal Overlay */}
      {(showBizForm || showBranchForm) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 animate-[fadeIn_0.2s_ease-out]">
            {showBizForm && (
                <div className="bg-white rounded-xl shadow-2xl border border-gray-100 animate-pop max-w-lg w-full max-h-[90vh] flex flex-col">
                <div className="p-6 border-b border-gray-100">
                    <h3 className="font-bold text-lg text-gray-900">Register New Business</h3>
                </div>
                <div className="p-6 overflow-y-auto custom-scrollbar">
                    <form onSubmit={handleCreateBusiness} className="grid grid-cols-1 gap-4">
                        <input placeholder="Business Name" className="border p-2 rounded focus:ring-2 focus:ring-primary-500 outline-none transition-all" value={newBizName} onChange={e => setNewBizName(e.target.value)} required />
                        <input placeholder="Contact Number" className="border p-2 rounded focus:ring-2 focus:ring-primary-500 outline-none transition-all" value={newBizContact} onChange={e => setNewBizContact(e.target.value)} required />
                        <input placeholder="Address" className="border p-2 rounded focus:ring-2 focus:ring-primary-500 outline-none transition-all" value={newBizAddress} onChange={e => setNewBizAddress(e.target.value)} required />
                        
                        <div className="mt-2 bg-gray-50 p-4 rounded-xl border border-gray-100">
                            <label className="block text-xs font-bold text-gray-600 uppercase mb-3 flex items-center gap-2">
                                <i className="fas fa-coins text-primary-500"></i>
                                Inventory Costing Strategy
                            </label>
                            
                            <div className="grid grid-cols-2 gap-3 mb-4">
                                <div 
                                    onClick={() => setNewBizCosting('AVCO')}
                                    className={`cursor-pointer rounded-xl p-3 border-2 transition-all relative ${newBizCosting === 'AVCO' ? 'border-primary-500 bg-white shadow-md transform scale-105' : 'border-gray-200 bg-gray-50 opacity-70 hover:opacity-100'}`}
                                >
                                    {newBizCosting === 'AVCO' && <div className="absolute -top-2 -right-2 bg-primary-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px]"><i className="fas fa-check"></i></div>}
                                    <div className="font-bold text-sm text-gray-800 mb-1">AVCO</div>
                                    <div className="text-[10px] text-gray-500 leading-tight">Weighted Avg. Recommended for mixed meat.</div>
                                </div>

                                <div 
                                    onClick={() => setNewBizCosting('FIFO')}
                                    className={`cursor-pointer rounded-xl p-3 border-2 transition-all relative ${newBizCosting === 'FIFO' ? 'border-blue-500 bg-white shadow-md transform scale-105' : 'border-gray-200 bg-gray-50 opacity-70 hover:opacity-100'}`}
                                >
                                    {newBizCosting === 'FIFO' && <div className="absolute -top-2 -right-2 bg-blue-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px]"><i className="fas fa-check"></i></div>}
                                    <div className="font-bold text-sm text-gray-800 mb-1">FIFO</div>
                                    <div className="text-[10px] text-gray-500 leading-tight">First-In First-Out. Best for distinct batches.</div>
                                </div>
                            </div>

                            <div className="bg-white p-3 rounded-lg border border-gray-200 text-xs shadow-sm">
                                <div className="flex items-center gap-2 text-gray-400 font-bold uppercase text-[10px] mb-2 border-b border-gray-100 pb-1">
                                    <i className="fas fa-calculator"></i> Real-world Scenario: 10kg @ R100 + 10kg @ R120
                                </div>
                                
                                {newBizCosting === 'AVCO' ? (
                                    <div>
                                        <p className="text-gray-600 mb-1">Prices are blended into one average.</p>
                                        <div className="bg-primary-50 text-primary-800 p-2 rounded border border-primary-100 font-mono font-bold text-center">
                                            New Cost: R110.00 / kg
                                        </div>
                                    </div>
                                ) : (
                                    <div>
                                        <p className="text-gray-600 mb-1">Prices remain separate per batch.</p>
                                        <div className="bg-blue-50 text-blue-800 p-2 rounded border border-blue-100 font-mono font-bold text-center">
                                            Next Sale Cost: R100.00 / kg
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-gray-100">
                            <button type="button" onClick={() => setShowBizForm(false)} className="btn-interactive px-4 py-2 text-gray-600 bg-gray-100 rounded">Cancel</button>
                            <button type="submit" className="btn-interactive bg-primary-600 text-white px-4 py-2 rounded font-bold shadow-md">Create Business</button>
                        </div>
                    </form>
                </div>
                </div>
            )}

            {showBranchForm && (
                <div className="bg-white p-6 rounded-xl shadow-2xl border border-gray-100 animate-pop max-w-lg w-full">
                <h3 className="font-bold text-lg mb-4">Add Branch</h3>
                <form onSubmit={handleCreateBranch} className="grid grid-cols-1 gap-4">
                    <input placeholder="Branch Name" className="border p-2 rounded focus:ring-2 focus:ring-primary-500 outline-none transition-all" value={newBranchName} onChange={e => setNewBranchName(e.target.value)} required />
                    <input placeholder="Location" className="border p-2 rounded focus:ring-2 focus:ring-primary-500 outline-none transition-all" value={newBranchLoc} onChange={e => setNewBranchLoc(e.target.value)} required />
                    <div className="flex justify-end gap-2 mt-2">
                    <button type="button" onClick={() => setShowBranchForm(false)} className="btn-interactive px-4 py-2 text-gray-600 bg-gray-100 rounded">Cancel</button>
                    <button type="submit" className="btn-interactive bg-primary-600 text-white px-4 py-2 rounded">Add Branch</button>
                    </div>
                </form>
                </div>
            )}
        </div>
      )}

      {/* Trading Hours Modal */}
      {showHoursModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] animate-pop">
             <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                <h3 className="font-bold text-lg text-gray-900">Configure Trading Hours</h3>
                <button onClick={() => setShowHoursModal(false)} className="text-gray-400 hover:text-gray-600 btn-interactive w-8 h-8 rounded-full flex items-center justify-center">
                  <i className="fas fa-times text-xl"></i>
                </button>
             </div>
             <div className="p-6 overflow-y-auto">
               <div className="space-y-3">
                 <div className="grid grid-cols-4 gap-4 font-bold text-xs text-gray-500 uppercase mb-2 text-center">
                   <span className="text-left">Day</span>
                   <span>Open?</span>
                   <span>Open Time</span>
                   <span>Close Time</span>
                 </div>
                 {editingHours.map((dayConfig, idx) => (
                   <div key={dayConfig.day} className={`grid grid-cols-4 gap-4 items-center p-3 rounded-lg border transition-all duration-300 ${dayConfig.isOpen ? 'bg-white border-gray-200' : 'bg-gray-50 border-transparent opacity-75'}`}>
                     <div className="font-medium text-gray-900">{dayConfig.day}</div>
                     <div className="flex justify-center">
                        <button 
                          type="button"
                          onClick={() => updateHourRow(idx, 'isOpen', !dayConfig.isOpen)}
                          className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${dayConfig.isOpen ? 'bg-primary-600' : 'bg-gray-200'}`}
                        >
                          <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${dayConfig.isOpen ? 'translate-x-5' : 'translate-x-0'}`} />
                        </button>
                     </div>
                     <div>
                       <input 
                         type="time" 
                         disabled={!dayConfig.isOpen}
                         value={dayConfig.openTime}
                         onChange={(e) => updateHourRow(idx, 'openTime', e.target.value)}
                         className="border border-gray-300 rounded px-2 py-1 w-full disabled:opacity-50 text-sm focus:ring-1 focus:ring-primary-500 outline-none transition-all" 
                       />
                     </div>
                     <div>
                       <input 
                         type="time" 
                         disabled={!dayConfig.isOpen}
                         value={dayConfig.closeTime}
                         onChange={(e) => updateHourRow(idx, 'closeTime', e.target.value)}
                         className="border border-gray-300 rounded px-2 py-1 w-full disabled:opacity-50 text-sm focus:ring-1 focus:ring-primary-500 outline-none transition-all" 
                       />
                     </div>
                   </div>
                 ))}
               </div>
               <div className="bg-blue-50 text-blue-800 p-4 rounded-lg text-xs mt-6 flex items-start gap-2 animate-[pulse_3s_infinite]">
                 <i className="fas fa-info-circle mt-0.5"></i>
                 <p>
                   The system automatically closes sales <strong>3 hours</strong> after the configured closing time. 
                   Ensure your closing times are accurate to prevent sales lockouts.
                 </p>
               </div>
             </div>
             <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3">
               <button onClick={() => setShowHoursModal(false)} className="btn-interactive px-4 py-2 text-gray-600 font-medium bg-white border border-gray-200 rounded-lg">Cancel</button>
               <button onClick={handleSaveHours} className="btn-interactive bg-primary-600 text-white px-6 py-2 rounded-lg font-medium shadow-lg shadow-primary-500/30">Save Configuration</button>
             </div>
          </div>
        </div>
      )}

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

      {/* Businesses List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {businesses.map(biz => (
          <div key={biz.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 card-interactive">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="font-bold text-lg text-gray-900">{biz.name}</h3>
                <p className="text-sm text-gray-500">{biz.address}</p>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => openHoursModal(biz)}
                  className="btn-interactive text-xs bg-gray-100 text-gray-700 px-3 py-1 rounded-full font-medium hover:bg-gray-200 transition flex items-center gap-1"
                  title="Configure Trading Hours"
                >
                  <i className="fas fa-clock"></i> Hours
                </button>
                <button 
                  onClick={() => { setSelectedBizForBranch(biz.id); setShowBranchForm(true); }}
                  className="btn-interactive text-xs bg-primary-50 text-primary-700 px-3 py-1 rounded-full font-medium hover:bg-primary-100 transition"
                >
                  + Branch
                </button>
              </div>
            </div>
            
            <div className="flex justify-between items-center mb-3 text-xs">
                <span className="text-gray-400 uppercase font-bold tracking-wider">Method: {biz.costingMethod || 'AVCO'}</span>
                <button onClick={() => toggleCostingMethod(biz)} className="text-primary-600 hover:underline">Change</button>
            </div>

            <div className="space-y-3">
               <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Branches</h4>
               {db.getButcheries(biz.id).map(b => (
                 <div key={b.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer">
                   <span className="font-medium text-sm text-gray-700">{b.name}</span>
                   <span className="text-xs text-gray-500">{b.location}</span>
                 </div>
               ))}
               {db.getButcheries(biz.id).length === 0 && <p className="text-sm text-gray-400 italic">No branches yet.</p>}
            </div>
          </div>
        ))}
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
    </div>
  );
};
