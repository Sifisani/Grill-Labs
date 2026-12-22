import { describe, it, expect, vi, beforeEach } from 'vitest';

const collectionCalls: string[] = [];
const whereCalls: any[][] = [];
vi.mock('firebase/app', () => ({ initializeApp: vi.fn() }));
vi.mock('firebase/auth', () => ({ getAuth: vi.fn(), onAuthStateChanged: vi.fn() }));
vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(), initializeFirestore: vi.fn(), persistentLocalCache: vi.fn(), persistentMultipleTabManager: vi.fn(),
  collection: vi.fn((_db: any, name: string) => { collectionCalls.push(name); return { name }; }),
  doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(),
  onSnapshot: vi.fn(() => () => {}),
  query: vi.fn((...a: any[]) => a), where: vi.fn((...a: any[]) => { whereCalls.push(a); return a; }),
  or: vi.fn((...a: any[]) => a), limit: vi.fn(), orderBy: vi.fn(), documentId: vi.fn(),
  writeBatch: vi.fn(), increment: vi.fn(),
}));

import { DatabaseCore } from './core';

function setup(role: string, uid: string, ownerId: string) {
  collectionCalls.length = 0; whereCalls.length = 0;
  const core = new DatabaseCore();
  (core as any).db = {};
  core.currentUid = uid;
  return (core as any).setupCloudTunnels(ownerId, role);
}

describe('cloud listeners by role', () => {
  beforeEach(() => { localStorage.clear(); });

  it('owner listens to the user list', async () => {
    await setup('owner', 'owner-1', 'owner-1');
    expect(collectionCalls).toContain('users');
  });
  it('cashier does NOT listen to the user list (the rules would refuse it)', async () => {
    await setup('cashier', 'cashier-1', 'owner-1');
    expect(collectionCalls).not.toContain('users');
    expect(collectionCalls).toContain('sales');
  });
  it("cashier's messages are queried by their OWN id, not the owner's", async () => {
    await setup('cashier', 'cashier-1', 'owner-1');
    const msgWhere = whereCalls.find(c => c[0] === 'userId');
    expect(msgWhere).toEqual(['userId', '==', 'cashier-1']);
  });

  it('loads the last 35 days of sales by date, not a fixed count', async () => {
    await setup('owner', 'owner-1', 'owner-1');
    const range = whereCalls.find(c => c[1] === '<=' && typeof c[2] === 'string' && c[2].startsWith('sale-'));
    expect(range).toBeTruthy();
    const inverse = Number(String(range![2]).split('-')[1]);
    const windowStart = 9999999999999 - inverse;
    const days = (Date.now() - windowStart) / 86400000;
    expect(days).toBeGreaterThan(34.9);
    expect(days).toBeLessThan(35.1);
  });
});
