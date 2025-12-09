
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
  const [connectionStatus, setConnectionStatus] = useState<'cloud' | 'local'>('local');

  useEffect(() => {
    // Check connection mode on mount
    setConnectionStatus(db.isCloudActive ? 'cloud' : 'local');

    if (user) {
      const list = db.getAllButcheriesForUser(user);
      setButcheries(list);
      // Ensure selected butchery is valid or set to first available
      if (list.length > 0 && (!selectedButcheryId || !list.find(b => b.id === selectedButcheryId))) {
        setSelectedButcheryId(list[0].id);
      }
    }
  }, [user, selectedButcheryId, setSelectedButcheryId]);

  interface NavItem {
    id: string;
    label: string;
    permission: Permission | 'any';
    icon: string;
  }

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', permission: 'analytics_view', icon: 'fa-chart-line' },
    { id: 'inventory', label: 'Inventory', permission: 'inventory_view', icon: 'fa-boxes-stacked' },
    { id: 'pos', label: 'Point of Sale', permission: 'pos_access', icon: 'fa-cash-register' },
    { id: 'sales', label: 'Sales History', permission: 'sales_view', icon: 'fa-history' },
    { id: 'messages', label: 'Messages', permission: 'any', icon: 'fa-envelope' },
    { id: 'users', label: 'Users', permission: 'users_manage', icon: 'fa-users' },
  ];

  const hasPermission = (permission: Permission | 'any') => {
    if (!user) return false;
    if (user.role === 'owner') return true; 
    if (permission === 'any') return true;
    return user.permissions?.includes(permission);
  };

  const handleNavClick = (itemId: string) => {
      if (itemId === 'messages') {
          setIsMessagesOpen(true);
      } else {
          setCurrentPage(itemId);
      }
      setIsMobileMenuOpen(false);
  };

  const visibleNavItems = navItems.filter(item => hasPermission(item.permission));

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      {/* Header */}
      <header className="bg-gradient-to-r from-gray-900 to-gray-800 text-white shadow-lg sticky top-0 z-30 animate-[slideUp_0.3s_ease-out]">
        <div className="container mx-auto px-4 py-3">
          <div className="flex justify-between items-center">
            
            {/* Logo & Branding */}
            <div 
              className="flex items-center gap-2 cursor-pointer group z-40 relative" 
              onClick={() => user?.role === 'owner' ? setCurrentPage('dashboard') : setCurrentPage('pos')}
            >
              {/* Use the Monogram Icon */}
              <div className="bg-white p-1 rounded-lg shadow-sm transition-transform duration-300 group-hover:scale-105">
                <Logo className="w-8 h-8" showText={false} />
              </div>
              <div className="hidden sm:block">
                 {/* Use full logo text for branding consistency */}
                 <span className="font-logo text-2xl tracking-wide">
                    <span className="text-primary-500">Grill</span>
                    <span className="text-blue-400 ml-1">Labs</span>
                 </span>
              </div>
            </div>

            {/* Desktop Controls */}
            <div className="hidden md:flex items-center gap-6">
              
              {/* System Status Indicator */}
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-gray-800 border border-gray-700 shadow-inner" title={connectionStatus === 'cloud' ? "Connected to Google Cloud" : "Running Locally (Storage)"}>
                  <div className={`w-2 h-2 rounded-full ${connectionStatus === 'cloud' ? 'bg-green-500 animate-pulse' : 'bg-orange-500'}`}></div>
                  <span className="text-[10px] text-gray-300 font-bold uppercase tracking-wider">{connectionStatus}</span>
              </div>

              {butcheries.length > 0 && (
                <div>
                   <label className="text-xs text-gray-400 mr-2 font-bold uppercase">Branch:</label>
                   <select 
                    value={selectedButcheryId}
                    onChange={(e) => setSelectedButcheryId(e.target.value)}
                    className="bg-gray-700 text-white border border-gray-600 text-sm rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-primary-500 cursor-pointer transition-all hover:bg-gray-600 outline-none"
                   >
                      {butcheries.map(b => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                   </select>
                </div>
              )}

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="font-bold text-sm text-white">{user?.email}</p>
                  <p className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">
                    {user?.role}
                  </p>
                </div>
                <button
                  onClick={logout}
                  className="bg-gray-700 text-white px-4 py-1.5 rounded-lg text-xs font-bold shadow-sm btn-interactive hover:bg-red-600 hover:text-white transition-colors border border-gray-600"
                >
                  Logout
                </button>
              </div>
            </div>

            {/* Mobile Menu Button */}
            <button 
              className="md:hidden text-white p-2 focus:outline-none z-40 relative"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              <i className={`fas ${isMobileMenuOpen ? 'fa-times' : 'fa-bars'} text-2xl transition-all duration-300`}></i>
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
                  className={`px-4 py-2 rounded-lg font-bold text-sm whitespace-nowrap btn-interactive flex items-center gap-2 transition-all ${
                    currentPage === item.id 
                      ? 'bg-primary-50 text-primary-700 border border-primary-200' 
                      : 'hover:bg-gray-50 text-gray-500 border border-transparent'
                  } animate-pop`}
                >
                  <i className={`fas ${item.icon} ${currentPage === item.id ? 'text-primary-600' : 'text-gray-400'}`}></i>
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mobile Mobile Menu Overlay */}
        <div className={`fixed inset-0 bg-gray-900/95 backdrop-blur-sm z-30 transition-all duration-300 md:hidden flex flex-col pt-24 px-6 ${isMobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
            
            {/* Mobile Status */}
            <div className="flex items-center justify-between mb-6 bg-gray-800 p-3 rounded-lg border border-gray-700">
                <span className="text-gray-400 text-xs font-bold uppercase">System Status</span>
                <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${connectionStatus === 'cloud' ? 'bg-green-500' : 'bg-orange-500'}`}></div>
                    <span className="text-white text-xs font-bold uppercase">{connectionStatus}</span>
                </div>
            </div>

            {/* Mobile Branch Selector */}
            {butcheries.length > 0 && (
                <div className="mb-6">
                    <label className="text-xs text-gray-400 uppercase font-bold mb-2 block">Current Branch</label>
                    <select 
                        value={selectedButcheryId}
                        onChange={(e) => setSelectedButcheryId(e.target.value)}
                        className="w-full bg-gray-800 text-white border border-gray-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-primary-500 outline-none"
                    >
                        {butcheries.map(b => (
                            <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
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
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${currentPage === item.id ? 'bg-white/20' : 'bg-gray-700'}`}>
                             <i className={`fas ${item.icon}`}></i>
                        </div>
                        {item.label}
                    </button>
                ))}
            </div>

            {/* Mobile User Footer */}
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

      {/* Main Content with Transition */}
      <main className="flex-1 container mx-auto px-4 py-6 max-w-7xl relative">
        <div key={currentPage} className="page-enter">
          {children}
        </div>
      </main>

      {/* Messages Overlay */}
      <Messages isOpen={isMessagesOpen} onClose={() => setIsMessagesOpen(false)} />
    </div>
  );
};
