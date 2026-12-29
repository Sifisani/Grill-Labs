import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';

const DAY = 24 * 60 * 60 * 1000;
const sale = (id: string, daysAgo: number, qty: number) => ({
  id, butcheryId: 'b1', status: 'completed', totalAmount: 100 * qty, paymentMethod: 'cash', cashierName: 'T',
  timestamp: new Date(Date.now() - daysAgo * DAY).toISOString(),
  items: [{ inventoryItemId: 'i1', name: 'Rump', category: 'Beef', quantity: qty, priceAtSale: 100, costPrice: 50 }],
});
// this week: 2 units sold (R200); the week before: 1 unit (R100). Same 50% margin both times.
const allSales = [sale('now', 1, 2), sale('before', 10, 1)];

vi.mock('@infra/store/authStore', () => ({ useAuthStore: () => ({ user: { id: 'o1', role: 'owner', permissions: [] } }) }));
vi.mock('@infra/db', () => ({
  db: {
    subscribe: vi.fn(() => () => {}),
    getSalesHistory: vi.fn(async (_bid: string, startISO: string) => allSales.filter(s => new Date(s.timestamp) >= new Date(startISO))),
    voidSale: vi.fn(),
  },
}));
vi.mock('recharts', () => {
  const Stub = ({ children }: any) => <div>{children}</div>;
  return { BarChart: Stub, Bar: Stub, XAxis: Stub, YAxis: Stub, CartesianGrid: Stub, Tooltip: Stub, ResponsiveContainer: Stub, Cell: Stub, PieChart: Stub, Pie: Stub };
});

import { SalesHistory } from './SalesHistory';

describe('Sales History KPI cards', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('says what each period really is', async () => {
    render(<SalesHistory selectedButcheryId="b1" />);
    await waitFor(() => expect(screen.getByText('Total Revenue')).toBeTruthy());
    expect(screen.getByText('Today')).toBeTruthy();
    expect(screen.getByText('Last 7 days')).toBeTruthy();
    expect(screen.getByText('Last 30 days')).toBeTruthy();
  });

  it('shows REAL changes against the previous period, not fixed numbers', async () => {
    render(<SalesHistory selectedButcheryId="b1" />);
    await waitFor(() => expect(screen.getByText('R200')).toBeTruthy()); // this week's revenue
    // revenue, profit and average basket all doubled: +100%
    await waitFor(() => expect(screen.getAllByText('+100% vs previous period').length).toBe(3));
    // same margin both weeks
    expect(screen.getByText('0 pts vs previous period')).toBeTruthy();
    // the old invented badges are gone
    expect(screen.queryByText('+12%')).toBeNull();
    expect(screen.queryByText('+8%')).toBeNull();
    expect(screen.queryByText('-2%')).toBeNull();
    expect(screen.queryByText('Stable')).toBeNull();
  });

  it('shows no comparison, rather than a made-up one, when the previous period is not available', async () => {
    render(<SalesHistory selectedButcheryId="b1" />);
    await waitFor(() => expect(screen.getByText('R200')).toBeTruthy());
    fireEvent.click(screen.getByText('Last 30 days'));
    await waitFor(() => expect(screen.queryByText(/vs previous period/)).toBeNull());
    expect(screen.getByText('Total Revenue')).toBeTruthy();
  });
});
