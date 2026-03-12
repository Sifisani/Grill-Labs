import React, { useContext, useState, useEffect } from 'react';
import { AuthProvider, AuthContext } from './services/AuthContext';
import { db } from './services/db';
import { Login } from './pages/Login';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Inventory } from './pages/Inventory';
import { POS } from './pages/POS';
import { SalesHistory } from './pages/SalesHistory';
import { UserManagement } from './pages/UserManagement';
import { Profile } from './pages/Profile';
import { LandingPage } from './pages/LandingPage';
import { PrivacyPolicy } from './pages/PrivacyPolicy';
import { TermsOfService } from './pages/TermsOfService';
import { SupportPage } from './pages/SupportPage';
import { MasterCatalog } from './pages/MasterCatalog';
import { WastageLogPage } from './pages/WastageLogPage';
import { HelpCenter } from './pages/HelpCenter';
import { AdminMonitor } from './pages/AdminMonitor';
import { ActivityAudit } from './pages/ActivityAudit';
import { Messages } from './pages/Messages';

const AppContent = () => {
  const { user, isLoading: isAuthLoading } = useContext(AuthContext);
  const [currentPage, setCurrentPage] = useState<string>('dashboard');
  const [selectedButcheryId, setSelectedButcheryId] = useState<string>('');
  const [inventoryFilter, setInventoryFilter] = useState<{ lowStockOnly?: boolean }>({});
  const [authView, setAuthView] = useState<'landing' | 'login' | 'privacy' | 'terms' | 'support'>('landing');
  const [isMessagesOpen, setIsMessagesOpen] = useState(false);

  // CTO UPDATE: Removed the blocking 'requiresSetup' logic. 
  // Configuration is now handled via the Dashboard Nudge -> Profile Settings flow.

  // CTO FIX: Auto-select first butchery if none selected
  useEffect(() => {
      if (user && !selectedButcheryId) {
          const butcheries = db.getAllButcheriesForUser(user);
          if (butcheries.length > 0) {
              setSelectedButcheryId(butcheries[0].id);
          }
      }
  }, [user, selectedButcheryId]);

  if (isAuthLoading) {
      return (
        <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center text-white space-y-6">
            <div className="w-16 h-16 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
            <div className="font-black animate-pulse uppercase tracking-[0.3em] text-sm text-primary-500">
                Authenticating...
            </div>
        </div>
      );
  }

  if (!user) {
    if (authView === 'privacy') return <PrivacyPolicy onBack={() => setAuthView('landing')} />;
    if (authView === 'terms') return <TermsOfService onBack={() => setAuthView('landing')} />;
    if (authView === 'support') return <SupportPage onBack={() => setAuthView('landing')} />;
    if (authView === 'landing') return <LandingPage onNavigate={setAuthView} />;
    return <Login onBack={() => setAuthView('landing')} />;
  }

  const navigateToInventory = (filters: { lowStockOnly?: boolean }) => {
    setInventoryFilter(filters);
    setCurrentPage('inventory');
  };

  const renderPage = () => {
    // Permission Guard Helper
    const hasPermission = (perm: string) => {
        return user?.role === 'owner' || user?.permissions?.includes(perm as any);
    };

    switch (currentPage) {
      case 'dashboard':
        return <Dashboard 
                  selectedButcheryId={selectedButcheryId} 
                  onNavigateToLowStock={() => navigateToInventory({ lowStockOnly: true })} 
                  onSelectButchery={setSelectedButcheryId}
                  onNavigateToSettings={() => setCurrentPage('profile')}
                  onNavigateToActivityAudit={() => setCurrentPage('activity_audit')}
                />;
      case 'inventory':
        return hasPermission('inventory_view') 
            ? <Inventory selectedButcheryId={selectedButcheryId} initialFilters={inventoryFilter} onFiltersClear={() => setInventoryFilter({})} />
            : <div className="p-8 text-center text-gray-500">Access Denied</div>;
      case 'pos':
        return hasPermission('pos_access')
            ? <POS selectedButcheryId={selectedButcheryId} onSelectButchery={setSelectedButcheryId} />
            : <div className="p-8 text-center text-gray-500">Access Denied</div>;
      case 'sales':
        return hasPermission('sales_view')
            ? <SalesHistory selectedButcheryId={selectedButcheryId} />
            : <div className="p-8 text-center text-gray-500">Access Denied</div>;
      case 'users':
        return hasPermission('users_manage')
            ? <UserManagement />
            : <div className="p-8 text-center text-gray-500">Access Denied</div>;
      case 'profile':
        return user?.role === 'owner' 
            ? <Profile />
            : <div className="p-8 text-center text-gray-500">Access Denied</div>;
      case 'wastage':
        return hasPermission('inventory_manage')
            ? <WastageLogPage selectedButcheryId={selectedButcheryId} />
            : <div className="p-8 text-center text-gray-500">Access Denied</div>;
      case 'master-catalog':
        return hasPermission('inventory_manage')
            ? <MasterCatalog />
            : <div className="p-8 text-center text-gray-500">Access Denied</div>;
      case 'support':
        return <HelpCenter onOpenChat={() => setIsMessagesOpen(true)} />;
      case 'admin': // CTO Route
        return <AdminMonitor />;
      case 'activity_audit':
        return user?.role === 'owner' || user?.role === 'developer'
            ? <ActivityAudit selectedButcheryId={selectedButcheryId} onBack={() => setCurrentPage('dashboard')} />
            : <div className="p-8 text-center text-gray-500">Access Denied</div>;
      default:
        return <Dashboard 
                  selectedButcheryId={selectedButcheryId} 
                  onNavigateToLowStock={() => navigateToInventory({ lowStockOnly: true })} 
                  onSelectButchery={setSelectedButcheryId}
                  onNavigateToSettings={() => setCurrentPage('profile')}
                  onNavigateToActivityAudit={() => setCurrentPage('activity_audit')}
                />;
    }
  };

  // If user is developer and explicitly wants to see admin, don't wrap in Standard Layout
  if (currentPage === 'admin' && user?.role === 'developer') {
      return (
        <>
            <div className="fixed top-4 right-4 z-[9999]">
                <button onClick={() => setCurrentPage('dashboard')} className="bg-gray-800 text-white px-4 py-2 rounded text-xs font-bold border border-gray-700 hover:bg-gray-700">
                    Exit God Mode
                </button>
            </div>
            <AdminMonitor />
        </>
      );
  }

  return (
    <>
      <Layout 
        currentPage={currentPage} 
        setCurrentPage={setCurrentPage} 
        selectedButcheryId={selectedButcheryId}
        setSelectedButcheryId={setSelectedButcheryId}
      >
        {renderPage()}
      </Layout>
      <Messages isOpen={isMessagesOpen} onClose={() => setIsMessagesOpen(false)} />
    </>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}