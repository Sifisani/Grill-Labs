import React, { useState, useEffect, useContext } from 'react';
import { useAuthStore } from '@infra/store/authStore';
import { db } from '@infra/db';
import { User, Business, CostingMethod } from '@core/domain/types';
import { Toast } from '../components/Toast';

export const Profile: React.FC = () => {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'personal' | 'business' | 'financial' | 'billing'>('personal');
  const [business, setBusiness] = useState<Business | undefined>(undefined);
  const [toast, setToast] = useState<{ msg: string, type: 'success' | 'error' } | null>(null);

  // Form States
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  
  const [bizName, setBizName] = useState('');
  const [bizAddress, setBizAddress] = useState('');
  const [bizPostal, setBizPostal] = useState('');
  const [bizPhone, setBizPhone] = useState('');

  // Financial Config State
  const [selectedMethod, setSelectedMethod] = useState<CostingMethod | null>(null);

  useEffect(() => {
    if (!user) return;
    const rootOwnerId = user.ownerId || user.id;

    const load = () => {
      setFirstName(prev => prev || user.firstName || user.name?.split(' ')[0] || '');
      setLastName(prev => prev || user.lastName || user.name?.split(' ').slice(1).join(' ') || '');
      setPhone(prev => prev || user.phoneNumber || '');

      const businesses = db.getBusinesses(rootOwnerId);
      if (businesses.length > 0) {
        const b = businesses[0];
        setBusiness(b);
        setBizName(prev => prev || b.name);
        setBizAddress(prev => prev || b.address);
        setBizPostal(prev => prev || b.postalAddress || '');
        setBizPhone(prev => prev || b.contactNumber || '');
        if (b.costingMethod) setSelectedMethod(b.costingMethod);
      }
    };

    load();
    const unsub = db.subscribe(load);
    return unsub;
  }, [user]);

  const handleSavePersonal = (e: React.FormEvent) => {
      e.preventDefault();
      if (!user) return;
      db.updateUser(user.id, {
          firstName, 
          lastName, 
          name: `${firstName} ${lastName}`.trim(),
          phoneNumber: phone
      });
      setToast({ msg: 'Personal details updated.', type: 'success' });
  };

  const handleSaveBusiness = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!user) return;
      const rootOwnerId = user.ownerId || user.id;

      if (!business) {
          // Create new business
          const newBizPayload = {
              name: bizName,
              address: bizAddress,
              postalAddress: bizPostal,
              contactNumber: bizPhone,
              ownerId: rootOwnerId
          };
          const newBiz = await db.write('businesses', newBizPayload);
          setBusiness(newBiz as Business);
          if (user.role === 'owner') {
              await db.updateUser(user.id, { businessId: newBiz.id });
          }
      } else {
          await db.updateBusiness(business.id, {
              name: bizName,
              address: bizAddress,
              postalAddress: bizPostal,
              contactNumber: bizPhone
          });
          setBusiness({
              ...business,
              name: bizName,
              address: bizAddress,
              postalAddress: bizPostal,
              contactNumber: bizPhone
          });
      }
      setToast({ msg: 'Business profile updated.', type: 'success' });
  };

  const handleSaveFinancial = async () => {
      if (!business || !selectedMethod) return;
      await db.updateBusiness(business.id, {
          costingMethod: selectedMethod
      });
      setToast({ msg: 'Financial algorithms updated successfully.', type: 'success' });
  };

  return (
    <div className="max-w-6xl mx-auto pb-20">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className="mb-10 animate-slide-up">
        <h2 className="text-4xl font-black text-slate-900 tracking-tight mb-2">System Configuration</h2>
        <p className="text-slate-500 font-medium text-lg">Manage enterprise identity, financial rules, and billing.</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-10 animate-slide-up">
        {/* Sidebar Nav */}
        <div className="w-full lg:w-80 flex-shrink-0">
           <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden p-4 space-y-2">
               {[
                   { id: 'personal', label: 'Personal Info', icon: 'fa-user-circle' },
                   { id: 'business', label: 'Business Entity', icon: 'fa-building' },
                   { id: 'financial', label: 'Financial Logic', icon: 'fa-calculator' },
                   { id: 'billing', label: 'Billing & Plan', icon: 'fa-credit-card' }
               ].map(tab => (
                   <button 
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`w-full text-left px-6 py-4 rounded-2xl transition-all text-sm font-black uppercase tracking-widest flex items-center gap-4 ${activeTab === tab.id ? 'bg-slate-900 text-white shadow-lg scale-[1.02]' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}
                   >
                       <i className={`fas ${tab.icon} w-6 text-center text-lg`}></i>
                       {tab.label}
                   </button>
               ))}
           </div>
        </div>

        {/* Content Area */}
        <div className="flex-1">
            {activeTab === 'personal' && (
                <div className="bg-white rounded-[3rem] shadow-sm border border-slate-100 p-12 animate-pop">
                    <div className="flex items-center gap-6 mb-10 pb-6 border-b border-slate-50">
                        <div className="w-20 h-20 rounded-[2rem] bg-slate-100 flex items-center justify-center text-3xl text-slate-400">
                            <i className="fas fa-user"></i>
                        </div>
                        <div>
                            <h3 className="font-black text-2xl text-slate-900">User Profile</h3>
                            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">Update your personal identity</p>
                        </div>
                    </div>
                    
                    <form onSubmit={handleSavePersonal} className="space-y-8">
                        <div className="grid grid-cols-2 gap-8">
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-2">First Name</label>
                                <input value={firstName} onChange={e => setFirstName(e.target.value)} className="w-full bg-slate-50 border-none rounded-2xl px-8 py-5 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-800 placeholder-slate-300" placeholder="e.g. John" />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-2">Last Name</label>
                                <input value={lastName} onChange={e => setLastName(e.target.value)} className="w-full bg-slate-50 border-none rounded-2xl px-8 py-5 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-800 placeholder-slate-300" placeholder="e.g. Doe" />
                            </div>
                        </div>
                        <div>
                             <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-2">Email Address</label>
                             <input value={user?.email} disabled className="w-full bg-slate-100 border-none rounded-2xl px-8 py-5 text-slate-400 font-black cursor-not-allowed" />
                        </div>
                        <div>
                             <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-2">Mobile Number</label>
                             <input value={phone} onChange={e => setPhone(e.target.value)} className="w-full bg-slate-50 border-none rounded-2xl px-8 py-5 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-800 placeholder-slate-300" placeholder="+27 ..." />
                        </div>
                        <div className="pt-8 flex justify-end">
                            <button type="submit" className="bg-slate-950 text-white px-10 py-5 rounded-[2rem] font-black uppercase text-xs tracking-widest shadow-premium hover:bg-primary-600 hover:-translate-y-1 transition-all flex items-center gap-3">
                                <i className="fas fa-check-circle"></i> Save Changes
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {activeTab === 'business' && (
                <div className="bg-white rounded-[3rem] shadow-sm border border-slate-100 p-12 animate-pop">
                    <div className="flex items-center gap-6 mb-10 pb-6 border-b border-slate-50">
                        <div className="w-20 h-20 rounded-[2rem] bg-slate-100 flex items-center justify-center text-3xl text-slate-400">
                            <i className="fas fa-building"></i>
                        </div>
                        <div>
                            <h3 className="font-black text-2xl text-slate-900">Enterprise Details</h3>
                            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">Configure your business entity</p>
                        </div>
                    </div>

                    <form onSubmit={handleSaveBusiness} className="space-y-8">
                        <div>
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-2">Legal Business Name</label>
                            <input value={bizName} onChange={e => setBizName(e.target.value)} className="w-full bg-slate-50 border-none rounded-2xl px-8 py-5 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-800 placeholder-slate-300" placeholder="e.g. Grill Labs Pty Ltd" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-2">HQ Physical Address</label>
                            <input value={bizAddress} onChange={e => setBizAddress(e.target.value)} className="w-full bg-slate-50 border-none rounded-2xl px-8 py-5 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-800 placeholder-slate-300" placeholder="Street Address..." />
                        </div>
                        <div className="grid grid-cols-2 gap-8">
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-2">Postal Code</label>
                                <input value={bizPostal} onChange={e => setBizPostal(e.target.value)} className="w-full bg-slate-50 border-none rounded-2xl px-8 py-5 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-800 placeholder-slate-300" placeholder="0000" />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-2">Business Contact</label>
                                <input value={bizPhone} onChange={e => setBizPhone(e.target.value)} className="w-full bg-slate-50 border-none rounded-2xl px-8 py-5 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-800 placeholder-slate-300" placeholder="+27 ..." />
                            </div>
                        </div>
                         <div className="pt-8 flex justify-end">
                            <button type="submit" className="bg-slate-950 text-white px-10 py-5 rounded-[2rem] font-black uppercase text-xs tracking-widest shadow-premium hover:bg-primary-600 hover:-translate-y-1 transition-all flex items-center gap-3">
                                <i className="fas fa-check-circle"></i> Update Entity
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {activeTab === 'financial' && (
                <div className="bg-white rounded-[3rem] shadow-sm border border-slate-100 p-12 animate-pop">
                     <div className="mb-10 border-b border-slate-50 pb-6">
                         <h3 className="font-black text-2xl text-slate-900">Costing Methodology</h3>
                         <p className="text-slate-500 font-medium mt-2">This setting determines how Grill Labs calculates your Cost of Goods Sold (COGS) and Gross Profit.</p>
                     </div>
                     
                     <div className="grid md:grid-cols-2 gap-8 mb-10">
                        {/* AVCO Option */}
                        <button 
                          onClick={() => setSelectedMethod('AVCO')}
                          className={`relative text-left p-8 rounded-[2.5rem] border-2 transition-all duration-300 group ${selectedMethod === 'AVCO' ? 'bg-slate-900 border-slate-900 shadow-2xl scale-[1.02]' : 'bg-slate-50 border-transparent hover:border-primary-200 hover:bg-white'}`}
                        >
                            <div className="flex justify-between items-start mb-6">
                                <div className={`w-16 h-16 rounded-3xl flex items-center justify-center text-3xl transition-colors ${selectedMethod === 'AVCO' ? 'bg-primary-600 text-white' : 'bg-white text-slate-300 shadow-sm group-hover:text-primary-500'}`}>
                                    <i className="fas fa-calculator"></i>
                                </div>
                                {selectedMethod === 'AVCO' && <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center text-white shadow-lg animate-pop"><i className="fas fa-check text-xs"></i></div>}
                            </div>
                            <h4 className={`text-xl font-black mb-2 ${selectedMethod === 'AVCO' ? 'text-white' : 'text-slate-900'}`}>AVCO</h4>
                            <p className={`text-[10px] font-black uppercase tracking-widest mb-6 ${selectedMethod === 'AVCO' ? 'text-slate-400' : 'text-primary-600'}`}>Weighted Average Cost</p>
                            <p className={`text-sm leading-relaxed ${selectedMethod === 'AVCO' ? 'text-slate-300' : 'text-slate-500'}`}>
                                Blends old and new stock prices. Best for processed meats (mince, wors) where batches are mixed.
                            </p>
                        </button>

                        {/* FIFO Option */}
                        <button 
                          onClick={() => setSelectedMethod('FIFO')}
                          className={`relative text-left p-8 rounded-[2.5rem] border-2 transition-all duration-300 group ${selectedMethod === 'FIFO' ? 'bg-slate-900 border-slate-900 shadow-2xl scale-[1.02]' : 'bg-slate-50 border-transparent hover:border-emerald-200 hover:bg-white'}`}
                        >
                            <div className="flex justify-between items-start mb-6">
                                <div className={`w-16 h-16 rounded-3xl flex items-center justify-center text-3xl transition-colors ${selectedMethod === 'FIFO' ? 'bg-emerald-500 text-white' : 'bg-white text-slate-300 shadow-sm group-hover:text-emerald-500'}`}>
                                    <i className="fas fa-layer-group"></i>
                                </div>
                                {selectedMethod === 'FIFO' && <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center text-white shadow-lg animate-pop"><i className="fas fa-check text-xs"></i></div>}
                            </div>
                            <h4 className={`text-xl font-black mb-2 ${selectedMethod === 'FIFO' ? 'text-white' : 'text-slate-900'}`}>FIFO</h4>
                            <p className={`text-[10px] font-black uppercase tracking-widest mb-6 ${selectedMethod === 'FIFO' ? 'text-slate-400' : 'text-emerald-600'}`}>First-In, First-Out</p>
                            <p className={`text-sm leading-relaxed ${selectedMethod === 'FIFO' ? 'text-slate-300' : 'text-slate-500'}`}>
                                Sells oldest stock first. Best for retail cuts (steaks, chops) to ensure accurate batch tracking.
                            </p>
                        </button>
                     </div>

                     <div className="pt-8 border-t border-slate-50 flex justify-end">
                        <button onClick={handleSaveFinancial} className="bg-slate-950 text-white px-10 py-5 rounded-[2rem] font-black uppercase text-xs tracking-widest shadow-premium hover:bg-primary-600 hover:-translate-y-1 transition-all flex items-center gap-3">
                            <i className="fas fa-check-circle"></i> Apply Financial Logic
                        </button>
                     </div>
                </div>
            )}

            {activeTab === 'billing' && (
                <div className="space-y-8 animate-pop">
                    <div className="bg-slate-900 rounded-[3rem] p-12 text-white shadow-2xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-96 h-96 bg-primary-600 opacity-20 rounded-full blur-[100px] -mr-20 -mt-20 pointer-events-none"></div>
                        <div className="relative z-10">
                            <div className="flex justify-between items-start mb-8">
                                <div>
                                    <h3 className="text-3xl font-black tracking-tight mb-2">Pro Plan (Beta)</h3>
                                    <p className="text-slate-400 font-medium">Full access to all Grill Labs modules.</p>
                                </div>
                                <div className="bg-white/10 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/10">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-primary-400">Status</span>
                                    <div className="flex items-center gap-2 mt-1">
                                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                                        <span className="font-bold text-sm">Active Trial</span>
                                    </div>
                                </div>
                            </div>
                            
                            <div className="flex items-baseline gap-2 mb-8">
                                <span className="text-6xl font-black text-white tracking-tighter">R0.00</span>
                                <span className="text-sm font-bold text-slate-500 uppercase tracking-widest">/ month</span>
                            </div>
                            
                            <div className="flex gap-4">
                                <button className="bg-white text-slate-900 px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-primary-50 transition-colors">Manage Subscription</button>
                                <button className="px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest text-slate-400 hover:text-white transition-colors">View Invoices</button>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-[3rem] shadow-sm border border-slate-100 p-12">
                        <h4 className="font-black text-xl text-slate-900 mb-8">Payment Method</h4>
                        <div className="flex items-center justify-between p-8 bg-slate-50 rounded-[2rem] border border-slate-100 hover:border-primary-200 transition-colors group cursor-pointer">
                            <div className="flex items-center gap-8">
                                <div className="w-16 h-10 bg-white rounded-lg shadow-sm flex items-center justify-center text-2xl text-blue-800 border border-slate-100">
                                    <i className="fab fa-cc-visa"></i>
                                </div>
                                <div>
                                    <p className="font-black text-slate-900 text-lg">Visa ending in 4242</p>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Expires 12/25</p>
                                </div>
                            </div>
                            <button className="text-slate-400 font-black text-xs uppercase tracking-widest group-hover:text-primary-600 transition-colors">Update</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};
