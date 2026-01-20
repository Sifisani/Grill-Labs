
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
  
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (user) {
      const loadBranches = () => {
          const list = db.getAllButcheriesForUser(user);
          setButcheries(list);
          setIsSynced(db.isSynced);
          
          if (list.length > 0) {
            const currentIsValid = list.some(b => b.id === selectedButcheryId);
            if (!selectedButcheryId || !currentIsValid) {
              const mainBranch = list.find(b => (b as any).isMain) || list[0];
              setSelectedButcheryId(mainBranch.id);
            }
          }
      };

      loadBranches();
      const checkMessages = () => {
          setUnreadCount(db.getUnreadCount(user.id));
      };
      checkMessages();
      
      const unsub = db.subscribe(() => {
          checkMessages();
          loadBranches();
      });
      return unsub;
    }
  }, [user?.id, user?.ownerId, selectedButcheryId, setSelectedButcheryId]);

  interface NavItem {
    id: string;
    label: string;
    permission: Permission | 'any';
    icon: string;
    isMessages?: boolean;
    roleRequired?: string[];
  }

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', permission: 'analytics_view', icon: 'fa-chart-line' },
    { id: 'inventory', label: 'Inventory', permission: 'inventory_view', icon: 'fa-boxes-stacked' },
    { id: 'pos', label: 'Point of Sale', permission: 'pos_access', icon: 'fa-cash-register' },
    { id: 'sales', label: 'Sales History', permission: 'sales_view', icon: 'fa-history' },
    { id: 'messages', label: 'Messages', permission: 'any', icon: 'fa-envelope', isMessages: true },
    { id: 'users', label: 'Users', permission: 'users_manage', icon: 'fa-users' },
    { id: 'catalog', label: 'Master Catalog', permission: 'any', icon: 'fa-atlas', roleRequired: ['owner', 'developer'] },
  ];

  const hasPermission = (item: NavItem) => {
    if (!user) return false;
    if (user.role === 'developer') return true; 
    if (item.roleRequired && !item.roleRequired.includes(user.role)) return false;
    if (item.permission === 'any') return true;
    return user.permissions?.includes(item.permission as Permission) || user.role === 'owner';
  };

  const handleNavClick = (itemId: string) => {
      if (itemId === 'messages') {
          setIsMessagesOpen(true);
      } else {
          setCurrentPage(itemId);
      }
      setIsMobileMenuOpen(false);
  };

  const visibleNavItems = navItems.filter(item => hasPermission(item));

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      {/* Header */}
      <header className="bg-gradient-to-r from-gray-900 to-gray-800 text-white shadow-lg sticky top-0 z-30 animate-[slideUp_0.3s_ease-out]">
        <div className="container mx-auto px-4 py-3">
          <div className="flex justify-between items-center">
            
            <div 
              className="flex items-center gap-2 cursor-pointer group z-40 relative" 
              onClick={() => user?.role === 'owner' ? setCurrentPage('dashboard') : setCurrentPage('pos')}
            >
              <div className="bg-white p-1 rounded-lg shadow-sm transition-transform duration-300 group-hover:scale-105">
                <Logo className="w-8 h-8" showText={false} />
              </div>
              <div className="hidden sm:block">
                 <span className="font-logo text-2xl tracking-wide">
                    <span className="text-primary-500">Grill</span>
                    <span className="text-blue-400 ml-1">Labs</span>
                 </span>
              </div>
            </div>

            {/* Desktop Controls */}
            <div className="hidden md:flex items-center gap-6">
              
              {/* Branch Selector Logic */}
              {(user?.role === 'owner' || user?.role === 'developer' || butcheries.length > 0) && (
                <div className={`flex items-center px-4 py-1.5 rounded-xl border transition-all shadow-inner ${isSynced ? 'bg-gray-800/50 border-gray-700' : 'bg-amber-900/20 border-amber-500/50'}`}>
                   <i className={`fas fa-store text-[10px] mr-3 ${isSynced ? 'text-primary-400' : 'text-amber-400 animate-pulse'}`}></i>
                   <select 
                    value={selectedButcheryId}
                    onChange={(e) => setSelectedButcheryId(e.target.value)}
                    className="bg-transparent text-white text-xs font-black rounded-lg focus:ring-0 cursor-pointer outline-none min-w-[140px]"
                   >
                      {isSynced ? (
                          butcheries.length > 0 ? (
                            butcheries.map(b => (
                                <option key={b.id} value={b.id} className="bg-gray-800">{b.name}</option>
                            ))
                          ) : (
                            <option value="">No Branches Configured</option>
                          )
                      ) : (
                          <option value="">Syncing Infrastructure...</option>
                      )}
                   </select>
                </div>
              )}

              <div className="flex items-center gap-4 relative">
                <div 
                    className="text-right cursor-pointer hover:opacity-80 transition-opacity"
                    onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                >
                  <p className="font-bold text-sm text-white">{user?.firstName ? `${user.firstName} ${user.lastName?.charAt(0)}.` : user?.email}</p>
                  <p className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">
                    {user?.role}
                  </p>
                </div>
                <div 
                    className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center border border-gray-600 cursor-pointer hover:border-primary-500 transition-colors"
                    onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                >
                    <i className="fas fa-user text-gray-300"></i>
                </div>

                {isProfileMenuOpen && (
                    <div className="absolute top-12 right-0 bg-white rounded-xl shadow-xl border border-gray-200 w-48 py-2 z-50 animate-pop">
                        <div className="px-4 py-2 border-b border-gray-100">
                             <p className="text-xs font-bold text-gray-500 uppercase">Account</p>
                        </div>
                        <button 
                            onClick={() => { setCurrentPage('profile'); setIsProfileMenuOpen(false); }}
                            className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-primary-600 transition-colors flex items-center gap-2"
                        >
                            <i className="fas fa-cog"></i> Settings
                        </button>
                        <button 
                            onClick={logout}
                            className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
                        >
                            <i className="fas fa-sign-out-alt"></i> Logout
                        </button>
                    </div>
                )}
              </div>
            </div>

            <button 
              className="md:hidden text-white p-2 focus:outline-none z-40 relative"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              <div className="relative">
                  <i className={`fas ${isMobileMenuOpen ? 'fa-times' : 'fa-bars'} text-2xl transition-all duration-300`}></i>
                  {unreadCount > 0 && !isMobileMenuOpen && (
                      <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-gray-900 animate-pulse"></span>
                  )}
              </div>
            </button>
          </div>
        </div>
        
        {/* Desktop Navigation */}
        <div className="hidden md:block bg-white text-gray-600 shadow-sm border-b border-gray-200">
          <div className="container mx-auto px-4">
            <div className="flex gap-2 overflow-x-auto py-2 scrollbar-hide">
              {visibleNavItems.map((item, idx) => (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  style={{ animationDelay: `${idx * 50}ms` }}
                  className={`px-4 py-2 rounded-lg font-bold text-sm whitespace-nowrap btn-interactive flex items-center gap-2 transition-all relative ${
                    currentPage === item.id 
                      ? 'bg-primary-50 text-primary-700 border border-primary-200' 
                      : 'hover:bg-gray-50 text-gray-500 border border-transparent'
                  } animate-pop`}
                >
                  <div className="relative">
                      <i className={`fas ${item.icon} ${currentPage === item.id ? 'text-primary-600' : 'text-gray-400'}`}></i>
                      {item.isMessages && unreadCount > 0 && (
                          <span className="absolute -top-2 -right-2 bg-red-500 text-white text-[9px] w-4 h-4 flex items-center justify-center rounded-full border-2 border-white">
                              {unreadCount > 9 ? '9+' : unreadCount}
                          </span>
                      )}
                  </div>
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mobile Menu Overlay */}
        <div className={`fixed inset-0 bg-gray-900/95 backdrop-blur-sm z-30 transition-all duration-300 md:hidden flex flex-col pt-24 px-6 ${isMobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
            
            {/* Mobile Branch Selector */}
            {(user?.role === 'owner' || user?.role === 'developer' || butcheries.length > 0) && (
                <div className="mb-6">
                    <label className="text-xs text-gray-400 uppercase font-bold mb-2 block">Current Branch</label>
                    <select 
                        value={selectedButcheryId}
                        onChange={(e) => setSelectedButcheryId(e.target.value)}
                        className="w-full bg-gray-800 text-white border border-gray-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-primary-500 outline-none"
                    >
                        {isSynced ? (
                            butcheries.length > 0 ? (
                                butcheries.map(b => (
                                    <option key={b.id} value={b.id}>{b.name}</option>
                                ))
                            ) : (
                                <option value="">No Branches Configured</option>
                            )
                        ) : (
                            <option value="">Syncing Infrastructure...</option>
                        )}
                    </select>
                </div>
            )}

            {/* Mobile Nav Items */}
            <div className="space-y-2 flex-1 overflow-y-auto">
                {visibleNavItems.map((item) => (
                    <button
                        key={item.id}
                        onClick={() => handleNavClick(item.id)}
                        className={`w-full p-4 rounded-xl flex items-center gap-4 text-lg font-bold transition-all ${
                            currentPage === item.id 
                            ? 'bg-primary-600 text-white shadow-lg shadow-primary-900/50' 
                            : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                        }`}
                    >
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center relative ${currentPage === item.id ? 'bg-white/20' : 'bg-gray-700'}`}>
                             <i className={`fas ${item.icon}`}></i>
                             {item.isMessages && unreadCount > 0 && (
                                <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-gray-800"></span>
                             )}
                        </div>
                        {item.label}
                    </button>
                ))}
                
                <button
                    onClick={() => { setCurrentPage('profile'); setIsMobileMenuOpen(false); }}
                    className={`w-full p-4 rounded-xl flex items-center gap-4 text-lg font-bold transition-all ${
                        currentPage === 'profile' 
                        ? 'bg-primary-600 text-white shadow-lg' 
                        : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                    }`}
                >
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${currentPage === 'profile' ? 'bg-white/20' : 'bg-gray-700'}`}>
                         <i className="fas fa-cog"></i>
                    </div>
                    Settings & Profile
                </button>
            </div>

            <div className="py-6 border-t border-gray-800 mt-auto">
                 <div className="flex items-center justify-between mb-4">
                     <div>
                         <p className="text-white font-bold">{user?.email}</p>
                         <p className="text-primary-400 text-sm capitalize">{user?.role}</p>
                     </div>
                     <button onClick={logout} className="text-gray-400 hover:text-white">
                         <i className="fas fa-sign-out-alt text-xl"></i>
                     </button>
                 </div>
                 <p className="text-center text-xs text-gray-600">v2.0 Beta • Egrogen Studios</p>
            </div>
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 py-6 max-w-7xl relative">
        <div key={currentPage} className="page-enter">
          {children}
        </div>
      </main>

      <Messages isOpen={isMessagesOpen} onClose={() => setIsMessagesOpen(false)} />
    </div>
  );
};
