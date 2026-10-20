import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { db } from '@infra/db';
import React from 'react';

// Mock Firebase
vi.mock('firebase/app', () => ({ initializeApp: vi.fn() }));
vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  collection: vi.fn(),
  doc: vi.fn(),
  onSnapshot: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
}));
vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(),
  onAuthStateChanged: vi.fn(),
}));

// Mock Child Pages
vi.mock('@ui/pages/Login', () => ({
  Login: () => <div data-testid="login-page">Login Page</div>
}));
vi.mock('@ui/pages/Dashboard', () => ({
  Dashboard: () => <div data-testid="dashboard-page">Dashboard Page</div>
}));
vi.mock('@ui/pages/Inventory', () => ({ Inventory: () => <div>Inventory</div> }));
vi.mock('@ui/pages/POS', () => ({ POS: () => <div>POS</div> }));
vi.mock('@ui/pages/SalesHistory', () => ({ SalesHistory: () => <div>SalesHistory</div> }));
vi.mock('@ui/pages/UserManagement', () => ({ UserManagement: () => <div>UserManagement</div> }));
vi.mock('@ui/pages/Profile', () => ({ Profile: () => <div>Profile</div> }));
vi.mock('@ui/pages/LandingPage', () => ({ LandingPage: () => <div>LandingPage</div> }));
vi.mock('@ui/pages/PrivacyPolicy', () => ({ PrivacyPolicy: () => <div>PrivacyPolicy</div> }));
vi.mock('@ui/pages/TermsOfService', () => ({ TermsOfService: () => <div>TermsOfService</div> }));
vi.mock('@ui/pages/SupportPage', () => ({ SupportPage: () => <div>SupportPage</div> }));
vi.mock('@ui/pages/MasterCatalog', () => ({ MasterCatalog: () => <div>MasterCatalog</div> }));
vi.mock('@ui/pages/WastageLogPage', () => ({ WastageLogPage: () => <div>WastageLogPage</div> }));
vi.mock('@ui/pages/HelpCenter', () => ({ HelpCenter: () => <div>HelpCenter</div> }));
vi.mock('@ui/pages/AdminMonitor', () => ({ AdminMonitor: () => <div>AdminMonitor</div> }));
vi.mock('@ui/pages/ActivityAudit', () => ({ ActivityAudit: () => <div>ActivityAudit</div> }));
vi.mock('@ui/pages/Messages', () => ({ Messages: () => <div>Messages</div> }));

describe('App Routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Mock localStorage
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: vi.fn(() => null),
        setItem: vi.fn(),
        removeItem: vi.fn(),
        clear: vi.fn(),
      },
      writable: true
    });
  });

  it('renders loading state initially', () => {
    render(<App />);
    expect(screen.getByText(/Authenticating/i)).toBeInTheDocument();
  });

  it('renders landing page when no user is authenticated', async () => {
    vi.spyOn(db, 'init').mockResolvedValue(undefined);
    vi.spyOn(db, 'subscribe').mockImplementation((cb) => {
      setTimeout(() => cb(), 10); // Simulate async update
      return () => {};
    });
    vi.spyOn(db, 'getCurrentUser').mockReturnValue(null);
    
    render(<App />);

    await waitFor(() => {
        expect(screen.getByText('LandingPage')).toBeInTheDocument();
    });
  });

  it('renders dashboard when user is authenticated', async () => {
    const mockUser = {
      id: 'test-user',
      email: 'test@example.com',
      role: 'owner',
      firstName: 'Test',
      lastName: 'User',
      permissions: [],
      createdAt: new Date().toISOString()
    };

    vi.spyOn(db, 'init').mockResolvedValue(undefined);
    vi.spyOn(db, 'subscribe').mockImplementation((cb) => {
      setTimeout(() => cb(), 10);
      return () => {};
    });
    vi.spyOn(db, 'getCurrentUser').mockReturnValue(mockUser as any);

    render(<App />);

    await waitFor(() => {
        expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
    });
  });
});
