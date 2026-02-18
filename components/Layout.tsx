import React, { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../services/AuthContext';
import { db } from '../services/db';
import { Butchery, Permission } from '../types';
import { Logo } from './Logo';
import { Messages } from '../pages/Messages';
import { HelpCenter } from './HelpCenter';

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
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isSynced, setIsSynced] = useState(false);
  const [isCloudActive, setIsCloudActive] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  
  // PWA Install State
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    // Listen for PWA install event
    const handler = (e: any) => {
        // Prevent Chrome 67 and earlier from automatically showing the prompt
        e.preventDefault();
        // Stash the event so it can be triggered later.
        setInstallPrompt(e);
        console.log("PWA Install Prompt Captured");
    };
    window.addEventListener('beforeinstallprompt', handler);
    
    if (user) {
      const loadData = () => {
          const list = db.getAllButcheriesForUser(user);
          setButcheries(list);
          setIsSynced(db.isSynced);
          setIsCloudActive(db.isCloudActive);
          
          if (list.length > 0) {
            const currentIsValid = list.some(b => b.id === selectedButcheryId);
            if (!selectedButcheryId || !currentIsValid) {
              const mainBranch = list.find(b => (b as any).isMain) || list[0];
              setSelectedButcheryId(mainBranch.id);
            }
          }

          // Calculate Unread Messages
          const msgs = db.getUserMessages(user.id);
          const unread = msgs.filter(m => !m.isRead).length;
          setUnreadCount(unread);
      };

      loadData();
      const unsub = db.subscribe(loadData);
      return () => {
          unsub();
          window.removeEventListener('beforeinstallprompt', handler);
      };
    }
    
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, [user?.id, selectedButcheryId]);

  const handleInstallClick = async () => {
      if (!installPrompt) return;
      // Show the install prompt
      installPrompt.prompt();
      // Wait for the user to respond to the prompt
      const choiceResult = await installPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
          console.log('User accepted the install prompt');
          setInstallPrompt(null); // Hide button after install
      } else {
          console.log('User dismissed the install prompt');
      }
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', permission: 'analytics_view', icon: 'fa-chart-line' },
    { id: 'inventory', label: 'Inventory', permission: 'inventory_view', icon: 'fa-boxes-stacked' },
    { id: 'pos', label: 'Point of Sale', permission: 'pos_access', icon: 'fa-cash-register' },
    { id: 'sales', label: 'Sales History', permission: 'sales_view', icon: 'fa-history' },
    { id: 'users', label: 'Users', permission: 'users_manage', icon: 'fa-users' },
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
      {/* Header */}
      <header className="bg-gradient-to-r from-gray-900 to-gray-800 text-white shadow-lg sticky top-0 z-30">
        <div className="container mx-auto px-4 py-3 flex justify-between items-center">
            <div className="flex items-center gap-2 cursor-pointer group" onClick={() => setCurrentPage('dashboard')}>
              <div className="bg-white p-1 rounded-lg"><Logo className="w-8 h-8" showText={false} /></div>
              <span className="font-logo text-2xl tracking-wide"><span className="text-primary-500">Grill</span> Labs</span>
            </div>

            <div className="flex items-center gap-4">
                
                {/* PWA Install Button (Desktop) */}
                {installPrompt && (
                    <button
                        onClick={handleInstallClick}
                        className="hidden md:flex bg-primary-600 text-white px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary-500 transition-colors items-center gap-2 animate-pulse shadow-glow-orange"
                    >
                        <i className="fas fa-download"></i> Install App
                    </button>
                )}
                
                {/* Help Center Trigger - The Context Beacon */}
                <button 
                  onClick={() => setIsHelpOpen(true)}
                  className="w-10 h-10 rounded-full bg-gray-800 hover:bg-gray-700 border border-gray-700 flex items-center justify-center transition-colors group"
                  title="Operator Manual"
                >
                  <i className="fas fa-book text-gray-400 group-hover:text-white transition-colors"></i>
                </button>

                {/* Message Notification (Visible on Mobile & Desktop) */}
                <button 
                  onClick={() => setIsMessagesOpen(true)}
                  className="relative w-10 h-10 rounded-full bg-gray-800 hover:bg-gray-700 border border-gray-700 flex items-center justify-center transition-colors group"
                >
                  <i className={`fas fa-bell ${unreadCount > 0 ? 'text-primary-500 animate-swing' : 'text-gray-400 group-hover:text-white'}`}></i>
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-[9px] font-black flex items-center justify-center border border-gray-900 animate-pop">
                      {unreadCount}
                    </span>
                  )}
                </button>

                <div className="hidden md:flex items-center gap-6">
                    <div className={`flex items-center px-4 py-1.5 rounded-xl border transition-all ${isCloudActive ? 'bg-green-900/20 border-green-500/30' : 'bg-amber-900/20 border-amber-500/30'}`}>
                       <i className={`fas fa-bolt text-[10px] mr-3 ${isCloudActive ? 'text-green-400' : 'text-amber-400 animate-pulse'}`}></i>
                       <span className="text-[10px] font-black uppercase tracking-wider">{isCloudActive ? 'Enterprise Live' : 'Connecting...'}</span>
                    </div>
                    
                    {user?.role === 'developer' && (
                        <button 
                            onClick={() => setCurrentPage('admin')}
                            className="bg-red-900/50 border border-red-500/30 text-red-400 px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-900/80 transition-colors flex items-center gap-2"
                        >
                            <i className="fas fa-eye"></i> God Mode
                        </button>
                    )}
                    
                    <div className="relative group cursor-pointer" onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}>
                       <div className="flex items-center gap-3">
                          <div className="text-right">
                            <p className="font-bold text-xs">{user?.firstName || user?.email}</p>
                            <p className="text-[9px] text-gray-400 uppercase font-black">{user?.role}</p>
                          </div>
                          <div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center border border-gray-600"><i className="fas fa-user text-gray-400"></i></div>
                       </div>
                       {isProfileMenuOpen && (
                            <div className="absolute top-12 right-0 bg-white rounded-xl shadow-xl border border-gray-200 w-56 py-2 z-50 text-gray-800 animate-pop overflow-hidden">
                                <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Account Actions</p>
                                </div>

                                <button 
                                    onClick={() => { setCurrentPage('profile'); setIsProfileMenuOpen(false); }} 
                                    className="w-full text-left px-4 py-3 text-sm font-bold text-gray-700 hover:bg-primary-50 hover:text-primary-600 flex items-center gap-3 transition-colors"
                                >
                                    <i className="fas fa-cog text-gray-400"></i> System Configuration
                                </button>

                                <button 
                                    onClick={logout} 
                                    className="w-full text-left px-4 py-3 text-sm font-bold text-red-600 hover:bg-red-50 flex items-center gap-3 transition-colors border-t border-gray-100"
                                >
                                    <i className="fas fa-sign-out-alt"></i> Logout
                                </button>
                            </div>
                       )}
                    </div>
                </div>

                {/* Mobile Profile Trigger (Visible on small screens) */}
                <div className="md:hidden relative" onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}>
                     <div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center border border-gray-600"><i className="fas fa-bars text-gray-400"></i></div>
                     {isProfileMenuOpen && (
                            <div className="absolute top-12 right-0 bg-white rounded-xl shadow-xl border border-gray-200 w-56 py-2 z-50 text-gray-800 animate-pop overflow-hidden">
                                <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{user?.firstName || 'User'}</p>
                                </div>
                                
                                {installPrompt && (
                                    <button 
                                        onClick={() => { handleInstallClick(); setIsProfileMenuOpen(false); }}
                                        className="w-full text-left px-4 py-3 text-sm font-bold text-green-600 hover:bg-green-50 flex items-center gap-3 transition-colors bg-green-50/50"
                                    >
                                        <i className="fas fa-download"></i> Install App
                                    </button>
                                )}

                                <button 
                                    onClick={() => { setCurrentPage('profile'); setIsProfileMenuOpen(false); }} 
                                    className="w-full text-left px-4 py-3 text-sm font-bold text-gray-700 hover:bg-primary-50 hover:text-primary-600 flex items-center gap-3 transition-colors"
                                >
                                    <i className="fas fa-cog text-gray-400"></i> Settings
                                </button>

                                <button 
                                    onClick={logout} 
                                    className="w-full text-left px-4 py-3 text-sm font-bold text-red-600 hover:bg-red-50 flex items-center gap-3 transition-colors border-t border-gray-100"
                                >
                                    <i className="fas fa-sign-out-alt"></i> Logout
                                </button>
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
        
        {/* Mobile Navigation Bar */}
        <div className="md:hidden bg-white text-gray-600 shadow-sm border-b border-gray-200 overflow-x-auto scrollbar-hide">
             <div className="flex gap-2 p-2 min-w-max">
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
      
      {/* Mobile Floating Install Button (FAB) */}
      {installPrompt && (
          <button 
            onClick={handleInstallClick}
            className="md:hidden fixed bottom-6 right-6 z-50 bg-primary-600 text-white w-14 h-14 rounded-full shadow-glow-orange flex items-center justify-center animate-bounce"
            title="Install App"
          >
              <i className="fas fa-download text-xl"></i>
          </button>
      )}
      
      <Messages isOpen={isMessagesOpen} onClose={() => setIsMessagesOpen(false)} />
      <HelpCenter isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </div>
  );
};