import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createUserHandler, manageUserHandler, validateNewUser } from '../../api/_userAdmin.js';

type Docs = Record<string, any>;

function fakeAdmin(docs: Docs, opts: { setFails?: boolean; createError?: string; deleteAuthError?: string } = {}) {
  const store: Docs = { ...docs };
  const auth = {
    verifyIdToken: vi.fn(async (t: string) => {
      if (t === 'bad') throw new Error('invalid token');
      return { uid: t };
    }),
    createUser: vi.fn(async (_: any) => {
      if (opts.createError) throw Object.assign(new Error('x'), { code: opts.createError });
      return { uid: 'new-uid' };
    }),
    setCustomUserClaims: vi.fn(async () => {}),
    deleteUser: vi.fn(async () => {
      if (opts.deleteAuthError) throw Object.assign(new Error('x'), { code: opts.deleteAuthError });
    }),
    updateUser: vi.fn(async () => {}),
    revokeRefreshTokens: vi.fn(async () => {}),
  };
  const firestore = {
    collection: () => ({
      doc: (id: string) => ({
        get: async () => ({ exists: id in store, data: () => store[id] }),
        set: vi.fn(async (d: any) => { if (opts.setFails) throw new Error('fail'); store[id] = d; }),
        delete: vi.fn(async () => { delete store[id]; }),
      }),
    }),
  };
  return { admin: { auth: () => auth, firestore: () => firestore }, auth, store };
}

const docs: Docs = {
  'owner-1': { id: 'owner-1', role: 'owner', ownerId: 'owner-1', businessId: 'biz-1' },
  'owner-2': { id: 'owner-2', role: 'owner', ownerId: 'owner-2', businessId: 'biz-2' },
  'cashier-1': { id: 'cashier-1', role: 'cashier', ownerId: 'owner-1' },
  'dev-1': { id: 'dev-1', role: 'developer', ownerId: 'dev-1' },
  'staff-a': { id: 'staff-a', role: 'cashier', ownerId: 'owner-1' },
  'staff-b': { id: 'staff-b', role: 'cashier', ownerId: 'owner-2' },
};

const good = { email: 'Till@Shop.co.za', password: 'longenough1', role: 'cashier', firstName: 'Thandi', lastName: 'Dlamini', permissions: ['pos_access'] };

describe('validateNewUser', () => {
  it('accepts a good request and tidies it', () => {
    const r = validateNewUser(good);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.email).toBe('till@shop.co.za');
  });
  it('rejects owner / developer roles', () => {
    expect(validateNewUser({ ...good, role: 'developer' }).ok).toBe(false);
    expect(validateNewUser({ ...good, role: 'owner' }).ok).toBe(false);
  });
  it('rejects short passwords, bad emails, unknown permissions and the admin email', () => {
    expect(validateNewUser({ ...good, password: 'short' }).ok).toBe(false);
    expect(validateNewUser({ ...good, email: 'nope' }).ok).toBe(false);
    expect(validateNewUser({ ...good, permissions: ['everything'] }).ok).toBe(false);
    expect(validateNewUser({ ...good, email: 'sifisani@gmail.com' }).ok).toBe(false);
  });
});

describe('createUserHandler', () => {
  let ctx: ReturnType<typeof fakeAdmin>;
  beforeEach(() => { ctx = fakeAdmin(docs); });

  it('refuses a request with no token', async () => {
    const r = await createUserHandler(ctx.admin, good, undefined);
    expect(r.status).toBe(401);
    expect(ctx.auth.createUser).not.toHaveBeenCalled();
  });
  it('refuses an invalid token', async () => {
    expect((await createUserHandler(ctx.admin, good, 'Bearer bad')).status).toBe(401);
  });
  it('refuses a cashier (not an owner)', async () => {
    const r = await createUserHandler(ctx.admin, good, 'Bearer cashier-1');
    expect(r.status).toBe(403);
    expect(ctx.auth.createUser).not.toHaveBeenCalled();
  });
  it('lets an owner create staff in THEIR OWN business, ignoring any ownerId in the request', async () => {
    const r = await createUserHandler(ctx.admin, { ...good, ownerId: 'owner-2' }, 'Bearer owner-1');
    expect(r.status).toBe(200);
    expect(ctx.auth.setCustomUserClaims).toHaveBeenCalledWith('new-uid', expect.objectContaining({ role: 'cashier', ownerId: 'owner-1' }));
    expect(ctx.store['new-uid']).toMatchObject({ id: 'new-uid', ownerId: 'owner-1', role: 'cashier', businessId: 'biz-1' });
    expect(JSON.stringify(ctx.store['new-uid'])).not.toContain('longenough1'); // password never stored
  });
  it('cannot be used to create a developer, even by an owner', async () => {
    const r = await createUserHandler(ctx.admin, { ...good, role: 'developer' }, 'Bearer owner-1');
    expect(r.status).toBe(400);
    expect(ctx.auth.createUser).not.toHaveBeenCalled();
  });
  it('reports a duplicate email clearly', async () => {
    const c = fakeAdmin(docs, { createError: 'auth/email-already-exists' });
    expect((await createUserHandler(c.admin, good, 'Bearer owner-1')).status).toBe(409);
  });
  it('removes the login account again if the profile cannot be saved', async () => {
    const c = fakeAdmin(docs, { setFails: true });
    const r = await createUserHandler(c.admin, good, 'Bearer owner-1');
    expect(r.status).toBe(500);
    expect(c.auth.deleteUser).toHaveBeenCalledWith('new-uid');
  });
  it('lets the developer create staff in their OWN business without naming an owner', async () => {
    const c = fakeAdmin({ ...docs, 'dev-own': { id: 'dev-own', role: 'developer', ownerId: 'dev-own', businessId: 'biz-d' } });
    const r = await createUserHandler(c.admin, good, 'Bearer dev-own');
    expect(r.status).toBe(200);
    expect(c.store['new-uid']).toMatchObject({ ownerId: 'dev-own', role: 'cashier', businessId: 'biz-d' });
  });
  it("lets the developer act on another business only if they name a real owner", async () => {
    expect((await createUserHandler(ctx.admin, good, 'Bearer dev-1')).status).toBe(200); // dev-1 owns itself
    const other = fakeAdmin({ ...docs, 'dev-x': { id: 'dev-x', role: 'developer', ownerId: 'someone-else' } });
    expect((await createUserHandler(other.admin, good, 'Bearer dev-x')).status).toBe(400);
    expect((await createUserHandler(other.admin, { ...good, ownerId: 'cashier-1' }, 'Bearer dev-x')).status).toBe(400);
    expect((await createUserHandler(other.admin, { ...good, ownerId: 'owner-2' }, 'Bearer dev-x')).status).toBe(200);
  });
});

describe('manageUserHandler', () => {
  let ctx: ReturnType<typeof fakeAdmin>;
  beforeEach(() => { ctx = fakeAdmin(docs); });

  it('lets an owner delete their own staff (login account and profile)', async () => {
    const r = await manageUserHandler(ctx.admin, { action: 'delete', uid: 'staff-a' }, 'Bearer owner-1');
    expect(r.status).toBe(200);
    expect(ctx.auth.deleteUser).toHaveBeenCalledWith('staff-a');
    expect(ctx.store['staff-a']).toBeUndefined();
  });
  it("refuses to touch another business's staff", async () => {
    const r = await manageUserHandler(ctx.admin, { action: 'delete', uid: 'staff-b' }, 'Bearer owner-1');
    expect(r.status).toBe(404);
    expect(ctx.auth.deleteUser).not.toHaveBeenCalled();
  });
  it('refuses to delete an owner, a developer, or yourself', async () => {
    expect((await manageUserHandler(ctx.admin, { action: 'delete', uid: 'owner-1' }, 'Bearer owner-1')).status).toBe(400);
    expect((await manageUserHandler(ctx.admin, { action: 'delete', uid: 'dev-1' }, 'Bearer owner-1')).status).toBe(404);
  });
  it('refuses a cashier caller', async () => {
    expect((await manageUserHandler(ctx.admin, { action: 'delete', uid: 'staff-a' }, 'Bearer cashier-1')).status).toBe(403);
  });
  it('still removes a profile that never had a login account', async () => {
    const c = fakeAdmin(docs, { deleteAuthError: 'auth/user-not-found' });
    const r = await manageUserHandler(c.admin, { action: 'delete', uid: 'staff-a' }, 'Bearer owner-1');
    expect(r.status).toBe(200);
    expect(c.store['staff-a']).toBeUndefined();
  });
  it('changes a password only when long enough, and signs the user out everywhere', async () => {
    expect((await manageUserHandler(ctx.admin, { action: 'setPassword', uid: 'staff-a', password: 'short' }, 'Bearer owner-1')).status).toBe(400);
    const r = await manageUserHandler(ctx.admin, { action: 'setPassword', uid: 'staff-a', password: 'newpassword1' }, 'Bearer owner-1');
    expect(r.status).toBe(200);
    expect(ctx.auth.updateUser).toHaveBeenCalledWith('staff-a', { password: 'newpassword1' });
    expect(ctx.auth.revokeRefreshTokens).toHaveBeenCalledWith('staff-a');
  });
});
