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
import { CatalogManagement } from './pages/CatalogManagement';
import { SetupWizard } from './pages/SetupWizard';

const AppContent = () => {
  const { user, isLoading: isAuthLoading } = useContext(AuthContext);
  const [currentPage, setCurrentPage] = useState<string>('dashboard');
  const [selectedButcheryId, setSelectedButcheryId] = useState<string>('');
  const [inventoryFilter, setInventoryFilter] = useState<{ lowStockOnly?: boolean }>({});
  const [authView, setAuthView] = useState<'landing' | 'login' | 'privacy' | 'terms' | 'support'>('landing');
  
  // CTO FIX: State to track if we need to run the setup wizard
  // We initialize as 'checking' (null) to prevent premature rendering
  const [requiresSetup, setRequiresSetup] = useState<boolean | null>(null);

  // Check Business Configuration on User Load
  useEffect(() => {
    // 1. If no user, reset checks
    if (!user) {
        setRequiresSetup(null);
        return;
    }

    let safetyTimer: any;

    const performCheck = () => {
        const rootOwnerId = user.ownerId || user.id;
        const businesses = db.getBusinesses(rootOwnerId);
        
        // Scenario A: Business data found locally
        if (businesses.length > 0) {
            const biz = businesses[0];
            // If costingMethod exists, setup is done. If null/undefined, setup is needed.
            if (biz.costingMethod) {
                setRequiresSetup(false);
            } else {
                setRequiresSetup(true);
            }
            return true; // Check complete
        } 
        
        // Scenario B: No business found yet...
        // If DB says it's fully synced or we are in local mode, then we truly have no business -> Needs Setup
        if (db.isSynced || !db.useCloud) {
             setRequiresSetup(true); 
             return true;
        }

        // Scenario C: Still syncing... return false to keep waiting
        return false;
    };

    // Initial attempt
    if (!performCheck()) {
        // If initial check failed (data not ready), subscribe to updates
        const unsub = db.subscribe(() => {
            performCheck();
        });

        // Safety Valve: If after 4 seconds we still haven't found a business configuration, 
        // assume it doesn't exist (or network is dead) and trigger setup to be safe.
        // This prevents infinite loading screens.
        safetyTimer = setTimeout(() => {
             setRequiresSetup(prev => (prev === null ? true : prev));
        }, 4000);

        return () => {
            unsub();
            clearTimeout(safetyTimer);
        };
    }

  }, [user]);

  // Combined Loading State: Auth OR Business Logic Check
  const isSystemInitializing = isAuthLoading || (user && requiresSetup === null);

  if (isSystemInitializing) {
      return (
        <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center text-white space-y-6">
            <div className="w-16 h-16 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
            <div className="font-black animate-pulse uppercase tracking-[0.3em] text-sm text-primary-500">
                {isAuthLoading ? 'Authenticating...' : 'Syncing Financial Core...'}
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

  // CTO INTERCEPTION: If business logic is not defined, show Setup Wizard
  // Exception: If user is 'developer' (admin), allow bypass
  if (requiresSetup && user.role !== 'developer') {
      return <SetupWizard onComplete={() => setRequiresSetup(false)} />;
  }

  const navigateToInventory = (filters: { lowStockOnly?: boolean }) => {
    setInventoryFilter(filters);
    setCurrentPage('inventory');
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard 
                  selectedButcheryId={selectedButcheryId} 
                  onNavigateToLowStock={() => navigateToInventory({ lowStockOnly: true })} 
                  onSelectButchery={setSelectedButcheryId}
                />;
      case 'inventory':
        return <Inventory selectedButcheryId={selectedButcheryId} initialFilters={inventoryFilter} onFiltersClear={() => setInventoryFilter({})} />;
      case 'pos':
        return <POS selectedButcheryId={selectedButcheryId} onSelectButchery={setSelectedButcheryId} />;
      case 'sales':
        return <SalesHistory selectedButcheryId={selectedButcheryId} />;
      case 'users':
        return <UserManagement />;
      case 'profile':
        return <Profile />;
      case 'catalog': // Developer Route
        return <CatalogManagement />; 
      default:
        return <Dashboard selectedButcheryId={selectedButcheryId} onSelectButchery={setSelectedButcheryId} />;
    }
  };

  return (
    <Layout 
      currentPage={currentPage} 
      setCurrentPage={setCurrentPage} 
      selectedButcheryId={selectedButcheryId}
      setSelectedButcheryId={setSelectedButcheryId}
    >
      {renderPage()}
    </Layout>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}