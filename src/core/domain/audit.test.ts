import { describe, it, expect } from 'vitest';
import { categoryOf, buildAuditFeed, isOnline, AUDIT_CATEGORIES } from './audit';
import { canViewFinancials, isOwnerOrDeveloper } from './access';

describe('categoryOf', () => {
  it('puts every kind of event the app writes into the right category', () => {
    expect(categoryOf('INVENTORY_ADD')).toBe('inventory');
    expect(categoryOf('INVENTORY_UPDATE')).toBe('inventory');
    expect(categoryOf('INVENTORY_DELETE')).toBe('inventory');
    expect(categoryOf('WASTAGE_LOGGED')).toBe('wastage');
    expect(categoryOf('SALE')).toBe('sales');
    expect(categoryOf('SALE_VOID')).toBe('sales');
    expect(categoryOf('LOGIN')).toBe('team');
    expect(categoryOf('USER_CREATE')).toBe('team');
    expect(categoryOf('USER_PASSWORD')).toBe('team');
    expect(categoryOf('something-else')).toBe('other');
    expect(categoryOf(undefined)).toBe('other');
  });
  it('is case-insensitive, so older entries still match', () => {
    expect(categoryOf('sale')).toBe('sales');
    expect(categoryOf('admin')).toBe('team');
  });
  it('offers a filter for every category the feed can produce', () => {
    expect(AUDIT_CATEGORIES.map(c => c.id).sort()).toEqual(['inventory', 'sales', 'team', 'wastage']);
  });
});

const activities = [
  { id: 'a1', butcheryId: 'b1', type: 'INVENTORY_UPDATE', message: 'Updated item: Rump', userName: 'Thandi', userRole: 'manager', timestamp: '2026-12-22T09:00:00.000Z' },
  { id: 'a2', butcheryId: 'b2', type: 'INVENTORY_ADD', message: 'Other branch', timestamp: '2026-12-22T09:30:00.000Z' },
  { id: 'a3', butcheryId: 'all', type: 'LOGIN', message: 'Sipho signed in', userName: 'Sipho', timestamp: '2026-12-22T08:00:00.000Z' },
];
const sales = [
  { id: 's1', butcheryId: 'b1', totalAmount: 150, items: [{}, {}], paymentMethod: 'cash', cashierName: 'Sipho', cashierRole: 'cashier', status: 'completed', timestamp: '2026-12-22T10:00:00.000Z' },
  { id: 's2', butcheryId: 'b1', totalAmount: 80, items: [{}], paymentMethod: 'card', cashierName: 'Sipho', status: 'voided',
    voidDetails: { reason: 'wrong item', voidedByName: 'Owner Oz', timestamp: '2026-12-22T11:00:00.000Z' }, timestamp: '2026-12-22T10:30:00.000Z' },
  { id: 's3', butcheryId: 'b2', totalAmount: 999, items: [{}], status: 'completed', timestamp: '2026-12-22T10:45:00.000Z' },
];

describe('buildAuditFeed', () => {
  const feed = buildAuditFeed(activities, sales, 'b1');

  it('includes sales and voids for the branch, and leaves out other branches', () => {
    const ids = feed.map(e => e.id);
    expect(ids).toContain('sale-s1');
    expect(ids).toContain('sale-s2');
    expect(ids).toContain('void-s2');
    expect(ids).not.toContain('sale-s3');
    expect(ids).not.toContain('a2');
  });
  it('shows business-wide events (logins, team changes) in every branch', () => {
    expect(feed.map(e => e.id)).toContain('a3');
  });
  it('describes a sale with its total, item count and payment method, under the cashier', () => {
    const e = feed.find(x => x.id === 'sale-s1')!;
    expect(e.message).toBe('Sale R150.00 - 2 items (cash)');
    expect(e.userName).toBe('Sipho');
    expect(e.userRole).toBe('cashier');
  });
  it('records WHO voided a sale, WHEN, and why', () => {
    const e = feed.find(x => x.id === 'void-s2')!;
    expect(e.message).toBe('Voided sale R80.00 - wrong item');
    expect(e.userName).toBe('Owner Oz');
    expect(e.timestamp).toBe('2026-12-22T11:00:00.000Z');
  });
  it('is newest first and respects the limit', () => {
    const times = feed.map(e => new Date(e.timestamp).getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(buildAuditFeed(activities, sales, 'b1', 2)).toHaveLength(2);
  });
  it('copes with empty or missing data', () => {
    expect(buildAuditFeed([], [], 'b1')).toEqual([]);
    expect(buildAuditFeed(undefined as any, undefined as any, 'b1')).toEqual([]);
  });
});

describe('isOnline', () => {
  const now = new Date('2026-12-22T12:00:00.000Z').getTime();
  it('is online within 3 minutes of the last check-in, offline after', () => {
    expect(isOnline('2026-12-22T11:59:30.000Z', now)).toBe(true);
    expect(isOnline('2026-12-22T11:57:30.000Z', now)).toBe(true);
    expect(isOnline('2026-12-22T11:56:00.000Z', now)).toBe(false);
  });
  it('is offline when never seen or the value is bad', () => {
    expect(isOnline(undefined, now)).toBe(false);
    expect(isOnline('not a date', now)).toBe(false);
  });
});

describe('who may see financial figures', () => {
  it('owners and the developer always can', () => {
    expect(canViewFinancials({ role: 'owner', permissions: [] })).toBe(true);
    expect(canViewFinancials({ role: 'developer' })).toBe(true);
  });
  it('staff need the View Analytics permission', () => {
    expect(canViewFinancials({ role: 'cashier', permissions: ['pos_access', 'inventory_view'] })).toBe(false);
    expect(canViewFinancials({ role: 'manager', permissions: ['analytics_view'] })).toBe(true);
    expect(canViewFinancials(null)).toBe(false);
  });
  it('only owners and the developer run the business', () => {
    expect(isOwnerOrDeveloper({ role: 'manager', permissions: ['analytics_view', 'users_manage'] })).toBe(false);
    expect(isOwnerOrDeveloper({ role: 'owner' })).toBe(true);
  });
});
