
import React, { useEffect, useState, useContext } from 'react';
import { db } from '../services/db';
import { AuthContext } from '../services/AuthContext';
import { InventoryItem, Business, Butchery, TradingHourConfig, CostingMethod, SystemActivity } from '../types';
import { Toast } from '../components/Toast';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface DashboardProps {
  selectedButcheryId: string;
  onNavigateToLowStock?: () => void;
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

export const Dashboard: React.FC<DashboardProps> = ({ selectedButcheryId, onNavigateToLowStock }) => {
  const { user } = useContext(AuthContext);
  const [currentBusiness, setCurrentBusiness] = useState<Business | undefined>();
  const [currentButchery, setCurrentButchery] = useState<Butchery | undefined>();
  const [lowStockCount, setLowStockCount] = useState(0);
  const [activities, setActivities] = useState<SystemActivity[]>([]);
  const [salesData, setSalesData] = useState<any[]>([]);
  const [todaySales, setTodaySales] = useState(0);
  const [status, setStatus] = useState<any>(null);
  const [showHoursModal, setShowHoursModal] = useState(false);
  const [showFullAuditModal, setShowFullAuditModal] = useState(false);
  const [toast, setToast] = useState<{msg: string, type: 'success' | 'error' | 'warning'} | null>(null);

  // Initialization State
  const [isInitializingBranch, setIsInitializingBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');

  useEffect(() => {
    const load = () => {
      if (!user) return;
      
      const b = db.getButcheryById(selectedButcheryId);
      setCurrentButchery(b);
      
      // Attempt to find business context
      const effectiveId = (user.role === 'owner' || user.role === 'developer') ? user.id : user.ownerId;
      if (effectiveId) {
          const businesses = db.getBusinesses(effectiveId);
          if (businesses.length > 0) {
              setCurrentBusiness(businesses[0]);
          }
      }
      
      if (selectedButcheryId) {
          setStatus(db.getTradingStatus(selectedButcheryId));
          setActivities(db.getActivities(selectedButcheryId, 20));
          
          const inv = db.getInventory(selectedButcheryId);
          setLowStockCount(inv.filter(i => i.currentStockLevel <= i.minStockLevel).length);

          const startDate = new Date();
          startDate.setDate(startDate.getDate() - 6);
          const sales = db.getSales(selectedButcheryId, startDate.toISOString());
          
          let dayTotal = 0;
          const todayStr = new Date().toISOString().split('T')[0];
          sales.forEach(s => { if(s.timestamp.startsWith(todayStr)) dayTotal += s.totalAmount; });
          setTodaySales(dayTotal);

          const chart = [];
          for(let i=0; i<7; i++) {
            const d = new Date(startDate); d.setDate(d.getDate() + i);
            const label = d.toLocaleDateString('en-US', {weekday:'short'});
            const total = sales.filter(s => s.timestamp.startsWith(d.toISOString().split('T')[0])).reduce((acc, s) => acc + s.totalAmount, 0);
            chart.push({ name: label, sales: total });
          }
          setSalesData(chart);
      }
    };
    load();
    return db.subscribe(load);
  }, [user, selectedButcheryId]);

  const handleCreateFirstBranch = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!user || !newBranchName.trim()) {
          setToast({ msg: 'Please enter a valid branch name.', type: 'warning' });
          return;
      }

      setIsInitializingBranch(true);
      try {
          let targetBiz = currentBusiness;

          // SAFEGUARD: Find or Create Business
          if (!targetBiz) {
              const bizName = user.role === 'developer' ? 'Grill Labs Root' : `${user.firstName || 'My'} Enterprise`;
              const newBiz = {
                  name: bizName,
                  address: 'Main St',
                  contactNumber: user.phoneNumber || '000-000',
                  ownerId: user.id,
                  isSetupComplete: true,
                  costingMethod: 'AVCO',
                  tradingHours: db.getDefaultTradingHours()
              };
              targetBiz = await db.write('businesses', newBiz);
              setCurrentBusiness(targetBiz);
          }

          const newButchery = {
              businessId: targetBiz!.id,
              name: newBranchName,
              location: 'Main Branch'
          };
          
          await db.write('butcheries', newButchery);
          
          setToast({ msg: `Successfully launched "${newBranchName}". Unlocking system...`, type: 'success' });
          setNewBranchName('');
      } catch (err: any) {
          console.error("[CRITICAL] Setup failed:", err);
          setToast({ msg: err.message || 'System initialization failure. Check permissions.', type: 'error' });
      } finally {
          setIsInitializingBranch(false);
      }
  };

  const handleUpdateHours = async (updatedHours: TradingHourConfig[]) => {
      if (!currentBusiness) return;
      await db.updateBusiness(currentBusiness.id, { tradingHours: updatedHours });
      setToast({msg: "Trading hours updated successfully", type: 'success'});
      setShowHoursModal(false);
  };

  const handleDownloadPDF = () => {
    if (!currentBusiness || !selectedButcheryId) return;
    
    const butchery = db.getButcheryById(selectedButcheryId);
    const allActivities = db.getActivities(selectedButcheryId); 
    const timestamp = new Date().toLocaleString();
    const reportId = Math.random().toString(36).substr(2, 9).toUpperCase();
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>System Audit Report - ${currentBusiness.name}</title>
          <style>
            body { font-family: 'Inter', system-ui, -apple-system, sans-serif; padding: 50px; color: #1e293b; background: white; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #f1f5f9; padding-bottom: 25px; margin-bottom: 35px; }
            .logo-text { font-family: 'Lobster', cursive; font-size: 32px; }
            .primary { color: #ea580c; } .blue { color: #3b82f6; }
            .report-title { font-size: 30px; font-weight: 900; margin: 0; color: #0f172a; text-transform: uppercase; letter-spacing: -1px; }
            .meta { font-size: 13px; color: #64748b; margin-top: 8px; font-weight: 500; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th { text-align: left; font-size: 11px; text-transform: uppercase; color: #94a3b8; padding: 14px 10px; border-bottom: 2px solid #f1f5f9; font-weight: 800; letter-spacing: 0.5px; }
            td { padding: 14px 10px; font-size: 13px; border-bottom: 1px solid #f8fafc; color: #334155; }
            .type-badge { font-size: 10px; font-weight: 900; text-transform: uppercase; padding: 4px 8px; border-radius: 6px; letter-spacing: 0.3px; }
            .sale { background: #dcfce7; color: #166534; }
            .stock { background: #dbeafe; color: #1e40af; }
            .price { background: #fef3c7; color: #92400e; }
            .admin { background: #f1f5f9; color: #475569; }
            .footer { margin-top: 60px; }
            .signatures { display: flex; justify-content: space-between; margin-top: 80px; }
            .sig-box { width: 240px; }
            .sig-line { border-top: 2px solid #e2e8f0; margin-bottom: 8px; }
            .sig-label { font-size: 11px; text-transform: uppercase; font-weight: 800; color: #94a3b8; text-align: center; }
            .sig-date { font-size: 10px; color: #cbd5e1; text-align: center; margin-top: 4px; }
            .stamp { font-size: 10px; color: #e2e8f0; text-align: center; margin-top: 80px; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; }
            @media print { body { padding: 0; } .header { border-color: #000; } }
          </style>
          <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;700;800&family=Lobster&display=swap" rel="stylesheet">
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="report-title">System Audit Report</h1>
              <div class="meta">
                Branch: <strong>${butchery?.name || 'Main Branch'}</strong> • 
                Generated: ${timestamp} • 
                Business: ${currentBusiness.name}
              </div>
            </div>
            <div class="logo-text">
              <span class="primary">Grill</span><span class="blue">Labs</span>
            </div>
          </div>
          
          <table>
            <thead>
              <tr>
                <th width="20%">Date & Time</th>
                <th width="12%">Event</th>
                <th>Activity Description</th>
                <th width="25%">Authorized User</th>
              </tr>
            </thead>
            <tbody>
              ${allActivities.map(a => `
                <tr>
                  <td>${new Date(a.timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td><span class="type-badge ${a.type}">${a.type}</span></td>
                  <td><strong style="color:#0f172a">${a.message}</strong></td>
                  <td>${a.userName} <br/><small style="color:#94a3b8; text-transform:uppercase; font-weight:700;">${a.userRole}</small></td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="signatures">
            <div class="sig-box">
              <div class="sig-line"></div>
              <div class="sig-label">Authorized Manager / Owner</div>
              <div class="sig-date">Date Signed: ____ / ____ / 20____</div>
            </div>
            <div class="sig-box">
              <div class="sig-line"></div>
              <div class="sig-label">Internal Auditor Witness</div>
              <div class="sig-date">Date Signed: ____ / ____ / 20____</div>
            </div>
          </div>

          <div class="stamp">
            AUTHENTICATED SYSTEM RECORD • GRILL LABS PRECISION PLATFORM • REF: ${reportId}
          </div>

          <script>
            window.onload = () => {
              window.print();
            };
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    setToast({msg: "Audit report generated successfully", type: 'success'});
  };

  const isButcheryListEmpty = db.getAllButcheriesForUser(user!).length === 0;

  return (
    <div className="space-y-10 pb-10">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <header className="flex justify-between items-center animate-slide-up">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Intelligence Hub</h2>
          <div className="flex items-center gap-2 mt-1">
              <span className="text-slate-500 font-medium">{currentBusiness?.name || 'Enterprise Context'}</span>
              {currentButchery && (
                  <>
                    <span className="text-slate-300">•</span>
                    <div className="flex items-center gap-1.5 bg-primary-50 px-2 py-0.5 rounded-lg border border-primary-100">
                        <i className="fas fa-map-marker-alt text-[10px] text-primary-500"></i>
                        <span className="text-[10px] font-black text-primary-700 uppercase tracking-widest">{currentButchery.name}</span>
                    </div>
                  </>
              )}
          </div>
        </div>
      </header>

      {/* BRANCH SETUP WIZARD (If no branches exist OR if user is a developer and DB is blank) */}
      {(isButcheryListEmpty || (!selectedButcheryId && user?.role === 'developer')) && (
          <div className="bg-white border border-slate-100 shadow-2xl p-12 md:p-20 rounded-[3rem] text-center animate-pop relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary-500 via-blue-500 to-primary-500 animate-mesh"></div>
              <div className="max-w-xl mx-auto">
                  <div className="w-20 h-20 bg-primary-50 text-primary-600 rounded-3xl flex items-center justify-center text-3xl mx-auto mb-8 shadow-sm">
                      <i className="fas fa-store"></i>
                  </div>
                  <h3 className="text-4xl font-black text-slate-900 tracking-tight mb-4">Launch Your First Branch</h3>
                  <p className="text-slate-500 font-medium mb-12 text-lg leading-relaxed">
                      {user?.role === 'developer' 
                        ? "Developer context detected. Initialize the first global branch to unlock full system monitoring."
                        : `Welcome ${user?.firstName}. Configure your first physical location to unlock inventory tracking and sales.`}
                  </p>
                  
                  <form onSubmit={handleCreateFirstBranch} className="space-y-4">
                      <div className="relative group">
                          <input 
                            required 
                            className="w-full bg-slate-50 border-none rounded-2xl px-8 py-5 text-lg font-bold outline-none focus:ring-4 focus:ring-primary-500/10 transition-all text-center"
                            placeholder="e.g. Mbabane Main"
                            value={newBranchName}
                            onChange={e => setNewBranchName(e.target.value)}
                          />
                      </div>
                      <button 
                        type="submit" 
                        disabled={isInitializingBranch}
                        className="w-full bg-slate-900 text-white font-black py-5 rounded-2xl text-lg shadow-premium hover:bg-black transition-all transform active:scale-95 disabled:opacity-50"
                      >
                          {isInitializingBranch ? <><i className="fas fa-spinner fa-spin mr-2"></i> INITIALIZING SYSTEM...</> : 'LAUNCH BRANCH NOW'}
                      </button>
                  </form>
                  <p className="mt-8 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Safe-Guard: Auto-Indexing Enabled</p>
              </div>
          </div>
      )}

      {/* WARNING CARD (If branches exist but none selected) */}
      {!isButcheryListEmpty && !selectedButcheryId && (
          <div className="bg-amber-50 border-2 border-dashed border-amber-200 p-10 rounded-[2.5rem] text-center animate-pulse">
              <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center text-2xl mx-auto mb-4">
                  <i className="fas fa-hand-pointer"></i>
              </div>
              <h3 className="text-xl font-black text-amber-900">Choose a Branch</h3>
              <p className="text-amber-700 font-medium mt-2 max-w-md mx-auto">Multiple locations detected. Please select the current operating branch from the dropdown menu in the header.</p>
          </div>
      )}

      {selectedButcheryId && (
        <>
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

                <button 
                onClick={() => lowStockCount > 0 && onNavigateToLowStock?.()}
                disabled={lowStockCount === 0}
                className={`bg-white p-8 rounded-[2rem] shadow-premium card-premium group relative text-left transition-all ${lowStockCount > 0 ? 'cursor-pointer hover:border-red-200' : 'cursor-default'}`}
                >
                <div className="absolute -right-6 -top-6 w-24 h-24 bg-red-500/5 rounded-full group-hover:scale-150 transition-transform duration-700"></div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Stock Vulnerability</p>
                <p className={`text-4xl font-black ${lowStockCount > 0 ? 'text-red-500' : 'text-slate-900'}`}>{lowStockCount} Alerts</p>
                <div className={`mt-6 flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-full w-fit ${lowStockCount > 0 ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'}`}>
                    <i className={`fas ${lowStockCount > 0 ? 'fa-warning' : 'fa-check-circle'}`}></i>
                    <span>{lowStockCount > 0 ? 'Action Required' : 'Inventory Optimal'}</span>
                </div>
                </button>

                <div className={`p-8 rounded-[2rem] shadow-premium card-premium relative ${status?.status === 'open' ? 'bg-gradient-to-br from-primary-600 to-orange-500 text-white' : 'bg-slate-900 text-white'}`}>
                {user?.role === 'owner' && (
                    <button 
                        onClick={() => setShowHoursModal(true)}
                        className="absolute top-6 right-6 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors border border-white/5"
                    >
                        <i className="fas fa-cog"></i>
                    </button>
                )}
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
                        <ActivityFeed activities={activities.slice(0, 10)} />
                    </div>
                    <button 
                        onClick={() => setShowFullAuditModal(true)}
                        className="w-full mt-8 py-4 text-xs font-black text-slate-400 hover:text-primary-600 uppercase tracking-widest border-t border-slate-50 transition-colors"
                    >
                        View Full Audit Log
                    </button>
                </div>
            </div>
        </>
      )}

      {/* Operating Hours Modal */}
      {showHoursModal && currentBusiness && (
          <div className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-md flex items-center justify-center p-6 animate-[fadeIn_0.2s]">
              <div className="bg-white rounded-[3rem] p-10 max-w-2xl w-full shadow-2xl animate-pop max-h-[90vh] flex flex-col">
                  <div className="flex justify-between items-center mb-8">
                      <h3 className="text-2xl font-black text-slate-900">Manage Operating Hours</h3>
                      <button onClick={() => setShowHoursModal(false)} className="text-slate-400 hover:text-slate-900"><i className="fas fa-times text-xl"></i></button>
                  </div>
                  <div className="flex-1 overflow-y-auto pr-2 space-y-4">
                      {(currentBusiness.tradingHours || db.getDefaultTradingHours()).map((h, i) => (
                          <div key={i} className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                              <div className="w-24 font-bold text-slate-700">{h.day}</div>
                              <button 
                                onClick={() => {
                                    const newHours = [...(currentBusiness.tradingHours || [])];
                                    newHours[i] = { ...h, isOpen: !h.isOpen };
                                    setCurrentBusiness({ ...currentBusiness, tradingHours: newHours });
                                }}
                                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${h.isOpen ? 'bg-green-500 text-white' : 'bg-slate-200 text-slate-500'}`}
                              >
                                  {h.isOpen ? 'Open' : 'Closed'}
                              </button>
                              {h.isOpen && (
                                  <div className="flex items-center gap-2 ml-auto">
                                      <input 
                                        type="time" 
                                        value={h.openTime} 
                                        onChange={(e) => {
                                            const newHours = [...(currentBusiness.tradingHours || [])];
                                            newHours[i] = { ...h, openTime: e.target.value };
                                            setCurrentBusiness({ ...currentBusiness, tradingHours: newHours });
                                        }}
                                        className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold"
                                      />
                                      <span className="text-slate-300">-</span>
                                      <input 
                                        type="time" 
                                        value={h.closeTime} 
                                        onChange={(e) => {
                                            const newHours = [...(currentBusiness.tradingHours || [])];
                                            newHours[i] = { ...h, closeTime: e.target.value };
                                            setCurrentBusiness({ ...currentBusiness, tradingHours: newHours });
                                        }}
                                        className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold"
                                      />
                                  </div>
                              )}
                          </div>
                      ))}
                  </div>
                  <div className="mt-8 flex gap-4">
                      <button onClick={() => setShowHoursModal(false)} className="flex-1 py-4 font-black text-slate-400 hover:text-slate-900">CANCEL</button>
                      <button 
                        onClick={() => handleUpdateHours(currentBusiness.tradingHours || [])}
                        className="flex-1 py-4 bg-primary-600 text-white rounded-2xl font-black shadow-premium"
                      >
                        SAVE CHANGES
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* Full Audit Modal */}
      {showFullAuditModal && (
          <div className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-md flex items-center justify-center p-6 animate-[fadeIn_0.2s]">
              <div className="bg-white rounded-[3rem] p-10 max-w-4xl w-full shadow-2xl animate-pop max-h-[90vh] flex flex-col">
                  <div className="flex justify-between items-center mb-8">
                      <div>
                          <h3 className="text-2xl font-black text-slate-900">Full System Audit Log</h3>
                          <p className="text-slate-400 text-sm font-medium">Chronological record of all system events</p>
                      </div>
                      <div className="flex items-center gap-4">
                          <button 
                              onClick={handleDownloadPDF}
                              className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-xl text-xs font-black transition-colors border border-slate-200/50 shadow-sm"
                          >
                              <i className="fas fa-file-pdf text-red-500"></i> DOWNLOAD PDF
                          </button>
                          <button onClick={() => setShowFullAuditModal(false)} className="text-slate-400 hover:text-slate-900"><i className="fas fa-times text-xl"></i></button>
                      </div>
                  </div>
                  <div className="flex-1 overflow-y-auto pr-4 scrollbar-hide">
                      <table className="w-full text-left">
                          <thead className="sticky top-0 bg-white z-20 border-b border-slate-100">
                              <tr>
                                  <th className="py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Timestamp</th>
                                  <th className="py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Type</th>
                                  <th className="py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Message</th>
                                  <th className="py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">User</th>
                              </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                              {db.getActivities(selectedButcheryId).map((a) => (
                                  <tr key={a.id} className="hover:bg-slate-50/50 transition-colors">
                                      <td className="py-5 text-xs text-slate-500 font-medium">
                                          {new Date(a.timestamp).toLocaleDateString()} <br/>
                                          <span className="text-[10px] opacity-60">{new Date(a.timestamp).toLocaleTimeString()}</span>
                                      </td>
                                      <td className="py-5">
                                          <span className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${
                                              a.type === 'sale' ? 'bg-green-100 text-green-700' : 
                                              a.type === 'stock' ? 'bg-blue-100 text-blue-700' : 
                                              'bg-slate-100 text-slate-600'
                                          }`}>{a.type}</span>
                                      </td>
                                      <td className="py-5 text-sm font-bold text-slate-800">{a.message}</td>
                                      <td className="py-5">
                                          <div className="flex items-center gap-2">
                                              <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] text-slate-400 font-black">{a.userName.charAt(0)}</div>
                                              <span className="text-xs font-bold text-slate-600">{a.userName}</span>
                                          </div>
                                      </td>
                                  </tr>
                              ))}
                          </tbody>
                      </table>
                  </div>
                  <div className="mt-8 pt-6 border-t border-slate-100 flex justify-between items-center">
                      <span className="text-xs text-slate-400 font-bold uppercase tracking-widest">{db.getActivities(selectedButcheryId).length} Total Events</span>
                      <button onClick={() => setShowFullAuditModal(false)} className="bg-slate-900 text-white px-8 py-3 rounded-xl text-xs font-black shadow-premium">CLOSE LOG</button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};
