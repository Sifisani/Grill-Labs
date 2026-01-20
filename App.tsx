
import React, { useContext, useState, useMemo } from 'react';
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

const AppContent = () => {
  const { user, isLoading } = useContext(AuthContext);
  const [currentPage, setCurrentPage] = useState<string>('dashboard');
  const [selectedButcheryId, setSelectedButcheryId] = useState<string>('');
  const [inventoryFilter, setInventoryFilter] = useState<{ lowStockOnly?: boolean }>({});
  const [authView, setAuthView] = useState<'landing' | 'login' | 'privacy' | 'terms' | 'support'>('landing');

  if (isLoading) return <div className="min-h-screen bg-gray-900 flex items-center justify-center text-white font-black animate-pulse uppercase tracking-[0.5em]">Initializing Grill Labs...</div>;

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
      case 'catalog':
        return <CatalogManagement />;
      case 'profile':
        return <Profile />;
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
