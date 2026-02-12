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
  const { user, isLoading } = useContext(AuthContext);
  const [currentPage, setCurrentPage] = useState<string>('dashboard');
  const [selectedButcheryId, setSelectedButcheryId] = useState<string>('');
  const [inventoryFilter, setInventoryFilter] = useState<{ lowStockOnly?: boolean }>({});
  const [authView, setAuthView] = useState<'landing' | 'login' | 'privacy' | 'terms' | 'support'>('landing');
  
  // CTO Feature: Mandatory Setup Logic
  const [isBusinessConfigured, setIsBusinessConfigured] = useState<boolean>(false);
  const [checkingConfig, setCheckingConfig] = useState<boolean>(false);

  // Check Business Configuration on User Load
  useEffect(() => {
    if (user) {
        setCheckingConfig(true);
        // We need to fetch the business to see if costing method is set
        const check = () => {
            const businesses = db.getBusinesses(user.ownerId || user.id);
            if (businesses.length > 0) {
                // If the user is just a cashier/manager, they might not have the right to setup, 
                // but the system should check if the OWNER has set it up. 
                // For simplicity in MVP, we check if the business object has the field.
                const biz = businesses[0];
                if (biz.costingMethod) {
                    setIsBusinessConfigured(true);
                } else {
                    setIsBusinessConfigured(false);
                }
            } else {
                // Should technically not happen if registration worked, but safe fallback
                setIsBusinessConfigured(false);
            }
            setCheckingConfig(false);
        };
        
        // Initial check
        check();
        
        // Subscribe to changes (in case another user updates it in real-time)
        const unsub = db.subscribe(check);
        return unsub;
    }
  }, [user]);

  if (isLoading) return <div className="min-h-screen bg-gray-900 flex items-center justify-center text-white font-black animate-pulse uppercase tracking-[0.5em]">Initializing Grill Labs...</div>;

  if (!user) {
    if (authView === 'privacy') return <PrivacyPolicy onBack={() => setAuthView('landing')} />;
    if (authView === 'terms') return <TermsOfService onBack={() => setAuthView('landing')} />;
    if (authView === 'support') return <SupportPage onBack={() => setAuthView('landing')} />;
    if (authView === 'landing') return <LandingPage onNavigate={setAuthView} />;
    return <Login onBack={() => setAuthView('landing')} />;
  }

  // CTO INTERCEPTION: If business logic is not defined, show Setup Wizard
  // Exception: If user is 'developer' (admin), allow bypass
  if (!isBusinessConfigured && !checkingConfig && user.role !== 'developer') {
      return <SetupWizard onComplete={() => setIsBusinessConfigured(true)} />;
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