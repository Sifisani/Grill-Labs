import { describe, it, expect, beforeEach, vi } from 'vitest';
import { db } from './db';
import { InventoryItem, Sale } from '../types';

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
    // We need to reset the private cache of the db instance. 
    // Since it's a singleton and cache is private, we can't access it directly easily.
    // However, db.init() calls loadFromStorage(). If we clear localStorage, it should reset.
    // But db.cache is already populated in memory.
    // We might need to reload the module or add a reset method for testing.
    // For now, let's just rely on the fact that we are adding unique items.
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
      type: 'Beef',
      pricePerUnit: 100,
      costPrice: 50,
      unitOfMeasure: 'kg',
      currentStockLevel: initialStock,
      minStockLevel: 2,
      supplier: 'Test Supplier'
    };
    
    const newItem = await db.addInventoryItem(itemData, user);
    expect(newItem).toBeDefined();
    expect(newItem.currentStockLevel).toBe(initialStock);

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
          type: newItem.type
        }
      ]
    };

    const sale = await db.createSale(saleData);
    expect(sale).toBeDefined();

    // 4. Verify Inventory Deduction
    const inventory = db.getInventory('ceo-branch-1');
    const updatedItem = inventory.find(i => i.id === newItem.id);
    
    expect(updatedItem).toBeDefined();
    expect(updatedItem!.currentStockLevel).toBe(initialStock - saleQty);
  });
});
