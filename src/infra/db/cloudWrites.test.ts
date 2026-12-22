import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const fs = { setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn() };
vi.mock('firebase/app', () => ({ initializeApp: vi.fn() }));
vi.mock('firebase/auth', () => ({ getAuth: vi.fn(), onAuthStateChanged: vi.fn() }));
vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(), initializeFirestore: vi.fn(), persistentLocalCache: vi.fn(), persistentMultipleTabManager: vi.fn(),
  collection: vi.fn(), doc: vi.fn((_d: any, coll: string, id: string) => ({ coll, id })),
  setDoc: (...a: any[]) => fs.setDoc(...a), updateDoc: (...a: any[]) => fs.updateDoc(...a), deleteDoc: (...a: any[]) => fs.deleteDoc(...a),
  onSnapshot: vi.fn(), query: vi.fn(), where: vi.fn(), or: vi.fn(), limit: vi.fn(), orderBy: vi.fn(), documentId: vi.fn(),
  writeBatch: vi.fn(), increment: vi.fn(),
}));

import { DatabaseCore } from './core';

function cloudCore() {
  localStorage.clear();
  const core = new DatabaseCore();
  (core as any).db = {};
  core.isCloudActive = true;
  core.useCloud = false; // skip init
  core.cache.inventory = [{ id: 'i1', name: 'Rump', currentStock: 5 }];
  return core;
}
const codeErr = (code: string) => Object.assign(new Error(code), { code });
const queueLen = (c: DatabaseCore) => (c.cache.syncQueue || []).length;

describe('cloud writes: refusals are shown, network trouble is tolerated', () => {
  beforeEach(() => { Object.values(fs).forEach(f => f.mockReset()); });
  afterEach(() => { vi.useRealTimers(); });

  it('a saved write is not queued', async () => {
    fs.setDoc.mockResolvedValue(undefined);
    const c = cloudCore();
    await c.write('inventory', { name: 'x' });
    expect(queueLen(c)).toBe(0);
  });

  it('a refused write (permission denied) THROWS and is NOT queued', async () => {
    fs.updateDoc.mockRejectedValue(codeErr('permission-denied'));
    const c = cloudCore();
    await expect(c.update('inventory', 'i1', { name: 'y' })).rejects.toThrow("You don't have permission");
    expect(queueLen(c)).toBe(0);
  });

  it('a refused create and a refused delete also throw', async () => {
    fs.setDoc.mockRejectedValue(codeErr('permission-denied'));
    fs.deleteDoc.mockRejectedValue(codeErr('permission-denied'));
    const c = cloudCore();
    await expect(c.write('master_catalog', { name: 'z' })).rejects.toThrow();
    await expect(c.delete('inventory', 'i1')).rejects.toThrow();
    expect(queueLen(c)).toBe(0);
    expect(c.cache.inventory).toHaveLength(1); // the item is still there because the delete was refused
  });

  it('a temporary network failure is queued, not thrown', async () => {
    fs.updateDoc.mockRejectedValue(codeErr('unavailable'));
    const c = cloudCore();
    await expect(c.update('inventory', 'i1', { name: 'y' })).resolves.toBeUndefined();
    expect(queueLen(c)).toBe(1);
  });

  it('offline (never answers): stops waiting after the timeout instead of freezing, and does not double-queue', async () => {
    vi.useFakeTimers();
    fs.setDoc.mockReturnValue(new Promise(() => {}));
    const c = cloudCore();
    let done = false;
    const p = c.write('inventory', { name: 'x' }).then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(5000);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    await p;
    expect(done).toBe(true);
    expect(queueLen(c)).toBe(0);
  });
});
