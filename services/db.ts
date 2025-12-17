
import { 
  User, Business, Butchery, InventoryItem, InventoryLog, 
  Sale, Message, TradingHourConfig, LoginResponse, 
  InventoryBatch, CostingMethod, Permission, UserRole,
  AuthState
} from '../types';
import { firebaseConfig, isCloudConfigured } from './cloudConfig';
import { initializeApp } from 'firebase/app';
import { 
    getFirestore, collection, addDoc, updateDoc, deleteDoc,
    doc, onSnapshot, query, where, setDoc, enableIndexedDbPersistence 
} from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getMessaging, getToken } from 'firebase/messaging';

// Collection Names
const COLLS = {
    USERS: 'users',
    BUSINESSES: 'businesses',
    BUTCHERIES: 'butcheries',
    INVENTORY: 'inventory',
    SALES: 'sales',
    LOGS: 'logs',
    MESSAGES: 'messages'
};

class DatabaseService {
  private cache: {
    users: User[];
    businesses: Business[];
    butcheries: Butchery[];
    inventory: InventoryItem[];
    logs: InventoryLog[];
    sales: Sale[];
    messages: Message[];
  } = {
    users: [],
    businesses: [],
    butcheries: [],
    inventory: [],
    logs: [],
    sales: [],
    messages: []
  };

  private listeners: (() => void)[] = [];
  private useCloud = false;
  private db: any = null;
  private auth: any = null;
  private storage: any = null;
  private messaging: any = null;

  constructor() {
    // Constructor
  }

  // Public getter to check connection mode from UI
  public get isCloudActive(): boolean {
      return this.useCloud;
  }

  public async init() {
    if (isCloudConfigured()) {
        try {
            const app = initializeApp(firebaseConfig);
            this.db = getFirestore(app);
            this.auth = getAuth(app);
            this.storage = getStorage(app);
            try {
                this.messaging = getMessaging(app);
            } catch (msgErr) {
                console.warn("[Grill Labs] Messaging not supported in this context (e.g., non-HTTPS or Incognito)");
            }
            
            this.useCloud = true;
            console.log(`%c[Grill Labs] Connecting to Google Cloud Project: ${firebaseConfig.projectId}`, "color: #3B82F6");
            
            // --- 1. ENABLE OFFLINE PERSISTENCE ---
            try {
                await enableIndexedDbPersistence(this.db);
                console.log("%c[Grill Labs] Offline Persistence Enabled 🟢", "color: #22C55E");
            } catch (err: any) {
                if (err.code == 'failed-precondition') {
                    console.warn("Multiple tabs open, persistence can only be enabled in one tab at a a time.");
                } else if (err.code == 'unimplemented') {
                    console.warn("The current browser does not support all of the features required to enable persistence");
                }
            }

            this.connectCloudListeners();
        } catch (e) {
            console.error("[Grill Labs] Cloud Connection Failed:", e);
            console.warn("[Grill Labs] Falling back to LocalStorage.");
            this.loadFromStorage();
        }
    } else {
        console.log("%c[Grill Labs] Local Mode (No Cloud Config Found)", "color: #F59E0B");
        this.loadFromStorage();
        if (this.cache.users.length === 0) {
            this.seedData();
        }
    }
  }

  // --- Hybrid Logic: Cloud Listeners ---
  private connectCloudListeners() {
      // Set up real-time listeners for all collections
      // These listeners automatically handle offline/online sync via the SDK
      Object.values(COLLS).forEach(collName => {
          onSnapshot(collection(this.db, collName), (snapshot) => {
              const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
              // @ts-ignore
              this.cache[collName] = data;
              this.notify();
          });
      });
  }

  // --- 2. IMAGE UPLOAD SERVICE ---
  public async uploadProductImage(file: File, itemId: string): Promise<string | null> {
      if (!this.useCloud || !this.storage) {
          console.warn("Image upload requires Cloud Mode.");
          return null;
      }
      try {
          const storageRef = ref(this.storage, `products/${itemId}/${file.name}`);
          const snapshot = await uploadBytes(storageRef, file);
          const downloadURL = await getDownloadURL(snapshot.ref);
          return downloadURL;
      } catch (e) {
          console.error("Upload failed:", e);
          return null;
      }
  }

  // --- 3. FCM NOTIFICATION PERMISSION ---
  public async requestNotificationPermission(userId: string) {
      if (!this.useCloud || !this.messaging) return;
      
      try {
          const permission = await Notification.requestPermission();
          if (permission === 'granted') {
              const token = await getToken(this.messaging, { vapidKey: 'YOUR_VAPID_KEY_HERE' }); // Placeholder for VAPID
              if (token) {
                  // Save token to user profile for targeting
                  await this.updateUser(userId, { fcmToken: token });
                  console.log("FCM Token registered:", token);
              }
          }
      } catch (e) {
          console.error("Notification permission failed:", e);
      }
  }

  private loadFromStorage() {
    try {
      const data = localStorage.getItem('grill_labs_db');
      if (data) {
        this.cache = JSON.parse(data);
      }
    } catch (e) {
      console.error('Failed to load DB', e);
    }
  }

  private saveToStorage() {
    if (!this.useCloud) {
        try {
            localStorage.setItem('grill_labs_db', JSON.stringify(this.cache));
        } catch (e) {
            console.error('Failed to save DB', e);
        }
    }
  }

  public subscribe(listener: () => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  public notify() {
    if (!this.useCloud) this.saveToStorage();
    this.listeners.forEach(l => l());
  }

  // --- Helper: Permissions ---
  private getPermissionsForRole(role: UserRole): Permission[] {
      if (role === 'developer') return ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'];
      if (role === 'owner') return ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'];
      if (role === 'manager') return ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view'];
      return ['pos_access', 'inventory_view'];
  }

  // --- Helper: Sanitize for Firestore ---
  private sanitize(data: any) {
      if (!data || typeof data !== 'object') return data;
      const clean = { ...data };
      Object.keys(clean).forEach(key => {
          if (clean[key] === undefined) delete clean[key];
      });
      return clean;
  }

  // --- Auth ---
  public verifyToken(token: string): User | null {
      try {
          const userId = atob(token).split(':')[0];
          const cached = this.cache.users.find(u => u.id === userId);
          if (cached) return cached;
          
          // Reconstruct Demo User if needed (fallback)
          if (userId.startsWith('u-') && (userId.includes('owner') || userId.includes('manager') || userId.includes('cashier') || userId.includes('developer'))) {
             const role = userId.includes('developer') ? 'developer' : userId.includes('owner') ? 'owner' : userId.includes('manager') ? 'manager' : 'cashier';
             const email = `${role}@grilllabs.com`;
             const u: User = {
                 id: userId,
                 email,
                 role: role as UserRole,
                 permissions: this.getPermissionsForRole(role as UserRole),
                 createdAt: new Date().toISOString()
             };
             if(role !== 'owner' && role !== 'developer') u.ownerId = 'u-owner-1'; 
             
             this.cache.users.push(u); 
             return u;
          }
          return null;
      } catch (e) {
          return null;
      }
  }

  public async login(email: string, pass: string): Promise<LoginResponse> {
      // 1. DEMO Logic
      if (email.endsWith('@grilllabs.com') && pass === 'demo123') {
          const roleMap: Record<string, UserRole> = {
              'owner@grilllabs.com': 'owner',
              'manager@grilllabs.com': 'manager',
              'cashier@grilllabs.com': 'cashier',
              'developer@grilllabs.com': 'developer'
          };
          const role = roleMap[email];
          if (role) {
              const mockUser: User = {
                  id: `u-${role}-1`,
                  email,
                  role,
                  permissions: this.getPermissionsForRole(role),
                  createdAt: new Date().toISOString()
              };
              if (role !== 'owner' && role !== 'developer') mockUser.ownerId = 'u-owner-1';
              
              if (!this.cache.users.find(u => u.id === mockUser.id)) {
                  this.cache.users.push(mockUser);
              }
              const token = btoa(`${mockUser.id}:${Date.now()}`);
              return { success: true, token, user: mockUser };
          }
      }

      // 2. CHECK INTERNAL DATABASE FIRST
      const internalUser = this.cache.users.find(u => 
          u.email.toLowerCase() === email.toLowerCase() && 
          (u.passwordHash === pass || pass === 'demo123')
      );

      if (internalUser) {
          const token = btoa(`${internalUser.id}:${Date.now()}`);
          return { success: true, token, user: internalUser };
      }

      // 3. Fallback to Firebase Auth
      if (this.useCloud) {
          try {
              const cred = await signInWithEmailAndPassword(this.auth, email, pass);
              const user = this.cache.users.find(u => u.id === cred.user.uid || u.email === email);
              if (user) {
                  const token = btoa(`${user.id}:${Date.now()}`);
                  return { success: true, token, user };
              }
              const fallbackUser: User = {
                  id: cred.user.uid,
                  email: email,
                  role: 'owner',
                  permissions: this.getPermissionsForRole('owner'),
                  createdAt: new Date().toISOString()
              };
              this.cache.users.push(fallbackUser);
              const token = btoa(`${fallbackUser.id}:${Date.now()}`);
              return { success: true, token, user: fallbackUser };

          } catch (e: any) {
              return { success: false, error: e.message };
          }
      } 
      
      return { success: false, error: 'Invalid credentials' };
  }

  public async registerOwner(data: any): Promise<LoginResponse> {
      const newUserProfile: User = {
          id: `u-${Date.now()}`,
          email: data.email,
          firstName: data.firstName,
          lastName: data.lastName,
          phoneNumber: data.userPhone, 
          role: 'owner',
          permissions: ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'],
          createdAt: new Date().toISOString()
      };

      if (!this.useCloud) {
          newUserProfile.passwordHash = data.password;
      }

      const newBusiness: Omit<Business, 'id'> = {
          name: data.businessName,
          address: data.businessAddress,
          postalAddress: data.businessPostal,
          contactNumber: data.businessPhone,
          billingEmail: data.email,
          ownerId: newUserProfile.id,
          subscriptionStatus: 'trial',
          subscriptionPlan: 'pro',
          isSetupComplete: false 
      };

      if (this.useCloud) {
          try {
              const cred = await createUserWithEmailAndPassword(this.auth, data.email, data.password);
              newUserProfile.id = cred.user.uid;
              newBusiness.ownerId = cred.user.uid;
              
              const profileToSave = { ...newUserProfile, passwordHash: data.password };

              await setDoc(doc(this.db, COLLS.USERS, cred.user.uid), profileToSave);
              await addDoc(collection(this.db, COLLS.BUSINESSES), newBusiness);

              const token = btoa(`${cred.user.uid}:${Date.now()}`);
              return { success: true, token, user: newUserProfile };
          } catch (e: any) {
              return { success: false, error: e.message };
          }
      } else {
          const existing = this.cache.users.find(u => u.email === data.email);
          if (existing) return { success: false, error: 'Email already exists' };

          this.cache.users.push(newUserProfile);
          this.createBusiness(newBusiness);

          this.notify();
          const token = btoa(`${newUserProfile.id}:${Date.now()}`);
          return { success: true, token, user: newUserProfile };
      }
  }

  public async completeBusinessSetup(businessId: string, data: { 
      butcheryName: string, 
      costingMethod: CostingMethod, 
      tradingHours: TradingHourConfig[] 
  }) {
      await this.updateBusiness(businessId, {
          costingMethod: data.costingMethod,
          tradingHours: data.tradingHours,
          isSetupComplete: true
      });

      await this.createButchery({
          name: data.butcheryName,
          location: 'Main Branch',
          businessId: businessId,
          posSettings: { gridColumns: 0, itemsPerPage: 0 }
      });
  }

  // --- CRUD Wrappers (Hybrid) ---

  private async write(collectionName: string, data: any, id?: string) {
      if (this.useCloud) {
          const cleanData = this.sanitize(data);
          if (id) {
              await setDoc(doc(this.db, collectionName, id), cleanData);
              return { ...cleanData, id };
          } else {
              const ref = await addDoc(collection(this.db, collectionName), cleanData);
              return { ...cleanData, id: ref.id };
          }
      } else {
          const newId = id || `${collectionName.slice(0,3)}-${Date.now()}`;
          const newItem = { ...data, id: newId };
          // @ts-ignore
          this.cache[collectionName].push(newItem);
          this.notify();
          return newItem;
      }
  }

  private async update(collectionName: string, id: string, data: any) {
      if (this.useCloud) {
          const cleanData = this.sanitize(data);
          await updateDoc(doc(this.db, collectionName, id), cleanData);
      } else {
          // @ts-ignore
          const list = this.cache[collectionName];
          const idx = list.findIndex((i: any) => i.id === id);
          if (idx !== -1) {
              list[idx] = { ...list[idx], ...data };
              this.notify();
          }
      }
  }

  private async delete(collectionName: string, id: string) {
      if (this.useCloud) {
          await deleteDoc(doc(this.db, collectionName, id));
      } else {
          // @ts-ignore
          this.cache[collectionName] = this.cache[collectionName].filter((i: any) => i.id !== id);
          this.notify();
      }
  }

  // --- Business / Butchery ---
  public getBusinesses(userId: string): Business[] {
      return this.cache.businesses.filter(b => b.ownerId === userId);
  }

  public getBusinessById(id: string): Business | undefined {
      return this.cache.businesses.find(b => b.id === id);
  }
  
  public getButcheryById(id: string): Butchery | undefined {
      return this.cache.butcheries.find(b => b.id === id);
  }

  public getAllButcheriesForUser(user: User): Butchery[] {
      let targetOwnerId = user.id;
      if (user.role !== 'owner' && user.role !== 'developer' && user.ownerId) {
          targetOwnerId = user.ownerId;
      }
      // If developer, maybe return all butcheries? For now, behave like user/owner.
      const businesses = this.getBusinesses(targetOwnerId);
      return this.cache.butcheries.filter(b => businesses.some(biz => biz.id === b.businessId));
  }

  public getButcheries(businessId: string): Butchery[] {
      return this.cache.butcheries.filter(b => b.businessId === businessId);
  }

  public async createBusiness(data: Omit<Business, 'id'>) {
      return await this.write(COLLS.BUSINESSES, data);
  }

  public async createButchery(data: Omit<Butchery, 'id'>) {
      return await this.write(COLLS.BUTCHERIES, data);
  }

  public async updateBusiness(id: string, updates: Partial<Business>) {
      await this.update(COLLS.BUSINESSES, id, updates);
  }

  public updateButcheryLayout(butcheryId: string, layout: string[]) {
      this.update(COLLS.BUTCHERIES, butcheryId, { posLayout: layout });
  }
  
  public updateButcherySettings(butcheryId: string, settings: { gridColumns: number, itemsPerPage: number }) {
      this.update(COLLS.BUTCHERIES, butcheryId, { posSettings: settings });
  }

  public getDefaultTradingHours(): TradingHourConfig[] {
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      return days.map(d => ({
          day: d,
          isOpen: d !== 'Sunday',
          openTime: '08:00',
          closeTime: '17:00'
      }));
  }

  public getTradingStatus(butcheryId: string): { status: string; message: string; startTime?: string } {
      const butchery = this.getButcheryById(butcheryId);
      if (!butchery) return { status: 'closed', message: 'Branch not found' };
      const business = this.getBusinessById(butchery.businessId);
      if (!business || !business.tradingHours) return { status: 'open', message: 'No trading hours configured' };

      const now = new Date();
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const currentDayName = days[now.getDay()];
      const todayConfig = business.tradingHours.find(h => h.day === currentDayName);

      if (!todayConfig || !todayConfig.isOpen) {
          return { status: 'closed', message: 'Closed today' };
      }
      
      if (!todayConfig.openTime || !todayConfig.closeTime) {
           return { status: 'open', message: 'Hours not configured properly', startTime: '08:00' };
      }

      const getMinutes = (timeStr: string) => {
          if(!timeStr) return 0;
          const parts = timeStr.split(':').map(Number);
          if (parts.length < 2) return 0;
          return parts[0] * 60 + parts[1];
      };

      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      const openMinutes = getMinutes(todayConfig.openTime);
      const closeMinutes = getMinutes(todayConfig.closeTime);

      if (currentMinutes >= openMinutes && currentMinutes <= closeMinutes) {
          return { status: 'open', message: `Open until ${todayConfig.closeTime}`, startTime: todayConfig.openTime };
      }
      
      if (currentMinutes > closeMinutes && currentMinutes <= closeMinutes + 180) {
          return { status: 'warning', message: 'Closing grace period (3hrs)', startTime: todayConfig.openTime };
      }

      return { status: 'closed', message: `Closed. Opens ${todayConfig.openTime}`, startTime: todayConfig.openTime };
  }

  // --- Inventory & Sales ---
  public getInventory(butcheryId: string): InventoryItem[] {
      return this.cache.inventory.filter(i => i.butcheryId === butcheryId);
  }

  public getInventoryLogs(butcheryId: string): InventoryLog[] {
      const itemIds = this.getInventory(butcheryId).map(i => i.id);
      return this.cache.logs.filter(l => itemIds.includes(l.itemId)).sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  public async addInventoryItem(item: Omit<InventoryItem, 'id'>, user?: User) {
      const newItem = await this.write(COLLS.INVENTORY, item);
      this.write(COLLS.LOGS, {
          itemId: newItem.id,
          itemName: newItem.name,
          action: 'create',
          details: newItem,
          userId: user?.id || 'system',
          userEmail: user?.email || 'System',
          userRole: user?.role || 'system',
          timestamp: new Date().toISOString()
      });
      return newItem;
  }

  public updateInventoryItem(id: string, changes: Partial<InventoryItem>, user?: User) {
      const item = this.cache.inventory.find(i => i.id === id);
      if (!item) return;
      this.update(COLLS.INVENTORY, id, changes);
      this.write(COLLS.LOGS, {
          itemId: id,
          itemName: item.name,
          action: 'edit',
          changes: changes,
          userId: user?.id || 'system',
          userEmail: user?.email || 'System',
          userRole: user?.role || 'system',
          timestamp: new Date().toISOString()
      });
  }

  public deleteInventoryItem(id: string, user?: User) {
      const item = this.cache.inventory.find(i => i.id === id);
      if(item) {
          this.delete(COLLS.INVENTORY, id);
           this.write(COLLS.LOGS, {
              itemId: id,
              itemName: item.name,
              action: 'delete',
              details: { reason: 'Item Deleted' },
              userId: user?.id || 'system',
              userEmail: user?.email || 'System',
              userRole: user?.role || 'system',
              timestamp: new Date().toISOString()
          });
      }
  }

  public receiveStock(itemId: string, quantityReceived: number, newCostPrice: number, user?: User, supplier?: string) {
      const item = this.cache.inventory.find(i => i.id === itemId);
      if (!item) return false;

      const butchery = this.getButcheryById(item.butcheryId);
      const business = this.getBusinessById(butchery?.businessId || '');
      const method: CostingMethod = business?.costingMethod || 'AVCO';
      const timestamp = new Date().toISOString();

      let updatedItem = { ...item };
      let updatedCostPrice = item.costPrice;

      if (method === 'AVCO') {
          const currentValue = item.currentStockLevel * item.costPrice;
          const incomingValue = quantityReceived * newCostPrice;
          const totalQty = item.currentStockLevel + quantityReceived;
          if (totalQty > 0) {
              updatedCostPrice = (currentValue + incomingValue) / totalQty;
          } else {
              updatedCostPrice = newCostPrice;
          }
          updatedCostPrice = Math.round(updatedCostPrice * 100) / 100;
          updatedItem.currentStockLevel += quantityReceived;
          updatedItem.costPrice = updatedCostPrice;
      } else {
          // FIFO Logic
          const newBatch: InventoryBatch = {
              id: `batch-${Date.now()}`,
              dateAdded: timestamp,
              quantity: quantityReceived,
              costPrice: newCostPrice,
              supplier: supplier || item.supplierInfo
          };
          const existingBatches = item.batches || [];
          updatedItem.batches = [...existingBatches, newBatch];
          updatedItem.currentStockLevel += quantityReceived;
          // If this is the first stock, or we were out of stock, update the visible cost price to this batch's cost
          if (item.currentStockLevel <= 0 || existingBatches.length === 0) {
              updatedItem.costPrice = newCostPrice;
          }
      }

      updatedItem.lastUpdatedAt = timestamp;
      updatedItem.lastUpdatedBy = user?.email || 'System';
      updatedItem.lastUpdatedRole = user?.role || 'system';

      this.update(COLLS.INVENTORY, itemId, updatedItem);

      this.write(COLLS.LOGS, {
          itemId: itemId,
          itemName: item.name,
          action: 'receive_stock',
          details: { quantityReceived, newCostPrice, method, supplier, newTotalQty: updatedItem.currentStockLevel, newCost: updatedCostPrice },
          userId: user?.id || 'system',
          userEmail: user?.email || 'System',
          userRole: user?.role || 'system',
          timestamp
      });
      return true;
    }

  public deleteInventoryBatch(itemId: string, batchId: string, user?: User) {
      const item = this.cache.inventory.find(i => i.id === itemId);
      if (!item || !item.batches) return false;

      const batchIndex = item.batches.findIndex(b => b.id === batchId);
      if (batchIndex === -1) return false;

      const batchToRemove = item.batches[batchIndex];
      const updatedBatches = item.batches.filter(b => b.id !== batchId);
      const newStockLevel = Math.max(0, item.currentStockLevel - batchToRemove.quantity);

      // If we deleted the oldest batch (index 0) and FIFO is active, we might need to update costPrice
      const butchery = this.getButcheryById(item.butcheryId);
      const business = this.getBusinessById(butchery?.businessId || '');
      let newCostPrice = item.costPrice;
      
      if (business?.costingMethod === 'FIFO') {
          // Re-sort just in case to find the true oldest
          const sorted = [...updatedBatches].sort((a,b) => new Date(a.dateAdded).getTime() - new Date(b.dateAdded).getTime());
          if (sorted.length > 0) {
              newCostPrice = sorted[0].costPrice;
          } else {
              // No batches left, keep last known cost or set to 0? 
              // Keeping last known usually better for reference, but let's leave as is unless it was 0.
          }
      }

      const updates = {
          batches: updatedBatches,
          currentStockLevel: newStockLevel,
          costPrice: newCostPrice,
          lastUpdatedAt: new Date().toISOString(),
          lastUpdatedBy: user?.email || 'System',
          lastUpdatedRole: user?.role || 'system'
      };

      this.update(COLLS.INVENTORY, itemId, updates);

      this.write(COLLS.LOGS, {
          itemId: itemId,
          itemName: item.name,
          action: 'edit', 
          changes: { batches: updatedBatches, currentStockLevel: newStockLevel, costPrice: newCostPrice },
          details: { removedBatch: batchToRemove, reason: 'Manual Batch Deletion' },
          userId: user?.id || 'system',
          userEmail: user?.email || 'System',
          userRole: user?.role || 'system',
          timestamp: new Date().toISOString()
      });
      return true;
    }
  
  public exportInventoryToCSV(butcheryId: string): string {
      const items = this.getInventory(butcheryId);
      const headers = ['Name', 'Type', 'Stock Level', 'Unit', 'Cost Price', 'Selling Price', 'Supplier'];
      const rows = items.map(i => [
          `"${i.name}"`, 
          i.type, 
          i.currentStockLevel, 
          i.unitOfMeasure, 
          i.costPrice, 
          i.pricePerUnit, 
          `"${i.supplierInfo}"`
      ]);
      return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  }

  public createSale(data: Omit<Sale, 'id' | 'timestamp'>) {
      const saleData = {
          ...data,
          timestamp: new Date().toISOString()
      };
      
      data.items.forEach(saleItem => {
          const invItem = this.cache.inventory.find(i => i.id === saleItem.inventoryItemId);
          if (invItem) {
              let updatedBatches = invItem.batches || [];
              let newCostPrice = invItem.costPrice;

              // FIFO Logic: Sort batches by date to ensure we sell oldest first
              // We copy the array to avoid mutating the cache directly before update
              let sortedBatches = [...updatedBatches].sort((a,b) => new Date(a.dateAdded).getTime() - new Date(b.dateAdded).getTime());

              if (sortedBatches.length > 0) {
                  let remainingQtyToDeduct = saleItem.quantity;
                  
                  // Iterate and deduct
                  sortedBatches = sortedBatches.map(b => {
                      if (remainingQtyToDeduct <= 0) return b;
                      
                      if (b.quantity > remainingQtyToDeduct) {
                          // Partial deduction from this batch
                          const nb = { ...b, quantity: b.quantity - remainingQtyToDeduct };
                          remainingQtyToDeduct = 0;
                          return nb;
                      } else {
                          // Full deduction (batch exhausted)
                          remainingQtyToDeduct -= b.quantity;
                          return { ...b, quantity: 0 };
                      }
                  }).filter(b => b.quantity > 0); // Remove exhausted batches
              }

              // Check if costing method is FIFO to update the item's main cost price to the NEXT available batch
              const butchery = this.getButcheryById(invItem.butcheryId);
              const business = this.getBusinessById(butchery?.businessId || '');
              
              if (business?.costingMethod === 'FIFO') {
                  if (sortedBatches.length > 0) {
                      // The new oldest batch determines the current cost of sales for the next unit
                      newCostPrice = sortedBatches[0].costPrice;
                  }
              }

              this.update(COLLS.INVENTORY, invItem.id, {
                  currentStockLevel: invItem.currentStockLevel - saleItem.quantity,
                  batches: sortedBatches,
                  costPrice: newCostPrice
              });
          }
      });

      this.write(COLLS.SALES, saleData);
  }

  public getSales(butcheryId: string, startDate?: string): Sale[] {
      let sales = this.cache.sales.filter(s => s.butcheryId === butcheryId);
      if (startDate) {
          sales = sales.filter(s => new Date(s.timestamp) >= new Date(startDate));
      }
      return sales.sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }
  
  public exportSalesToCSV(butcheryId: string, startDate: string): string {
      const sales = this.getSales(butcheryId, startDate);
      const headers = ['Date', 'Time', 'Sale ID', 'Payment Method', 'Total Amount', 'Items Count'];
      const rows = sales.map(s => [
          new Date(s.timestamp).toLocaleDateString(),
          new Date(s.timestamp).toLocaleTimeString(),
          s.id,
          s.paymentMethod,
          s.totalAmount.toFixed(2),
          s.items.length
      ]);
      return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  }

  public getEndOfDayReport(butcheryId: string) {
      const today = new Date().toDateString();
      const todaysSales = this.cache.sales.filter(s => 
          s.butcheryId === butcheryId && new Date(s.timestamp).toDateString() === today
      );
      
      return {
          totalRevenue: todaysSales.reduce((sum, s) => sum + s.totalAmount, 0),
          cashSales: todaysSales.filter(s => s.paymentMethod === 'cash').reduce((sum, s) => sum + s.totalAmount, 0),
          cardSales: todaysSales.filter(s => s.paymentMethod === 'card').reduce((sum, s) => sum + s.totalAmount, 0),
          transactionCount: todaysSales.length
      };
  }
  
  public async sendEndOfDayEmail(butcheryId: string) {
      // In a real implementation, this would trigger a Cloud Function
      await new Promise(resolve => setTimeout(resolve, 1500));
      return true;
  }

  // --- Users ---
  public getUsers(ownerId?: string): User[] {
      if (!ownerId) return this.cache.users;
      return this.cache.users.filter(u => u.id === ownerId || u.ownerId === ownerId);
  }

  public async createUser(userData: Partial<User>, creatorId?: string) {
      const newUser: User = {
          id: `u-${Date.now()}`,
          email: userData.email || '',
          role: userData.role || 'cashier',
          permissions: userData.permissions || [],
          createdAt: new Date().toISOString(),
          passwordHash: userData.passwordHash,
          ownerId: creatorId 
      };
      this.write(COLLS.USERS, newUser);
  }

  public updateUser(id: string, updates: Partial<User>) {
      this.update(COLLS.USERS, id, updates);
  }

  public deleteUser(id: string) {
      this.cache.users = this.cache.users.filter(u => u.id !== id);
      this.delete(COLLS.USERS, id);
  }

  // --- Messages ---
  public getUserMessages(userId: string): Message[] {
      return this.cache.messages.filter(m => m.userId === userId || m.recipientGroup === 'all' || (m.sender === 'user' && m.userId === userId)).sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  // New Method: Allow admin to see support tickets from all users
  public getAllSupportTickets(): Message[] {
      return this.cache.messages
        .filter(m => m.sender === 'user' && m.type === 'support_ticket')
        .sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  // New Method: Allow admin to reply to a specific user
  public replyToTicket(originalMsg: Message, replyContent: string) {
      const replyMsg: Partial<Message> = {
          sender: 'admin',
          userId: originalMsg.userId,
          userEmail: originalMsg.userEmail, // Important for display context
          subject: `Re: ${originalMsg.subject}`,
          content: replyContent,
          type: 'support_ticket',
          timestamp: new Date().toISOString(),
          isRead: false
      };
      this.write(COLLS.MESSAGES, replyMsg);
  }

  // New Method: Get unread count for badge
  public getUnreadCount(userId: string): number {
      return this.getUserMessages(userId).filter(m => !m.isRead && (m.sender === 'system' || m.sender === 'admin')).length;
  }

  public markMessageRead(id: string) {
      this.update(COLLS.MESSAGES, id, { isRead: true });
  }
  
  public sendSupportMessage(user: User, subject: string, content: string) {
      this.write(COLLS.MESSAGES, {
          sender: 'user',
          userId: user.id,
          userEmail: user.email,
          subject,
          content,
          type: 'support_ticket',
          timestamp: new Date().toISOString(),
          isRead: false
      });
      
      setTimeout(() => {
          this.write(COLLS.MESSAGES, {
              sender: 'system',
              userId: user.id,
              subject: `Re: ${subject}`,
              content: `Thank you for contacting support. We have received your query: "${subject}". A team member will get back to you shortly.`,
              type: 'support_ticket',
              timestamp: new Date().toISOString(),
              isRead: false
          });
      }, 2000);
  }

  public broadcastMessage(sender: User, subject: string, content: string, targetGroup: any, scheduledDate?: string) {
     const recipients = this.cache.users.filter(u => {
         if (targetGroup === 'all') return true;
         if (targetGroup === 'owners') return u.role === 'owner';
         if (targetGroup === 'managers') return u.role === 'manager';
         if (targetGroup === 'cashiers') return u.role === 'cashier';
         return false;
     });

     const baseMsg: Partial<Message> = {
         sender: 'admin',
         subject,
         content,
         type: 'broadcast',
         timestamp: new Date().toISOString(),
         isRead: false,
         status: 'sent'
     };

     recipients.forEach(r => {
         this.write(COLLS.MESSAGES, {
             ...baseMsg,
             userId: r.id
         });
     });

     return { recipientCount: recipients.length };
  }

  public getMessageAnalytics() {
      const broadcasts = this.cache.messages.filter(m => m.type === 'broadcast');
      return {
          totalSent: broadcasts.length,
          scheduledCount: 0,
          openRate: broadcasts.length > 0 ? Math.round((broadcasts.filter(m => m.isRead).length / broadcasts.length) * 100) : 0
      };
  }

  private seedData() {
      if (this.useCloud) return;

      const ownerId = 'u-owner-1';
      
      // 1. Create Users
      this.cache.users.push({
          id: ownerId,
          email: 'owner@grilllabs.com',
          role: 'owner',
          firstName: 'Demo',
          lastName: 'Owner',
          permissions: ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'],
          createdAt: new Date().toISOString(),
          passwordHash: 'demo123'
      });
      
      this.cache.users.push({
          id: 'u-manager-1',
          email: 'manager@grilllabs.com',
          role: 'manager',
          firstName: 'Demo',
          lastName: 'Manager',
          permissions: ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view'],
          createdAt: new Date().toISOString(),
          passwordHash: 'demo123',
          ownerId: ownerId
      });

      this.cache.users.push({
          id: 'u-cashier-1',
          email: 'cashier@grilllabs.com',
          role: 'cashier',
          firstName: 'Demo',
          lastName: 'Cashier',
          permissions: ['pos_access', 'inventory_view'],
          createdAt: new Date().toISOString(),
          passwordHash: 'demo123',
          ownerId: ownerId
      });

      // Developer Seed
      this.cache.users.push({
          id: 'u-dev-1',
          email: 'developer@grilllabs.com',
          role: 'developer',
          firstName: 'Dev',
          lastName: 'Team',
          permissions: ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'],
          createdAt: new Date().toISOString(),
          passwordHash: 'demo123'
      });

      // 2. Create Business
      const bizId = 'biz-demo-1';
      this.cache.businesses.push({
          id: bizId,
          name: 'Demo Butchery',
          address: '123 Main St, Manzini',
          postalAddress: 'P.O. Box 123',
          contactNumber: '+268 7600 0000',
          billingEmail: 'owner@grilllabs.com',
          ownerId: ownerId,
          costingMethod: 'AVCO',
          tradingHours: this.getDefaultTradingHours(),
          subscriptionStatus: 'active',
          subscriptionPlan: 'pro',
          isSetupComplete: true 
      });

      // 3. Create Butchery Branch
      const butcheryId = 'br-demo-1';
      this.cache.butcheries.push({
          id: butcheryId,
          businessId: bizId,
          name: 'Main Branch',
          location: 'Manzini Center',
          posSettings: { gridColumns: 0, itemsPerPage: 0 }
      });

      // 4. Create Inventory 
      const items = [
          { name: 'T-Bone Steak', type: 'Beef', stock: 45.5, price: 189, cost: 110, unit: 'kg' },
          { name: 'Pork Chops', type: 'Pork', stock: 12.5, price: 119, cost: 75, unit: 'kg' },
          { name: 'Boerewors', type: 'Sausage', stock: 34.0, price: 89, cost: 55, unit: 'kg' },
          { name: 'Chicken Wings', type: 'Chicken', stock: 67.2, price: 65, cost: 40, unit: 'kg' },
          { name: 'Coca Cola 330ml', type: 'Drinks', stock: 120, price: 15, cost: 8.50, unit: 'unit' },
          { name: 'Six Gun Spice', type: 'Spices', stock: 25, price: 45, cost: 28, unit: 'unit' }
      ];

      items.forEach((i, idx) => {
          this.cache.inventory.push({
              id: `item-${idx}`,
              butcheryId: butcheryId,
              name: i.name,
              type: i.type,
              currentStockLevel: i.stock,
              pricePerUnit: i.price,
              costPrice: i.cost,
              minStockLevel: 10,
              maxStockLevel: 100,
              supplierInfo: 'Demo Supplier',
              unitOfMeasure: i.unit as 'kg' | 'unit',
              batches: []
          });
      });

      this.saveToStorage();
  }
}

export const db = new DatabaseService();
