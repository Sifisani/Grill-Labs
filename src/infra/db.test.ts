import { describe, it, expect, beforeEach, vi } from 'vitest';
import { db } from './db';
import { InventoryItem, Sale } from '@core/domain/types';

// Mock Firebase to force local mode
vi.mock('firebase/app', () => ({
  initializeApp: vi.fn(),
}));
vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  collection: vi.fn(),
  doc: vi.fn(),
  addDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  onSnapshot: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  runTransaction: vi.fn(),
}));
vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(),
  onAuthStateChanged: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
}));

describe('Database Service - Money Loop', () => {
  beforeEach(() => {
    // Clear local storage and reset db cache
    localStorage.clear();
    
    // Mock db.login to bypass Firebase Auth in tests
    vi.spyOn(db, 'login').mockResolvedValue({
      success: true,
      user: {
        id: 'test-user-id',
        email: 'sifisani@gmail.com',
        firstName: 'Test',
        role: 'owner',
        permissions: ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'],
        createdAt: new Date().toISOString()
      }
    });
  });

  it('should deduct inventory when a sale is made (Local Mode)', async () => {
    // 1. Setup User & Business
    const loginRes = await db.login('sifisani@gmail.com', 'password');
    expect(loginRes.success).toBe(true);
    const user = loginRes.user!;
    
    // 2. Add Inventory Item
    const initialStock = 10;
    const itemData = {
      butcheryId: 'ceo-branch-1',
      name: 'Test Steak',
      category: 'Beef',
      sellingPrice: 100,
      costPrice: 50,
      unit: 'kg',
      currentStock: initialStock,
      minStock: 2,
      supplier: 'Test Supplier'
    };
    
    const newItem = await db.addInventoryItem(itemData, user);
    expect(newItem).toBeDefined();
    expect(newItem.currentStock).toBe(initialStock);

    // 3. Create Sale
    const saleQty = 2;
    const saleData = {
      butcheryId: 'ceo-branch-1',
      cashierId: user.id,
      cashierName: user.firstName,
      cashierRole: user.role,
      totalAmount: 200,
      amountTendered: 200,
      changeGiven: 0,
      paymentMethod: 'cash',
      items: [
        {
          inventoryItemId: newItem.id,
          quantity: saleQty,
          priceAtSale: 100,
          costPrice: 50,
          name: newItem.name,
          category: newItem.category
        }
      ]
    };

    const sale = await db.createSale(saleData);
    expect(sale).toBeDefined();

    // 4. Verify Inventory Deduction
    const inventory = db.getInventory('ceo-branch-1');
    const updatedItem = inventory.find(i => i.id === newItem.id);
    
    expect(updatedItem).toBeDefined();
    expect(updatedItem!.currentStock).toBe(initialStock - saleQty);

    // 5. Verify Void Restores Inventory
    await db.voidSale(sale, 'Customer cancelled order', user);
    const restoredInventory = db.getInventory('ceo-branch-1');
    const restoredItem = restoredInventory.find(i => i.id === newItem.id);
    expect(restoredItem).toBeDefined();
    expect(restoredItem!.currentStock).toBe(initialStock);
  });

  it('should reject voiding the same sale twice and not restore stock twice (Local Mode)', async () => {
    const loginRes = await db.login('sifisani@gmail.com', 'password');
    const user = loginRes.user!;
    const item = await db.addInventoryItem({
      butcheryId: 'ceo-branch-1', name: 'Void Test Rump', category: 'Beef',
      sellingPrice: 100, costPrice: 50, unit: 'kg', currentStock: 10, minStock: 1, supplier: 'S'
    }, user);
    const sale = await db.createSale({
      butcheryId: 'ceo-branch-1', cashierId: user.id, cashierName: 'T', cashierRole: user.role,
      ownerId: user.ownerId || user.id, totalAmount: 100, amountTendered: 100, changeGiven: 0,
      paymentMethod: 'cash',
      items: [{ inventoryItemId: item.id, quantity: 1, priceAtSale: 100, costPrice: 50, name: item.name, category: 'Beef' }]
    } as any);
    await db.voidSale(sale, 'first', user);
    await expect(db.voidSale(sale, 'second', user)).rejects.toThrow(/already been voided/);
    const after = db.getInventory('ceo-branch-1').find(i => i.id === item.id);
    expect(after!.currentStock).toBe(10);
  });

  it('should reduce stock and record cost when wastage is logged (Local Mode)', async () => {
    const loginRes = await db.login('sifisani@gmail.com', 'password');
    const user = loginRes.user!;
    const item = await db.addInventoryItem({
      butcheryId: 'ceo-branch-1', name: 'Waste Test Chops', category: 'Pork',
      sellingPrice: 80, costPrice: 40, unit: 'kg', currentStock: 5, minStock: 1, supplier: 'S'
    }, user);
    await db.logWastage({ inventoryItemId: item.id, butcheryId: 'ceo-branch-1', quantity: 1.5, reason: 'Expired', notes: '' }, user);
    const after = db.getInventory('ceo-branch-1').find(i => i.id === item.id);
    expect(after!.currentStock).toBe(3.5);
    const logs = await db.getWastageLogs('ceo-branch-1');
    expect(logs.find((l: any) => l.inventoryItemId === item.id)?.costLoss).toBe(60);
    await expect(db.logWastage({ inventoryItemId: item.id, butcheryId: 'ceo-branch-1', quantity: 0, reason: 'x' }, user)).rejects.toThrow();
  });

  it('should not count voided sales in the monthly revenue figures (Dashboard)', async () => {
    const user = (await db.login('sifisani@gmail.com', 'password')).user!;
    const item = await db.addInventoryItem({
      butcheryId: 'ceo-branch-1', name: 'Dash Test Wors', category: 'Beef',
      sellingPrice: 50, costPrice: 20, unit: 'kg', currentStock: 20, minStock: 1, supplier: 'S'
    }, user);
    const mk = (amt: number) => db.createSale({
      butcheryId: 'ceo-branch-1', cashierId: user.id, cashierName: 'T', cashierRole: user.role,
      ownerId: user.ownerId || user.id, totalAmount: amt, amountTendered: amt, changeGiven: 0, paymentMethod: 'cash',
      items: [{ inventoryItemId: item.id, quantity: 1, priceAtSale: amt, costPrice: 20, name: item.name, category: 'Beef' }]
    } as any);
    const keep = await mk(50);
    const voided = await mk(70);
    await db.voidSale(voided, 'customer returned', user);
    const now = new Date();
    const month = await db.getSalesForMonth('ceo-branch-1', now.getFullYear(), now.getMonth());
    const ids = month.map(s => s.id);
    expect(ids).toContain(keep.id);
    expect(ids).not.toContain(voided.id);
  });

  it('should never overwrite stock with an old number when an item is edited', async () => {
    const user = (await db.login('sifisani@gmail.com', 'password')).user!;
    const item = await db.addInventoryItem({
      butcheryId: 'ceo-branch-1', name: 'Edit Race Ribs', category: 'Pork',
      sellingPrice: 90, costPrice: 40, unit: 'kg', currentStock: 10, minStock: 1, supplier: 'S'
    }, user);
    // someone opened the edit form when stock was 10; meanwhile 4 kg were sold
    await db.createSale({
      butcheryId: 'ceo-branch-1', cashierId: user.id, cashierName: 'T', cashierRole: user.role,
      ownerId: user.ownerId || user.id, totalAmount: 360, amountTendered: 360, changeGiven: 0, paymentMethod: 'cash',
      items: [{ inventoryItemId: item.id, quantity: 4, priceAtSale: 90, costPrice: 40, name: item.name, category: 'Pork' }]
    } as any);
    // they save a price change; the form still carries the old stock number
    await db.updateInventoryWithLog(item.id, { sellingPrice: 95, currentStock: 10 } as any, user, 'edit');
    const after = db.getInventory('ceo-branch-1').find(i => i.id === item.id)!;
    expect(after.sellingPrice).toBe(95);
    expect(after.currentStock).toBe(6); // the 4 kg sale is NOT erased
  });

  it('should apply a stock adjustment as a change on top of current stock and record it', async () => {
    const user = (await db.login('sifisani@gmail.com', 'password')).user!;
    const item = await db.addInventoryItem({
      butcheryId: 'ceo-branch-1', name: 'Adjust Test Lamb', category: 'Lamb',
      sellingPrice: 120, costPrice: 60, unit: 'kg', currentStock: 5, minStock: 1, supplier: 'S'
    }, user);
    await db.adjustStock(item.id, 7.5, user, 'receive_stock');
    await db.updateInventoryWithLog(item.id, { name: 'Adjust Test Lamb Leg', stockDelta: -2 }, user, 'edit');
    const after = db.getInventory('ceo-branch-1').find(i => i.id === item.id)!;
    expect(after.currentStock).toBe(10.5);
    expect(after.name).toBe('Adjust Test Lamb Leg');
    const logs = await db.getInventoryLogs('ceo-branch-1');
    const mine = logs.filter((l: any) => l.inventoryItemId === item.id).map((l: any) => l.changeAmount).sort((a: number, b: number) => a - b);
    expect(mine).toEqual([-2, 7.5]);
  });

  it('should record who did an action and their role in the activity log', async () => {
    const user = (await db.login('sifisani@gmail.com', 'password')).user!;
    await db.logActivity('ceo-branch-1', 'INVENTORY_UPDATE', 'Audit identity check', user);
    const entry: any = (await db.getActivities('ceo-branch-1', 50)).find((a: any) => a.message === 'Audit identity check');
    expect(entry).toBeTruthy();
    expect((entry.userName || '').length).toBeGreaterThan(0);
    expect(entry.userRole).toBe(user.role);
  });

  it('should show every sale and void, with who voided it, in the audit feed', async () => {
    const user = (await db.login('sifisani@gmail.com', 'password')).user!;
    const item = await db.addInventoryItem({
      butcheryId: 'ceo-branch-1', name: 'Feed Test Boerewors', category: 'Beef',
      sellingPrice: 40, costPrice: 15, unit: 'kg', currentStock: 10, minStock: 1, supplier: 'S'
    }, user);
    const sale = await db.createSale({
      butcheryId: 'ceo-branch-1', cashierId: user.id, cashierName: 'Feed Cashier', cashierRole: 'cashier',
      ownerId: user.ownerId || user.id, totalAmount: 123.45, amountTendered: 123.45, changeGiven: 0, paymentMethod: 'card',
      items: [{ inventoryItemId: item.id, quantity: 1, priceAtSale: 123.45, costPrice: 15, name: item.name, category: 'Beef' }]
    } as any);
    await db.voidSale(sale, 'customer changed mind', user);
    const feed: any[] = await db.getAuditFeed('ceo-branch-1', 200);
    const saleEntry = feed.find(e => e.id === `sale-${sale.id}`);
    const voidEntry = feed.find(e => e.id === `void-${sale.id}`);
    expect(saleEntry.message).toBe('Sale R123.45 - 1 item (card)');
    expect(saleEntry.userName).toBe('Feed Cashier');
    expect(voidEntry.message).toBe('Voided sale R123.45 - customer changed mind');
    expect((voidEntry.userName || '').length).toBeGreaterThan(0);
  });

  it('should record a sign-in and stamp the last-seen time used to show who is online', async () => {
    const user = (await db.login('sifisani@gmail.com', 'password')).user!;
    // in the real app the signed-in person's profile is in the user list; this test harness needs it added
    (db as any).core.cache.users = [{ ...user }];
    await db.recordLogin(user);
    const feed: any[] = await db.getAuditFeed(user.butcheryId || 'ceo-branch-1', 200);
    expect(feed.some(e => e.type === 'LOGIN')).toBe(true);
    await db.touchPresence(user);
    const me: any = db.getUsers().find(u => u.id === user.id);
    expect(me?.lastLoginAt).toBeTruthy();
    expect(me?.lastSeenAt).toBeTruthy();
    expect(Date.now() - new Date(me.lastSeenAt).getTime()).toBeLessThan(60000);
  });

  it('should copy starter packs into the business catalog once, without duplicates or overwriting edits', async () => {
    const user = (await db.login('sifisani@gmail.com', 'password')).user!;
    const first = await db.installStarterPacks(['lamb'], user);
    expect(first.added).toBeGreaterThan(10);
    const lamb = db.getCatalog().filter(i => i.category === 'Lamb');
    expect(lamb.length).toBe(first.added);
    // the owner renames one starter item...
    const target = lamb.find(i => i.starterKey === 'lamb-lamb-shanks')!;
    await db.updateCatalogItem(target.id, { name: 'Shanks (our name)' });
    // ...adding the pack again adds nothing and keeps the rename
    const second = await db.installStarterPacks(['lamb'], user);
    expect(second.added).toBe(0);
    expect(db.getCatalog().filter(i => i.category === 'Lamb').length).toBe(lamb.length);
    expect(db.getCatalog().find(i => i.id === target.id)!.name).toBe('Shanks (our name)');
  });

  it('should hide starter items (never re-offered) and delete the business\'s own items', async () => {
    const user = (await db.login('sifisani@gmail.com', 'password')).user!;
    await db.installStarterPacks(['pork'], user);
    const starterItem = db.getCatalog().find(i => i.starterKey === 'pork-pork-mince')!;
    await db.removeCatalogItem(starterItem.id);
    expect(db.getCatalog().some(i => i.id === starterItem.id)).toBe(false);          // hidden from the list
    expect(db.getCatalog(true).find(i => i.id === starterItem.id)!.isActive).toBe(false); // but kept, so it is not re-added
    expect((await db.installStarterPacks(['pork'], user)).added).toBe(0);
    await db.restoreCatalogItem(starterItem.id);
    expect(db.getCatalog().some(i => i.id === starterItem.id)).toBe(true);

    const own = await db.addCatalogItem({ name: 'Our House Special', category: 'Pork', defaultUnit: 'kg' }, user);
    await db.removeCatalogItem(own.id);
    expect(db.getCatalog(true).some(i => i.id === own.id)).toBe(false);               // really gone
  });

  it('should refuse a duplicate or empty catalog item', async () => {
    const user = (await db.login('sifisani@gmail.com', 'password')).user!;
    await db.addCatalogItem({ name: 'Zebra Biltong', category: 'Sausage', defaultUnit: 'kg' }, user);
    await expect(db.addCatalogItem({ name: ' zebra biltong ', category: 'Sausage', defaultUnit: 'kg' }, user)).rejects.toThrow(/already in your catalog/);
    await expect(db.addCatalogItem({ name: '  ', category: 'Sausage', defaultUnit: 'kg' }, user)).rejects.toThrow(/enter a name/);
  });

  it('should mark a message read using the flag the Messages page checks', async () => {
    const sent = await db.sendDirectMessage('some-user', 'Hello support', 'user', 'a@b.co');
    const id = (sent as any)?.id || ((db as any).core.cache.messages || []).slice(-1)[0]?.id;
    expect(id).toBeTruthy();
    await db.markMessageRead(id);
    const stored = ((db as any).core.cache.messages || []).find((m: any) => m.id === id);
    expect(stored.isRead).toBe(true);
  });

  it('should report real system figures for the Admin Monitor, leaving out voided sales', async () => {
    const user = (await db.login('sifisani@gmail.com', 'password')).user!;
    const item = await db.addInventoryItem({
      butcheryId: 'ceo-branch-1', name: 'Stats Test Chops', category: 'Pork',
      sellingPrice: 10, costPrice: 5, unit: 'kg', currentStock: 50, minStock: 1, supplier: 'S'
    }, user);
    const mk = (amt: number) => db.createSale({
      butcheryId: 'ceo-branch-1', cashierId: user.id, cashierName: 'T', cashierRole: user.role,
      ownerId: user.ownerId || user.id, totalAmount: amt, amountTendered: amt, changeGiven: 0, paymentMethod: 'cash',
      items: [{ inventoryItemId: item.id, quantity: 1, priceAtSale: amt, costPrice: 5, name: item.name, category: 'Pork' }]
    } as any);
    const before = await db.getSystemStats();
    await mk(40);
    const toVoid = await mk(75);
    await db.voidSale(toVoid, 'test', user);
    const after = await db.getSystemStats();
    expect(after.totalTransactions).toBe(before.totalTransactions + 1);
    expect(after.totalRevenue).toBe(before.totalRevenue + 40);
    for (const k of ['totalUsers', 'activeBusinesses', 'totalTransactions', 'totalRevenue', 'lowStockAlerts', 'totalMessages']) {
      expect(typeof after[k]).toBe('number');
    }
  });

  it('should provision business entity and primary branch upon owner registration', async () => {
    const regData = {
      name: 'Gugu Dlamini',
      firstName: 'Gugu',
      lastName: 'Dlamini',
      email: 'gugu@dlamini.com',
      password: 'password123',
      userPhone: '+26876123456',
      businessName: 'Dlamini Prime Meats',
      businessAddress: 'Mbabane Commercial Center',
      businessPostal: 'H100',
      businessPhone: '+26824041234',
      primaryBranchName: 'Mbabane Central Branch'
    };

    const regRes = await db.registerOwner(regData);
    expect(regRes.success).toBe(true);
    expect(regRes.user).toBeDefined();
    expect(regRes.user!.firstName).toBe('Gugu');
    expect(regRes.user!.lastName).toBe('Dlamini');
    expect(regRes.user!.businessId).toBeTruthy();
    expect(regRes.user!.butcheryId).toBeTruthy();

    // Verify Business is in cache
    const businesses = db.getBusinesses(regRes.user!.id);
    expect(businesses.length).toBeGreaterThan(0);
    expect(businesses[0].name).toBe('Dlamini Prime Meats');
    expect(businesses[0].address).toBe('Mbabane Commercial Center');

    // Verify Main Branch is created in cache
    const branches = db.getAllButcheriesForUser(regRes.user!);
    expect(branches.length).toBeGreaterThan(0);
    expect(branches[0].name).toBe('Mbabane Central Branch');
    expect(branches[0].businessId).toBe(businesses[0].id);
  });
});
