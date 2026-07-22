import React, { useState, useContext } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Package, 
  ShoppingCart, 
  History, 
  Users, 
  Settings, 
  Menu, 
  X,
  LogOut,
  HelpCircle,
  BarChart3,
  Trash2,
  BookOpen
} from 'lucide-react';
import { Logo } from './Logo';
import { useAuthStore } from '@infra/store/authStore';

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
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { user } = useAuthStore();
  const { logout } = useAuthStore();

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, requiredPerm: null },
    { id: 'inventory', label: 'Inventory', icon: Package, requiredPerm: 'inventory_view' },
    { id: 'pos', label: 'Point of Sale', icon: ShoppingCart, requiredPerm: 'pos_access' },
    { id: 'sales', label: 'Sales History', icon: History, requiredPerm: 'sales_view' },
    { id: 'wastage', label: 'Wastage Logs', icon: Trash2, requiredPerm: 'inventory_manage' },
    { id: 'users', label: 'Team', icon: Users, requiredPerm: 'users_manage' },
    { id: 'master-catalog', label: 'Master Catalog', icon: BookOpen, requiredPerm: 'inventory_manage' }, 
    // CTO: Settings restricted to Owner only as per request
    { id: 'profile', label: 'Settings', icon: Settings, requiredPerm: 'owner_only' }, 
  ];

  const handleLogout = async () => {
    await logout();
    window.location.href = '/'; // Force redirect to landing
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-50
        w-64 bg-slate-900 text-white transform transition-transform duration-200 ease-in-out
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        <div className="h-full flex flex-col">
          {/* Logo Area */}
          <div className="p-6 border-b border-slate-800 flex items-center justify-between">
            <Logo className="h-8 w-auto text-orange-500" />
            <button 
              onClick={() => setIsSidebarOpen(false)}
              className="lg:hidden text-slate-400 hover:text-white"
            >
              <X size={24} />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
            {navItems.filter(item => {
                if (user?.role === 'developer') return true;
                if (item.requiredPerm === 'owner_only') return user?.role === 'owner';
                if (!item.requiredPerm) return true;
                return user?.permissions?.includes(item.requiredPerm as any) || user?.role === 'owner';
            }).map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setCurrentPage(item.id);
                    setIsSidebarOpen(false);
                  }}
                  className={`
                    w-full flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-colors
                    ${isActive 
                      ? 'bg-orange-600 text-white shadow-lg shadow-orange-900/20' 
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'}
                  `}
                >
                  <Icon size={20} className="mr-3" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Footer Actions */}
          <div className="p-4 border-t border-slate-800 space-y-2">
            {user?.role === 'developer' && (
              <button
                onClick={() => setCurrentPage('admin')}
                className="w-full flex items-center px-4 py-2 text-sm text-green-400 hover:text-green-300 rounded-lg hover:bg-green-900/20 transition-colors font-mono"
              >
                <BarChart3 size={18} className="mr-3" />
                Mission Control
              </button>
            )}
            <button
              onClick={() => setCurrentPage('support')}
              className="w-full flex items-center px-4 py-2 text-sm text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <HelpCircle size={18} className="mr-3" />
              Help Center
            </button>
            <button
              onClick={handleLogout}
              className="w-full flex items-center px-4 py-2 text-sm text-red-400 hover:text-red-300 rounded-lg hover:bg-red-900/20 transition-colors"
            >
              <LogOut size={18} className="mr-3" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile Header */}
        <header className="lg:hidden bg-white border-b border-slate-200 p-4 flex items-center justify-between">
          <button 
            onClick={() => setIsSidebarOpen(true)}
            className="text-slate-600 hover:text-slate-900"
          >
            <Menu size={24} />
          </button>
          <span className="font-bold text-slate-900">Grill Labs</span>
          <div className="w-6" /> {/* Spacer for centering */}
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-8">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
