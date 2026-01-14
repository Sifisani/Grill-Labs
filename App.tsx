
import React, { useContext, useState, useEffect, useMemo } from 'react';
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

// Skeleton Loader Component
const AppSkeleton = () => (
  <div className="min-h-screen bg-gray-100 flex flex-col animate-pulse">
    {/* Header Skeleton */}
    <div className="bg-white h-16 shadow-sm border-b border-gray-200"></div>
    <div className="container mx-auto px-4 py-6 max-w-7xl flex-1 flex gap-6">
       {/* Sidebar/Nav Skeleton (Hidden on mobile) */}
       <div className="hidden md:block w-64 space-y-4">
          <div className="h-10 bg-gray-200 rounded-lg w-full"></div>
          <div className="h-10 bg-gray-200 rounded-lg w-full"></div>
          <div className="h-10 bg-gray-200 rounded-lg w-full"></div>
       </div>
       {/* Main Content Skeleton */}
       <div className="flex-1 space-y-6">
          <div className="h-32 bg-gray-200 rounded-xl w-full"></div>
          <div className="grid grid-cols-3 gap-6">
             <div className="h-40 bg-gray-200 rounded-xl"></div>
             <div className="h-40 bg-gray-200 rounded-xl"></div>
             <div className="h-40 bg-gray-200 rounded-xl"></div>
          </div>
       </div>
    </div>
  </div>
);

const AppContent = () => {
  const { user, isLoading } = useContext(AuthContext);
  const [currentPage, setCurrentPage] = useState<string>('dashboard');
  const [selectedButcheryId, setSelectedButcheryId] = useState<string>('');
  const [inventoryFilter, setInventoryFilter] = useState<{ lowStockOnly?: boolean }>({});
  
  const [authView, setAuthView] = useState<'landing' | 'login' | 'privacy' | 'terms' | 'support'>('landing');

  // SAFEGUARD: Detect if there are branches available
  const hasBranches = useMemo(() => {
      if (!user) return false;
      return db.getAllButcheriesForUser(user).length > 0;
  }, [user, isLoading]); // db changes trigger re-notifies

  // Helper to navigate with parameters
  const navigateToInventory = (filters: { lowStockOnly?: boolean }) => {
    setInventoryFilter(filters);
    setCurrentPage('inventory');
  };

  if (isLoading) {
    return <AppSkeleton />;
  }

  // Unauthenticated Flow
  if (!user) {
    if (authView === 'privacy') return <PrivacyPolicy onBack={() => setAuthView('landing')} />;
    if (authView === 'terms') return <TermsOfService onBack={() => setAuthView('landing')} />;
    if (authView === 'support') return <SupportPage onBack={() => setAuthView('landing')} />;
    if (authView === 'landing') return <LandingPage onNavigate={setAuthView} />;
    return <Login onBack={() => setAuthView('landing')} />;
  }

  // Authenticated Flow
  const renderPage = () => {
    // FORCE DASHBOARD if no branch selected OR if no branches exist
    if (!selectedButcheryId || !hasBranches) {
        return <Dashboard selectedButcheryId={selectedButcheryId} onNavigateToLowStock={() => navigateToInventory({ lowStockOnly: true })} />;
    }

    switch (currentPage) {
      case 'dashboard':
        return <Dashboard selectedButcheryId={selectedButcheryId} onNavigateToLowStock={() => navigateToInventory({ lowStockOnly: true })} />;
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
      default:
        return <Dashboard selectedButcheryId={selectedButcheryId} onNavigateToLowStock={() => navigateToInventory({ lowStockOnly: true })} />;
    }
  };

  return (
    <Layout 
      currentPage={currentPage} 
      setCurrentPage={(page) => {
        if (page !== 'inventory') setInventoryFilter({}); // Clear filters when navigating normally
        setCurrentPage(page);
      }} 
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
