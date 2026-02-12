import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../services/AuthContext';
import { db } from '../services/db';
import { User, Business, CostingMethod } from '../types';
import { Toast } from '../components/Toast';

export const Profile: React.FC = () => {
  const { user } = useContext(AuthContext);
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
    if (user) {
      setFirstName(user.firstName || '');
      setLastName(user.lastName || '');
      setPhone(user.phoneNumber || '');

      const businesses = db.getBusinesses(user.id);
      if (businesses.length > 0) {
        const b = businesses[0];
        setBusiness(b);
        setBizName(b.name);
        setBizAddress(b.address);
        setBizPostal(b.postalAddress || '');
        setBizPhone(b.contactNumber);
        if (b.costingMethod) setSelectedMethod(b.costingMethod);
      }
    }
  }, [user]);

  const handleSavePersonal = (e: React.FormEvent) => {
      e.preventDefault();
      if (!user) return;
      db.updateUser(user.id, {
          firstName, lastName, phoneNumber: phone
      });
      setToast({ msg: 'Personal details updated.', type: 'success' });
  };

  const handleSaveBusiness = (e: React.FormEvent) => {
      e.preventDefault();
      if (!business) return;
      db.updateBusiness(business.id, {
          name: bizName,
          address: bizAddress,
          postalAddress: bizPostal,
          contactNumber: bizPhone
      });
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
    <div className="max-w-5xl mx-auto pb-20">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className="mb-8">
        <h2 className="text-3xl font-black text-gray-900 tracking-tight">System Configuration</h2>
        <p className="text-gray-500 font-medium">Manage enterprise identity, financial rules, and billing.</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Sidebar Nav */}
        <div className="w-full lg:w-72 flex-shrink-0">
           <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden">
               <button 
                onClick={() => setActiveTab('personal')}
                className={`w-full text-left px-8 py-5 border-l-4 transition-all text-sm font-black uppercase tracking-widest ${activeTab === 'personal' ? 'border-primary-600 bg-primary-50 text-primary-900' : 'border-transparent text-gray-400 hover:bg-gray-50'}`}
               >
                   <i className="fas fa-user-circle mr-3"></i> Personal Info
               </button>
               <button 
                onClick={() => setActiveTab('business')}
                className={`w-full text-left px-8 py-5 border-l-4 transition-all text-sm font-black uppercase tracking-widest ${activeTab === 'business' ? 'border-primary-600 bg-primary-50 text-primary-900' : 'border-transparent text-gray-400 hover:bg-gray-50'}`}
               >
                   <i className="fas fa-building mr-3"></i> Business Entity
               </button>
               <button 
                onClick={() => setActiveTab('financial')}
                className={`w-full text-left px-8 py-5 border-l-4 transition-all text-sm font-black uppercase tracking-widest ${activeTab === 'financial' ? 'border-primary-600 bg-primary-50 text-primary-900' : 'border-transparent text-gray-400 hover:bg-gray-50'}`}
               >
                   <i className="fas fa-calculator mr-3"></i> Financial Logic
               </button>
               <button 
                onClick={() => setActiveTab('billing')}
                className={`w-full text-left px-8 py-5 border-l-4 transition-all text-sm font-black uppercase tracking-widest ${activeTab === 'billing' ? 'border-primary-600 bg-primary-50 text-primary-900' : 'border-transparent text-gray-400 hover:bg-gray-50'}`}
               >
                   <i className="fas fa-credit-card mr-3"></i> Billing
               </button>
           </div>
        </div>

        {/* Content Area */}
        <div className="flex-1">
            {activeTab === 'personal' && (
                <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 p-10 animate-[fadeIn_0.3s]">
                    <h3 className="font-black text-xl text-gray-900 mb-8 pb-4 border-b border-gray-100">User Profile</h3>
                    <form onSubmit={handleSavePersonal} className="space-y-6">
                        <div className="grid grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">First Name</label>
                                <input value={firstName} onChange={e => setFirstName(e.target.value)} className="w-full bg-gray-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-gray-800" />
                            </div>
                            <div>
                                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Last Name</label>
                                <input value={lastName} onChange={e => setLastName(e.target.value)} className="w-full bg-gray-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-gray-800" />
                            </div>
                        </div>
                        <div>
                             <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Email Address</label>
                             <input value={user?.email} disabled className="w-full bg-gray-100 border-none rounded-2xl px-6 py-4 text-gray-400 font-bold cursor-not-allowed" />
                        </div>
                        <div>
                             <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Mobile Number</label>
                             <input value={phone} onChange={e => setPhone(e.target.value)} className="w-full bg-gray-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-gray-800" />
                        </div>
                        <div className="pt-6 flex justify-end">
                            <button type="submit" className="bg-slate-900 text-white px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-lg hover:bg-primary-600 transition-colors">
                                Save Changes
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {activeTab === 'business' && (
                <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 p-10 animate-[fadeIn_0.3s]">
                    <h3 className="font-black text-xl text-gray-900 mb-8 pb-4 border-b border-gray-100">Enterprise Details</h3>
                    <form onSubmit={handleSaveBusiness} className="space-y-6">
                        <div>
                            <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Legal Business Name</label>
                            <input value={bizName} onChange={e => setBizName(e.target.value)} className="w-full bg-gray-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-gray-800" />
                        </div>
                        <div>
                            <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">HQ Physical Address</label>
                            <input value={bizAddress} onChange={e => setBizAddress(e.target.value)} className="w-full bg-gray-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-gray-800" />
                        </div>
                        <div className="grid grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Postal Code</label>
                                <input value={bizPostal} onChange={e => setBizPostal(e.target.value)} className="w-full bg-gray-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-gray-800" />
                            </div>
                            <div>
                                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Business Contact</label>
                                <input value={bizPhone} onChange={e => setBizPhone(e.target.value)} className="w-full bg-gray-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-gray-800" />
                            </div>
                        </div>
                         <div className="pt-6 flex justify-end">
                            <button type="submit" className="bg-slate-900 text-white px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-lg hover:bg-primary-600 transition-colors">
                                Update Entity
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {activeTab === 'financial' && (
                <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 p-10 animate-[fadeIn_0.3s]">
                     <div className="mb-8 border-b border-gray-100 pb-4">
                         <h3 className="font-black text-xl text-gray-900">Costing Methodology</h3>
                         <p className="text-gray-500 text-sm mt-1">This setting determines how Grill Labs calculates your Cost of Goods Sold (COGS) and Gross Profit.</p>
                     </div>
                     
                     <div className="grid md:grid-cols-2 gap-6 mb-8">
                        {/* AVCO Option */}
                        <button 
                          onClick={() => setSelectedMethod('AVCO')}
                          className={`relative text-left p-6 rounded-[2rem] border-2 transition-all duration-300 ${selectedMethod === 'AVCO' ? 'bg-slate-900 border-slate-900 shadow-xl scale-[1.02]' : 'bg-gray-50 border-transparent hover:border-blue-200 hover:bg-white'}`}
                        >
                            <div className="flex justify-between items-start mb-4">
                                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl ${selectedMethod === 'AVCO' ? 'bg-primary-600 text-white' : 'bg-white text-blue-500 shadow-sm'}`}>
                                    <i className="fas fa-calculator"></i>
                                </div>
                                {selectedMethod === 'AVCO' && <i className="fas fa-check-circle text-green-500 text-xl animate-pop"></i>}
                            </div>
                            <h4 className={`text-lg font-black mb-1 ${selectedMethod === 'AVCO' ? 'text-white' : 'text-gray-900'}`}>AVCO</h4>
                            <p className={`text-[10px] font-black uppercase tracking-widest mb-4 ${selectedMethod === 'AVCO' ? 'text-gray-400' : 'text-blue-500'}`}>Weighted Average Cost</p>
                            <p className={`text-xs leading-relaxed ${selectedMethod === 'AVCO' ? 'text-gray-300' : 'text-gray-500'}`}>
                                Blends old and new stock prices. Best for processed meats (mince, wors) where batches are mixed.
                            </p>
                        </button>

                        {/* FIFO Option */}
                        <button 
                          onClick={() => setSelectedMethod('FIFO')}
                          className={`relative text-left p-6 rounded-[2rem] border-2 transition-all duration-300 ${selectedMethod === 'FIFO' ? 'bg-slate-900 border-slate-900 shadow-xl scale-[1.02]' : 'bg-gray-50 border-transparent hover:border-green-200 hover:bg-white'}`}
                        >
                            <div className="flex justify-between items-start mb-4">
                                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl ${selectedMethod === 'FIFO' ? 'bg-green-500 text-white' : 'bg-white text-green-500 shadow-sm'}`}>
                                    <i className="fas fa-layer-group"></i>
                                </div>
                                {selectedMethod === 'FIFO' && <i className="fas fa-check-circle text-green-500 text-xl animate-pop"></i>}
                            </div>
                            <h4 className={`text-lg font-black mb-1 ${selectedMethod === 'FIFO' ? 'text-white' : 'text-gray-900'}`}>FIFO</h4>
                            <p className={`text-[10px] font-black uppercase tracking-widest mb-4 ${selectedMethod === 'FIFO' ? 'text-gray-400' : 'text-green-500'}`}>First-In, First-Out</p>
                            <p className={`text-xs leading-relaxed ${selectedMethod === 'FIFO' ? 'text-gray-300' : 'text-gray-500'}`}>
                                Sells oldest stock first. Best for retail cuts (steaks, chops) to ensure accurate batch tracking.
                            </p>
                        </button>
                     </div>

                     <div className="pt-6 border-t border-gray-100 flex justify-end">
                        <button onClick={handleSaveFinancial} className="bg-primary-600 text-white px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-lg hover:bg-primary-700 transition-colors">
                            Apply Financial Logic
                        </button>
                     </div>
                </div>
            )}

            {activeTab === 'billing' && (
                <div className="space-y-6 animate-[fadeIn_0.3s]">
                    <div className="bg-gradient-to-r from-gray-900 to-gray-800 rounded-[2.5rem] p-8 text-white shadow-xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-48 h-48 bg-primary-600 opacity-20 rounded-full blur-3xl -mr-16 -mt-16"></div>
                        <h3 className="text-2xl font-black mb-2">Pro Plan (Beta)</h3>
                        <div className="flex items-baseline gap-2 mb-6">
                            <span className="text-4xl font-black text-primary-400">R0.00</span>
                            <span className="text-sm font-bold text-gray-400 uppercase tracking-widest">/ month</span>
                        </div>
                        <div className="inline-block bg-primary-600 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest mb-4 shadow-lg">Active Trial</div>
                        <p className="text-sm text-gray-400 font-medium">Next billing date: <span className="text-white font-bold">Never (Beta Phase)</span></p>
                    </div>

                    <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 p-8">
                        <h4 className="font-black text-lg text-gray-900 mb-6">Payment Method</h4>
                        <div className="flex items-center justify-between p-6 bg-gray-50 rounded-[1.5rem] border border-gray-100">
                            <div className="flex items-center gap-6">
                                <div className="text-4xl text-blue-800"><i className="fab fa-cc-visa"></i></div>
                                <div>
                                    <p className="font-black text-gray-800 text-sm">Visa ending in 4242</p>
                                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Expires 12/25</p>
                                </div>
                            </div>
                            <button className="text-primary-600 font-black text-xs uppercase tracking-widest hover:underline">Update</button>
                        </div>
                    </div>

                    <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 p-8">
                        <h4 className="font-black text-lg text-gray-900 mb-6">Invoice History</h4>
                        <div className="text-center py-12 text-gray-300 text-xs font-black uppercase tracking-widest border-2 border-dashed border-gray-100 rounded-3xl">
                            No invoices generated yet
                        </div>
                    </div>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};