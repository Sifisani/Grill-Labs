import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const batch = { set: vi.fn(), update: vi.fn(), commit: vi.fn() };
vi.mock('firebase/app', () => ({ initializeApp: vi.fn() }));
vi.mock('firebase/auth', () => ({ getAuth: vi.fn(), onAuthStateChanged: vi.fn() }));
vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  initializeFirestore: vi.fn(),
  persistentLocalCache: vi.fn(),
  persistentMultipleTabManager: vi.fn(),
  collection: vi.fn(),
  doc: vi.fn((_db: any, coll: string, id: string) => ({ coll, id })),
  setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(),
  onSnapshot: vi.fn(), query: vi.fn(), where: vi.fn(), or: vi.fn(),
  limit: vi.fn(), orderBy: vi.fn(), documentId: vi.fn(),
  writeBatch: vi.fn(() => batch),
  increment: vi.fn((n: number) => ({ __increment: n })),
}));

import { DatabaseCore } from './core';

function cloudCore() {
  const core = new DatabaseCore();
  (core as any).db = {};
  core.isCloudActive = true;
  core.useCloud = false; // skip init in ensureReady
  return core;
}

describe('DatabaseCore.commitOps (cloud mode)', () => {
  beforeEach(() => {
    batch.set.mockReset(); batch.update.mockReset(); batch.commit.mockReset();
  });
  afterEach(() => { vi.useRealTimers(); });

  it('sends the sale, stock decrement and log in ONE batch commit', async () => {
    batch.commit.mockResolvedValue(undefined);
    const core = cloudCore();
    await core.commitOps([
      { kind: 'set', coll: 'sales', id: 's1', data: { totalAmount: 10, note: undefined } },
      { kind: 'increment', coll: 'inventory', id: 'i1', field: 'currentStock', by: -2 },
      { kind: 'set', coll: 'inventory_logs', id: 'l1', data: { changeAmount: -2 } },
    ]);
    expect(batch.commit).toHaveBeenCalledTimes(1);
    expect(batch.set).toHaveBeenCalledTimes(2);
    expect(batch.set.mock.calls[0][1]).toEqual({ totalAmount: 10, id: 's1' }); // undefined stripped, id set
    expect(batch.update).toHaveBeenCalledWith({ coll: 'inventory', id: 'i1' }, { currentStock: { __increment: -2 } });
  });

  it('throws a readable error when the server rejects the commit (permission denied)', async () => {
    batch.commit.mockRejectedValue(Object.assign(new Error('x'), { code: 'permission-denied' }));
    const core = cloudCore();
    await expect(core.commitOps([{ kind: 'set', coll: 'sales', id: 's1', data: {} }])).rejects.toThrow("You don't have permission");
  });

  it('does not throw on a temporary network problem (the device keeps it pending)', async () => {
    batch.commit.mockRejectedValue(Object.assign(new Error('x'), { code: 'unavailable' }));
    const core = cloudCore();
    await expect(core.commitOps([{ kind: 'set', coll: 'sales', id: 's1', data: {} }])).resolves.toBeUndefined();
  });

  it('applies a field edit and a stock change as ONE update on the item', async () => {
    batch.commit.mockResolvedValue(undefined);
    const core = cloudCore();
    await core.commitOps([{ kind: 'update', coll: 'inventory', id: 'i1', data: { sellingPrice: 55 }, increments: [{ field: 'currentStock', by: -3 }] }]);
    expect(batch.update).toHaveBeenCalledTimes(1);
    expect(batch.update).toHaveBeenCalledWith({ coll: 'inventory', id: 'i1' }, { sellingPrice: 55, currentStock: { __increment: -3 } });
  });

  it('does not freeze when offline: stops waiting after the timeout and keeps the write pending', async () => {
    vi.useFakeTimers();
    batch.commit.mockReturnValue(new Promise(() => {})); // never resolves offline
    const core = cloudCore();
    let done = false;
    const p = core.commitOps([{ kind: 'set', coll: 'sales', id: 's1', data: {} }]).then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(5000);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    await p;
    expect(done).toBe(true);
  });

  it('refuses a transaction that is too large for one commit', async () => {
    const core = cloudCore();
    const ops = Array.from({ length: 491 }, (_, i) => ({ kind: 'set' as const, coll: 'x', id: String(i), data: {} }));
    await expect(core.commitOps(ops)).rejects.toThrow(/Too many/);
  });
});
