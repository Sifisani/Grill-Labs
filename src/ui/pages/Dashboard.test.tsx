import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';

let currentUser: any;
vi.mock('@infra/store/authStore', () => ({ useAuthStore: () => ({ user: currentUser }) }));
vi.mock('@infra/db', () => ({
  db: {
    subscribe: vi.fn(() => () => {}),
    getAllButcheriesForUser: vi.fn(() => [{ id: 'b1', name: 'Main Branch', location: 'Mbabane' }]),
    getBusinesses: vi.fn(() => [{ id: 'biz', costingMethod: undefined }]),
    getSalesForMonth: vi.fn(async () => [{ id: 's1', totalAmount: 250, timestamp: new Date().toISOString(), butcheryId: 'b1' }]),
    getInventory: vi.fn(() => [{ id: 'i1', currentStock: 1, minStock: 5 }, { id: 'i2', currentStock: 9, minStock: 5 }]),
    getAuditFeed: vi.fn(async () => []),
  },
}));
vi.mock('recharts', () => {
  const Stub = ({ children }: any) => <div>{children}</div>;
  return { AreaChart: Stub, Area: Stub, XAxis: Stub, YAxis: Stub, CartesianGrid: Stub, Tooltip: Stub, ResponsiveContainer: Stub, BarChart: Stub, Bar: Stub };
});
vi.mock('../components/MarketPulse', () => ({ MarketPulse: () => <div>market pulse</div> }));

import { Dashboard } from './Dashboard';

const show = () => render(<Dashboard selectedButcheryId="b1" onNavigateToLowStock={() => {}} onSelectButchery={() => {}} />);

describe('Dashboard permissions', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('a cashier WITHOUT View Analytics sees no revenue, profit or owner controls - only stock alerts and the branch list', async () => {
    currentUser = { id: 'c1', role: 'cashier', permissions: ['pos_access', 'inventory_view'] };
    show();
    await waitFor(() => expect(screen.getByText('Stock Alerts')).toBeTruthy());
    expect(screen.queryByText('Projected Monthly Revenue')).toBeNull();
    expect(screen.queryByText("Today's Performance")).toBeNull();
    expect(screen.queryByText('Business Pulse')).toBeNull();
    expect(screen.queryByText('market pulse')).toBeNull();
    expect(screen.queryByText(/Expand Enterprise/)).toBeNull();
    expect(screen.queryByText(/Real-time Activity Audit/)).toBeNull();
    expect(screen.queryByText(/Financial Logic/)).toBeNull();
    expect(screen.getByText('Main Branch')).toBeTruthy(); // can still pick a branch
    expect(screen.getByText('1')).toBeTruthy(); // one item low on stock
  });

  it('a manager WITH View Analytics sees the money figures but still no owner controls', async () => {
    currentUser = { id: 'm1', role: 'manager', permissions: ['analytics_view'] };
    show();
    await waitFor(() => expect(screen.getByText('Projected Monthly Revenue')).toBeTruthy());
    expect(screen.getByText("Today's Performance")).toBeTruthy();
    expect(screen.queryByText('Stock Alerts')).toBeNull();
    expect(screen.queryByText(/Expand Enterprise/)).toBeNull();
    expect(screen.queryByText(/Real-time Activity Audit/)).toBeNull();
  });

  it('an owner sees everything, with honest labels', async () => {
    currentUser = { id: 'o1', role: 'owner', permissions: [] };
    show();
    await waitFor(() => expect(screen.getByText('Projected Monthly Revenue')).toBeTruthy());
    expect(screen.getByText(/Expand Enterprise/)).toBeTruthy();
    expect(screen.getByText(/Real-time Activity Audit/)).toBeTruthy();
    expect(screen.getByText(/Financial Logic/)).toBeTruthy();
    expect(screen.queryByText(/AI Forecasting Active/)).toBeNull();
    expect(screen.queryByText(/Target Pace/)).toBeNull();
    expect(screen.getByText("Based on this month's daily average")).toBeTruthy();
    expect(screen.getByText('1 sale today')).toBeTruthy();
  });
});
