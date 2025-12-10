
import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../services/AuthContext';
import { db } from '../services/db';
import { User, Business } from '../types';
import { Toast } from '../components/Toast';

export const Profile: React.FC = () => {
  const { user } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState<'personal' | 'business' | 'billing'>('personal');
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

  return (
    <div className="max-w-4xl mx-auto">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900">Account Settings</h2>
        <p className="text-gray-500">Manage your profile and subscription preferences.</p>
      </div>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar Nav */}
        <div className="w-full md:w-64 flex-shrink-0">
           <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
               <button 
                onClick={() => setActiveTab('personal')}
                className={`w-full text-left px-6 py-4 border-l-4 transition-all ${activeTab === 'personal' ? 'border-primary-600 bg-primary-50 text-primary-900 font-bold' : 'border-transparent text-gray-600 hover:bg-gray-50'}`}
               >
                   <i className="fas fa-user mr-3"></i> Personal Info
               </button>
               <button 
                onClick={() => setActiveTab('business')}
                className={`w-full text-left px-6 py-4 border-l-4 transition-all ${activeTab === 'business' ? 'border-primary-600 bg-primary-50 text-primary-900 font-bold' : 'border-transparent text-gray-600 hover:bg-gray-50'}`}
               >
                   <i className="fas fa-store mr-3"></i> Business Profile
               </button>
               <button 
                onClick={() => setActiveTab('billing')}
                className={`w-full text-left px-6 py-4 border-l-4 transition-all ${activeTab === 'billing' ? 'border-primary-600 bg-primary-50 text-primary-900 font-bold' : 'border-transparent text-gray-600 hover:bg-gray-50'}`}
               >
                   <i className="fas fa-credit-card mr-3"></i> Billing
               </button>
           </div>
        </div>

        {/* Content Area */}
        <div className="flex-1">
            {activeTab === 'personal' && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8 animate-[fadeIn_0.3s]">
                    <h3 className="font-bold text-lg text-gray-900 mb-6 pb-2 border-b border-gray-100">Personal Information</h3>
                    <form onSubmit={handleSavePersonal} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">First Name</label>
                                <input value={firstName} onChange={e => setFirstName(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-primary-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Last Name</label>
                                <input value={lastName} onChange={e => setLastName(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-primary-500" />
                            </div>
                        </div>
                        <div>
                             <label className="block text-sm font-bold text-gray-700 mb-1">Email Address</label>
                             <input value={user?.email} disabled className="w-full border border-gray-200 bg-gray-50 rounded-lg px-3 py-2 text-gray-500 cursor-not-allowed" />
                        </div>
                        <div>
                             <label className="block text-sm font-bold text-gray-700 mb-1">Phone Number</label>
                             <input value={phone} onChange={e => setPhone(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-primary-500" />
                        </div>
                        <div className="pt-4 flex justify-end">
                            <button type="submit" className="bg-primary-600 text-white px-6 py-2 rounded-lg font-bold shadow-md hover:bg-primary-700 transition-colors">
                                Save Changes
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {activeTab === 'business' && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8 animate-[fadeIn_0.3s]">
                    <h3 className="font-bold text-lg text-gray-900 mb-6 pb-2 border-b border-gray-100">Business Profile</h3>
                    <form onSubmit={handleSaveBusiness} className="space-y-4">
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-1">Business Name</label>
                            <input value={bizName} onChange={e => setBizName(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-primary-500" />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-1">Physical Address</label>
                            <input value={bizAddress} onChange={e => setBizAddress(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-primary-500" />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-1">Postal Address</label>
                            <input value={bizPostal} onChange={e => setBizPostal(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-primary-500" />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-1">Business Contact Number</label>
                            <input value={bizPhone} onChange={e => setBizPhone(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-primary-500" />
                        </div>
                         <div className="pt-4 flex justify-end">
                            <button type="submit" className="bg-primary-600 text-white px-6 py-2 rounded-lg font-bold shadow-md hover:bg-primary-700 transition-colors">
                                Update Profile
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {activeTab === 'billing' && (
                <div className="space-y-6 animate-[fadeIn_0.3s]">
                    <div className="bg-gradient-to-r from-gray-900 to-gray-800 rounded-xl p-6 text-white shadow-lg relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-primary-600 opacity-20 rounded-full blur-2xl -mr-10 -mt-10"></div>
                        <h3 className="text-xl font-bold mb-1">Pro Plan (Beta)</h3>
                        <div className="flex items-baseline gap-2 mb-4">
                            <span className="text-3xl font-bold text-primary-400">R0.00</span>
                            <span className="text-sm text-gray-400">/ month</span>
                        </div>
                        <div className="inline-block bg-primary-600 px-3 py-1 rounded text-xs font-bold uppercase tracking-wide mb-2">Active Trial</div>
                        <p className="text-sm text-gray-400">Next billing date: <span className="text-white font-bold">Never (Beta)</span></p>
                    </div>

                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                        <h4 className="font-bold text-gray-900 mb-4">Payment Method</h4>
                        <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                            <div className="flex items-center gap-4">
                                <div className="text-2xl text-blue-800"><i className="fab fa-cc-visa"></i></div>
                                <div>
                                    <p className="font-bold text-gray-800">Visa ending in 4242</p>
                                    <p className="text-xs text-gray-500">Expires 12/25</p>
                                </div>
                            </div>
                            <button className="text-primary-600 font-bold text-sm hover:underline">Update</button>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                        <h4 className="font-bold text-gray-900 mb-4">Invoice History</h4>
                        <div className="text-center py-8 text-gray-400 text-sm">
                            No invoices generated yet.
                        </div>
                    </div>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};
