
import React, { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../services/AuthContext';
import { db } from '../services/db';
import { Butchery, Permission } from '../types';
import { Logo } from './Logo';
import { Messages } from '../pages/Messages';

interface LayoutProps {
  children: React.ReactNode;
  currentPage: string;
  setCurrentPage: (page: string) => void;
  selectedButcheryId: string;
  setSelectedButcheryId: (id: string) => void;
}

export const Layout: React.FC<LayoutProps> = ({ 
  children, 
  currentPage, 
  setCurrentPage,
  selectedButcheryId,
  setSelectedButcheryId
}) => {
  const { user, logout } = useContext(AuthContext);
  const [butcheries, setButcheries] = useState<Butchery[]>([]);
  const [isMessagesOpen, setIsMessagesOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isSynced, setIsSynced] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (user) {
      const loadBranches = () => {
          const list = db.getAllButcheriesForUser(user);
          setButcheries(list);
          setIsSynced(db.isSynced);
          setQuotaExceeded(db.isQuotaExceeded);
          setIsRetrying((db as any).isRetrying || false);
          
          if (list.length > 0) {
            const currentIsValid = list.some(b => b.id === selectedButcheryId);
            if (!selectedButcheryId || !currentIsValid) {
              const mainBranch = list.find(b => (b as any).isMain) || list[0];
              setSelectedButcheryId(mainBranch.id);
            }
          }
      };

      loadBranches();
      const unsub = db.subscribe(() => {
          loadBranches();
      });
      return unsub;
    }
  }, [user?.id, selectedButcheryId]);

  const handleReconnect = async () => {
      await db.attemptCloudConnection();
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', permission: 'analytics_view', icon: 'fa-chart-line' },
    { id: 'inventory', label: 'Inventory', permission: 'inventory_view', icon: 'fa-boxes-stacked' },
    { id: 'pos', label: 'Point of Sale', permission: 'pos_access', icon: 'fa-cash-register' },
    { id: 'sales', label: 'Sales History', permission: 'sales_view', icon: 'fa-history' },
    { id: 'users', label: 'Users', permission: 'users_manage', icon: 'fa-users' },
    { id: 'catalog', label: 'Master Catalog', permission: 'any', icon: 'fa-atlas', roleRequired: ['owner', 'developer'] },
  ];

  const hasPermission = (item: any) => {
    if (!user) return false;
    if (user.role === 'developer') return true; 
    if (item.roleRequired && !item.roleRequired.includes(user.role)) return false;
    if (item.permission === 'any') return true;
    return user.permissions?.includes(item.permission as Permission) || user.role === 'owner';
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      {/* Quota Warning Banner with Reconnect Action */}
      {quotaExceeded && (
          <div className="bg-amber-600 text-white text-[10px] font-black uppercase py-2.5 px-4 text-center tracking-[0.1em] z-[100] flex items-center justify-center gap-4">
              <div className="flex items-center gap-2">
                <i className={`fas ${isRetrying ? 'fa-spinner fa-spin' : 'fa-exclamation-triangle'}`}></i> 
                Cloud Quota Exceeded • Sandbox Mode Active
              </div>
              <button 
                onClick={handleReconnect}
                disabled={isRetrying}
                className="bg-white/20 hover:bg-white/40 px-3 py-1 rounded-full border border-white/30 transition-all flex items-center gap-2 disabled:opacity-50"
              >
                  {isRetrying ? 'Checking...' : 'Reconnect Cloud Now'}
              </button>
          </div>
      )}

      {/* Header */}
      <header className="bg-gradient-to-r from-gray-900 to-gray-800 text-white shadow-lg sticky top-0 z-30">
        <div className="container mx-auto px-4 py-3 flex justify-between items-center">
            <div className="flex items-center gap-2 cursor-pointer group" onClick={() => setCurrentPage('dashboard')}>
              <div className="bg-white p-1 rounded-lg"><Logo className="w-8 h-8" showText={false} /></div>
              <span className="font-logo text-2xl tracking-wide"><span className="text-primary-500">Grill</span> Labs</span>
            </div>

            <div className="hidden md:flex items-center gap-6">
                <div className={`flex items-center px-4 py-1.5 rounded-xl border transition-all ${isSynced && !quotaExceeded ? 'bg-gray-800/50 border-gray-700' : 'bg-amber-900/20 border-amber-500/50'}`}>
                   <i className={`fas fa-cloud text-[10px] mr-3 ${isSynced && !quotaExceeded ? 'text-green-400' : 'text-amber-400 animate-pulse'}`}></i>
                   <span className="text-[10px] font-black uppercase">{isSynced && !quotaExceeded ? 'Cloud Active' : 'Offline Sandbox'}</span>
                </div>
                
                <div className="relative group cursor-pointer" onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}>
                   <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="font-bold text-xs">{user?.firstName || user?.email}</p>
                        <p className="text-[9px] text-gray-400 uppercase font-black">{user?.role}</p>
                      </div>
                      <div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center border border-gray-600"><i className="fas fa-user text-gray-400"></i></div>
                   </div>
                   {isProfileMenuOpen && (
                        <div className="absolute top-12 right-0 bg-white rounded-xl shadow-xl border border-gray-200 w-48 py-2 z-50 text-gray-800 animate-pop">
                            <button onClick={logout} className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"><i className="fas fa-sign-out-alt"></i> Logout</button>
                        </div>
                   )}
                </div>
            </div>
        </div>
        
        <div className="hidden md:block bg-white text-gray-600 shadow-sm border-b border-gray-200">
          <div className="container mx-auto px-4 flex gap-2 overflow-x-auto py-2">
              {navItems.filter(hasPermission).map(item => (
                <button
                  key={item.id}
                  onClick={() => setCurrentPage(item.id)}
                  className={`px-4 py-2 rounded-lg font-bold text-xs whitespace-nowrap flex items-center gap-2 transition-all ${currentPage === item.id ? 'bg-primary-50 text-primary-700 border border-primary-200' : 'hover:bg-gray-50 text-gray-500'}`}
                >
                  <i className={`fas ${item.icon}`}></i> {item.label}
                </button>
              ))}
          </div>
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 py-6 max-w-7xl">
          {children}
      </main>
      
      <Messages isOpen={isMessagesOpen} onClose={() => setIsMessagesOpen(false)} />
    </div>
  );
};
