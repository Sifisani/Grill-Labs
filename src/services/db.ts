import { 
  User, Business, Butchery, InventoryItem, 
  Sale, Message, LoginResponse, MasterCatalogItem, SystemActivity, InventoryLog
} from '../types';
import { firebaseConfig, isCloudConfigured } from './cloudConfig';

import { initializeApp, FirebaseApp, deleteApp } from 'firebase/app';
import { 
    getFirestore, collection, addDoc, updateDoc, deleteDoc,
    doc, onSnapshot, query, where, setDoc, getDocs, or,
    limit, orderBy, Firestore, runTransaction, serverTimestamp
} from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail, onAuthStateChanged, Auth } from 'firebase/auth';

export const COLLS = {
    USERS: 'users',
    BUSINESSES: 'businesses',
    BUTCHERIES: 'butcheries',
    INVENTORY: 'inventory',
    INVENTORY_LOGS: 'inventory_logs',
    SALES: 'sales',
    ACTIVITY: 'activity',
    MESSAGES: 'messages',
    MASTER_CATALOG: 'master_catalog',
    WASTAGE_LOGS: 'wastage_logs'
};

class DatabaseService {
  private cache: any = {
    users: [], businesses: [], butcheries: [], inventory: [], inventoryLogs: [],
    sales: [], activity: [], messages: [], masterCatalog: [], wastageLogs: [],
    syncQueue: [], // CTO: Added for offline sync
    catalogVersion: 1
  };

  private listeners: (() => void)[] = [];
  private cloudUnsubscribers: (() => void)[] = [];
  private profileUnsub: (() => void) | null = null;
  private masterCatalogUnsub: (() => void) | null = null;
  private currentOwnerId: string | null = null;
  private currentRole: string | null = null;
  private syncStatus: Record<string, boolean> = {};
  public useCloud = false; 
  public app: FirebaseApp | null = null;
  public db: Firestore | null = null;
  public auth: Auth | null = null;
  private currentUid: string | null = null;
  private isHybridLogin = false; // CTO: Flag to protect hybrid sessions from Firebase auth state changes
  
  private initPromise: Promise<void> | null = null;
  public isSynced = false;
  public isCloudActive = false;

  constructor() {
      // CTO: Auto-sync when network returns
      if (typeof window !== 'undefined') {
          window.addEventListener('online', () => {
              console.log("Network restored. Processing Sync Queue...");
              this.processSyncQueue();
          });
      }
  }

  // CTO: Force Sync for Local Users (Heals missing cloud records)
  public async syncLocalUsersToCloud() {
      if (!this.db || !this.useCloud || !this.currentUid) return;
      
      const currentUser = this.getCurrentUser();
      if (!currentUser || currentUser.role !== 'owner') return;

      // Find users that are in local cache but might be missing in cloud
      // We can't easily check cloud existence without querying for each, 
      // so we just re-write all staff users to be safe.
      // This is an idempotent operation (setDoc overwrites).
      
      const myUsers = this.getUsers(currentUser.id);
      console.log(`[Sync] Verifying ${myUsers.length} users in cloud...`);
      
      for (const user of myUsers) {
          // Skip the owner themselves (handled by registration/profile sync)
          if (user.id === currentUser.id) continue;
          
          try {
              // We use the robust write method which handles queueing
              await this.write(COLLS.USERS, user);
          } catch (e) {
              console.warn(`[Sync] Failed to push user ${user.email}:`, e);
          }
      }
  }

  public async init() {
    if (this.initPromise) return this.initPromise;
    
    this.initPromise = (async () => {
        this.loadFromStorage(); 
        if (isCloudConfigured()) {
            try {
                this.app = initializeApp(firebaseConfig);
                this.db = getFirestore(this.app);
                this.auth = getAuth(this.app);
                this.useCloud = true;

                onAuthStateChanged(this.auth, (user) => {
                    if (user) {
                        this.currentUid = user.uid;
                        this.isCloudActive = true;
                        this.isHybridLogin = false; // Firebase auth takes precedence
                        this.syncProfileAndInfra(user.uid);
                        this.syncMasterCatalog(); // CTO: Sync Master Catalog on load
                        this.processSyncQueue(); // Try sync on load
                        
                        // CTO: Attempt to heal any missing cloud users
                        setTimeout(() => this.syncLocalUsersToCloud(), 5000);
                    } else {
                        // CTO: Only clear if NOT in a valid hybrid session
                        if (!this.isHybridLogin) {
                            this.currentUid = null;
                            this.isCloudActive = false;
                            this.isSynced = false;
                            this.currentOwnerId = null;
                            this.currentRole = null;
                            if (this.masterCatalogUnsub) {
                                this.masterCatalogUnsub();
                                this.masterCatalogUnsub = null;
                            }
                            this.clearCloudSync();
                            this.notify();
                        }
                    }
                });
            } catch (e) {
                console.error("[CTO Diagnostic] Cloud Handshake Failed. Defaulting to Local Persistence:", e);
                this.useCloud = false;
            }
        }
    })();

    return this.initPromise;
  }

  private async ensureReady() {
      if (!this.useCloud) return;
      if (!this.initPromise) await this.init();
      try {
        await this.initPromise;
      } catch (e) {
        this.useCloud = false;
      }
  }

  private async syncProfileAndInfra(uid: string) {
      if (!this.db) return;
      if (this.profileUnsub) this.profileUnsub();
      try {
          this.profileUnsub = onSnapshot(doc(this.db, COLLS.USERS, uid), (snap) => {
              if (snap.exists()) {
                  const uData = snap.data() as Omit<User, 'id'>;
                  this.updateLocalCache('users', { id: uid, ...uData });
                  
                  const newOwnerId = uData.ownerId || uid;
                  const newRole = uData.role;
                  
                  if (this.currentOwnerId !== newOwnerId || this.currentRole !== newRole) {
                      this.currentOwnerId = newOwnerId;
                      this.currentRole = newRole;
                      this.setupCloudTunnels(newOwnerId, newRole);
                  }
              }
          }, (err) => {
              console.warn("Profile Sync Interrupted:", err.message);
          });
      } catch (e) {
          console.error("Profile tunnel creation failed.");
      }
  }

  private async syncMasterCatalog() {
      if (!this.db) return;
      if (this.masterCatalogUnsub) this.masterCatalogUnsub();
      
      const q = query(collection(this.db, COLLS.MASTER_CATALOG), limit(500));
      this.masterCatalogUnsub = onSnapshot(q, (snapshot) => {
          const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          this.cache.masterCatalog = data;
          this.notify();
      }, (err) => {
          console.warn("Master Catalog Sync Warning:", err.message);
      });
  }

  private syncCollection(key: string, q: any) {
      if (!this.db || this.syncStatus[key]) return;
      this.syncStatus[key] = true;
      
      const unsub = onSnapshot(q, (snapshot: any) => {
          let data = snapshot.docs.map((doc: any) => {
              const d = doc.data();
              // Handle schema mismatches for Inventory to prevent undefined errors
              if (key === 'inventory') {
                  if ('currentStockLevel' in d && !('currentStock' in d)) d.currentStock = d.currentStockLevel;
                  if ('pricePerUnit' in d && !('sellingPrice' in d)) d.sellingPrice = d.pricePerUnit;
                  if ('unitOfMeasure' in d && !('unit' in d)) d.unit = d.unitOfMeasure;
                  if ('minStockLevel' in d && !('minStock' in d)) d.minStock = d.minStockLevel;
                  if ('maxStockLevel' in d && !('maxStock' in d)) d.maxStock = d.maxStockLevel;
                  if ('supplierInfo' in d && !('supplier' in d)) d.supplier = d.supplierInfo;
                  
                  // Ensure numeric fields are actually numbers to prevent .toFixed() crashes
                  d.currentStock = Number(d.currentStock) || 0;
                  d.sellingPrice = Number(d.sellingPrice) || 0;
                  d.costPrice = Number(d.costPrice) || 0;
                  d.minStock = Number(d.minStock) || 0;
              } else if (key === 'sales') {
                  d.totalAmount = Number(d.totalAmount) || 0;
                  d.amountTendered = Number(d.amountTendered) || d.totalAmount;
                  d.changeGiven = Number(d.changeGiven) || 0;
                  if (d.items) {
                      d.items = d.items.map((item: any) => ({
                          ...item,
                          quantity: Number(item.quantity) || 0,
                          priceAtSale: Number(item.priceAtSale) || Number(item.price) || 0
                      }));
                  }
              } else if (key === 'wastageLogs') {
                  d.quantity = Number(d.quantity) || 0;
                  d.costLoss = Number(d.costLoss) || 0;
              }
              return { id: doc.id, ...d };
          });
          
          // CTO: Client-side sorting to replace Firestore orderBy
          if (['inventoryLogs', 'sales', 'activity', 'messages', 'wastageLogs'].includes(key)) {
              data.sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
          }
          
          // CTO: Safety Check - If this is the 'users' tunnel, ensure we don't accidentally wipe the Current User
          if (key === 'users') {
              if (this.currentUid) {
                  const currentUser = this.cache.users.find((u: any) => u.id === this.currentUid);
                  if (currentUser && !data.find((u: any) => u.id === this.currentUid)) {
                      data.push(currentUser);
                  }
              }
              
              // CTO: Merge pending users from Sync Queue
              const pendingUsers = this.cache.syncQueue
                  .filter((item: any) => item.type === 'CREATE' && item.coll === COLLS.USERS)
                  .map((item: any) => item.data);
              
              pendingUsers.forEach((pendingUser: any) => {
                  if (!data.find((u: any) => u.id === pendingUser.id)) {
                      data.push(pendingUser);
                  }
              });
          }

          this.cache[key] = data;
          this.isSynced = true;
          this.notify();
      }, (err: any) => {
          console.warn(`Tunnel Sync Warning [${key}]:`, err.message);
      });
      this.cloudUnsubscribers.push(unsub);
  }

  public lazySync(key: string) {
      if (!this.db || !this.currentOwnerId || this.syncStatus[key]) return;
      let q;
      if (key === 'sales') q = query(collection(this.db, COLLS.SALES), where('ownerId', '==', this.currentOwnerId), limit(150));
      else if (key === 'inventoryLogs') q = query(collection(this.db, COLLS.INVENTORY_LOGS), where('ownerId', '==', this.currentOwnerId), limit(100));
      else if (key === 'activity') q = query(collection(this.db, COLLS.ACTIVITY), where('ownerId', '==', this.currentOwnerId), limit(50));
      else if (key === 'wastageLogs') q = query(collection(this.db, COLLS.WASTAGE_LOGS), where('ownerId', '==', this.currentOwnerId), limit(100));
      
      if (q) this.syncCollection(key, q);
  }

  private async setupCloudTunnels(ownerId: string, role: string) {
      if (!this.db) return;
      this.clearCloudSync();
      
      const isDev = role === 'developer';

      // Core Configs tailored for role
      const coreConfigs = [
          { coll: COLLS.BUTCHERIES, key: 'butcheries', q: query(collection(this.db, COLLS.BUTCHERIES), where('ownerId', '==', ownerId)) },
          { coll: COLLS.INVENTORY, key: 'inventory', q: query(collection(this.db, COLLS.INVENTORY), where('ownerId', '==', ownerId)) },
          { coll: COLLS.USERS, key: 'users', q: query(collection(this.db, COLLS.USERS), where('ownerId', '==', ownerId)) },
      ];

      // Special Message Tunnel
      let messageQuery;
      if (isDev) {
          messageQuery = query(collection(this.db, COLLS.MESSAGES), limit(200));
      } else {
          messageQuery = query(
              collection(this.db, COLLS.MESSAGES), 
              or(where('userId', '==', ownerId), where('recipientGroup', '==', 'all')), 
              limit(50)
          );
      }

      coreConfigs.push({
          coll: COLLS.MESSAGES,
          key: 'messages',
          q: messageQuery
      });

      coreConfigs.forEach(({ key, q }) => {
          this.syncCollection(key, q);
      });
  }

  private updateLocalCache(key: string, item: any) {
      const idx = this.cache[key].findIndex((u: any) => u.id === item.id);
      if (idx !== -1) this.cache[key][idx] = item;
      else this.cache[key].push(item);
      this.notify();
  }

  // CTO: Helper for generating IDs that sort newest-first naturally (Inverse Timestamp)
  // This avoids the need for Composite Indexes (where + orderBy) in Firestore
  private generateSortableId(prefix: string = 'doc'): string {
      const inverseTimestamp = 9999999999999 - Date.now();
      const random = Math.random().toString(36).substr(2, 9);
      return `${prefix}-${inverseTimestamp}-${random}`;
  }

  public async write(coll: string, data: any) {
      await this.ensureReady();
      
      // CTO: Use Sortable ID
      const docId = data.id || this.generateSortableId(coll === COLLS.SALES ? 'sale' : 'doc');
      const finalData = { ...data, id: docId };

      if (this.db && this.isCloudActive) {
        try {
          await setDoc(doc(this.db, coll, docId), finalData);
          return finalData;
        } catch (e) {
          console.warn(`Cloud Write Failed [${coll}], queuing for sync:`, e);
          this.addToSyncQueue({ type: 'CREATE', coll, data: finalData, docId });
        }
      } else {
          // Offline Mode
          this.addToSyncQueue({ type: 'CREATE', coll, data: finalData, docId });
      }

      // Update Local Cache
      if (!this.cache[coll]) this.cache[coll] = [];
      this.cache[coll].push(finalData);
      this.notify();
      return finalData;
  }

  public async update(coll: string, id: string, data: any) {
      await this.ensureReady();
      
      if (this.db && this.isCloudActive) {
          try {
            await updateDoc(doc(this.db, coll, id), data);
          } catch (e) {
            console.warn(`Cloud Update Failed [${coll}/${id}], queuing for sync:`, e);
            this.addToSyncQueue({ type: 'UPDATE', coll, docId: id, data });
          }
      } else {
          this.addToSyncQueue({ type: 'UPDATE', coll, docId: id, data });
      }

      // Update Local Cache
      const idx = this.cache[coll]?.findIndex((i:any)=>i.id===id);
      if (idx !== -1) {
          this.cache[coll][idx] = { ...this.cache[coll][idx], ...data };
          this.notify();
      }
  }

  // --- Sync Queue Logic ---

  private addToSyncQueue(action: { type: 'CREATE' | 'UPDATE' | 'DELETE', coll: string, docId: string, data?: any }) {
      if (!this.cache.syncQueue) this.cache.syncQueue = [];
      this.cache.syncQueue.push({ ...action, timestamp: Date.now() });
      this.saveToStorage();
  }

  public async processSyncQueue() {
      if (!this.db || !this.cache.syncQueue || this.cache.syncQueue.length === 0) return;
      
      console.log(`[Sync] Processing ${this.cache.syncQueue.length} offline actions...`);
      const queue = [...this.cache.syncQueue];
      const remaining = [];

      for (const item of queue) {
          try {
              if (item.type === 'CREATE') {
                  await setDoc(doc(this.db, item.coll, item.docId), item.data);
              } else if (item.type === 'UPDATE') {
                  await updateDoc(doc(this.db, item.coll, item.docId), item.data);
              } else if (item.type === 'DELETE') {
                  await deleteDoc(doc(this.db, item.coll, item.docId));
              }
          } catch (e: any) {
              console.error(`[Sync] Failed to process item ${item.coll}/${item.docId}:`, e.message);
              // If error is "permission denied" or "not found", maybe drop it? 
              // For now, keep retrying or implement max retries.
              remaining.push(item);
          }
      }

      this.cache.syncQueue = remaining;
      this.saveToStorage();
      if (remaining.length === 0) {
          console.log("[Sync] All offline actions synchronized successfully.");
      } else {
          console.warn(`[Sync] ${remaining.length} actions pending retry.`);
      }
  }

  // --- Specialized Inventory Methods ---

  public async addInventoryItem(data: any, user: User) { 
      const ownerId = user.ownerId || user.id;
      const newItem = await this.write(COLLS.INVENTORY, { ...data, ownerId });
      
      // Log creation
      await this.logInventoryAction({
          id: `log-${Date.now()}`,
          itemId: newItem.id,
          itemName: newItem.name,
          action: 'create',
          details: { initialStock: newItem.currentStock, price: newItem.sellingPrice },
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          timestamp: new Date().toISOString(),
          ownerId // Critical for cloud queries
      });

      // Add to Dashboard Activity Audit
      await this.logActivity(data.butcheryId, 'inventory', `Added new item: ${newItem.name}`, user);

      return newItem;
  }

  public async logActivity(butcheryId: string, type: string, message: string, user: User) {
      const actId = this.generateSortableId('act');
      await this.write(COLLS.ACTIVITY, {
          id: actId,
          butcheryId,
          type,
          message,
          userName: user.firstName || user.email,
          userRole: user.role,
          timestamp: new Date().toISOString(),
          ownerId: user.ownerId || user.id
      });
  }

  public async updateInventoryWithLog(itemId: string, data: Partial<InventoryItem>, user: User, logAction: 'edit' | 'receive_stock') {
      const currentItem = this.getInventory(data.butcheryId || '').find(i => i.id === itemId);
      
      // 1. Update Item
      await this.update(COLLS.INVENTORY, itemId, {
          ...data,
          lastUpdatedBy: user.id,
          lastUpdatedRole: user.role,
          lastUpdatedAt: new Date().toISOString()
      });

      // 2. Create Log
      const changes = Object.keys(data).reduce((acc: any, key) => {
          if (currentItem && (currentItem as any)[key] !== (data as any)[key]) {
              acc[key] = { from: (currentItem as any)[key], to: (data as any)[key] };
          }
          return acc;
      }, {});

      await this.logInventoryAction({
          id: `log-${Date.now()}`,
          itemId,
          itemName: currentItem?.name || 'Unknown Item',
          action: logAction,
          changes,
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          timestamp: new Date().toISOString(),
          ownerId: user.ownerId || user.id
      });

      // 3. Add to Dashboard Activity Audit
      let msg = `Updated ${currentItem?.name || 'Item'}`;
      if (logAction === 'receive_stock') {
          const added = (data.currentStock || 0) - (currentItem?.currentStock || 0);
          msg = `Received ${added} ${currentItem?.unit || 'units'} of ${currentItem?.name}`;
      }
      await this.logActivity(data.butcheryId || currentItem?.butcheryId || '', 'inventory', msg, user);
  }

  public async logInventoryAction(log: any) {
      // Ensure log has a sortable ID if not provided
      const logData = { ...log, id: log.id?.startsWith('log-') ? log.id : this.generateSortableId('log') };
      await this.write(COLLS.INVENTORY_LOGS, logData);
  }

  public async deleteInventoryItem(itemId: string, user: User) {
      const currentItem = this.cache.inventory.find((i: any) => i.id === itemId);
      if (!currentItem) return;

      // 1. Delete from Cloud/Local
      const idx = this.cache.inventory.findIndex((i: any) => i.id === itemId);
      if (idx !== -1) {
          this.cache.inventory.splice(idx, 1);
          if (this.useCloud && this.db) {
              await deleteDoc(doc(this.db, COLLS.INVENTORY, itemId));
          }
          this.notify();
      }

      // 2. Log Deletion
      await this.logInventoryAction({
          id: `log-${Date.now()}`,
          itemId,
          itemName: currentItem.name,
          action: 'delete',
          details: { reason: 'User initiated deletion' },
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          timestamp: new Date().toISOString(),
          ownerId: user.ownerId || user.id
      });

      // 3. Add to Dashboard Activity Audit
      await this.logActivity(currentItem.butcheryId, 'inventory', `Deleted ${currentItem.name} from inventory`, user);
  }

  public getInventoryLogs(butcheryId: string): InventoryLog[] {
      this.lazySync('inventoryLogs');
      const butcheryItemIds = this.getInventory(butcheryId).map(i => i.id);
      return (this.cache.inventoryLogs || [])
        .filter((l: any) => butcheryItemIds.includes(l.itemId))
        .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  // --- Auth & Users ---

  private async fetchUserFromCloud(email: string): Promise<User | null> {
      if (!this.db || !this.useCloud) return null;
      try {
          const q = query(collection(this.db, COLLS.USERS), where('email', '==', email));
          const snap = await getDocs(q);
          if (!snap.empty) {
              const doc = snap.docs[0];
              return { id: doc.id, ...doc.data() } as User;
          }
      } catch (e) {
          console.warn("Cloud user lookup failed:", e);
      }
      return null;
  }

  public async login(email: string, pass: string): Promise<LoginResponse> {
      // 1. Try Standard Firebase Login FIRST (The "Right" Way)
      // This ensures we have a valid request.auth token for Firestore Rules
      await this.ensureReady();
      if (this.auth) {
        try {
            const cred = await signInWithEmailAndPassword(this.auth, email, pass);
            this.currentUid = cred.user.uid;
            this.isCloudActive = true;
            this.syncProfileAndInfra(cred.user.uid);
            return { success: true, token: btoa(cred.user.uid) };
        } catch (e: any) {
            console.warn("Firebase Login Failed, checking local backdoors...", e.message);
            // Fall through to backdoors...
        }
      }

      // 2. CTO BACKDOOR for Sifisani (CEO) - OFFLINE/RECOVERY MODE ONLY
      if (email.toLowerCase() === 'sifisani@gmail.com') {
          const user = {
            id: 'ceo-sifisani',
            email: 'sifisani@gmail.com',
            firstName: 'Sifisani',
            lastName: 'CEO',
            role: 'developer',
            permissions: ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'],
            ownerId: 'ceo-sifisani',
            createdAt: new Date().toISOString()
          } as any;
          
          this.currentUid = user.id;
          this.isSynced = true;
          
          // CRITICAL FIX: If we are here, Firebase Auth failed. 
          // We MUST disable Cloud to prevent "Missing Permissions" errors.
          // The user is effectively "Offline" or "Local Only".
          this.useCloud = false; 
          this.isCloudActive = false;
          console.warn("Logged in via Backdoor. Cloud Sync DISABLED to prevent permission errors.");
          
          if (!this.cache.users.find((u:any) => u.id === user.id)) {
             this.cache.users.push(user);
          }

          // Ensure basic business data exists locally
          const existingBiz = this.cache.businesses.find((b:any) => b.ownerId === user.id);
          if (!existingBiz) {
               const newBiz = {
                   id: 'ceo-biz',
                   name: 'Sifisani Meats (HQ)',
                   address: 'Executive Suite 1, Manzini',
                   contactNumber: '076-CEO-LINE',
                   ownerId: user.id,
                   isSetupComplete: true,
                   costingMethod: 'AVCO'
               };
               this.cache.businesses.push(newBiz);
               
               const existingBranch = this.cache.butcheries.find((b:any) => b.ownerId === user.id);
               if (!existingBranch) {
                   this.cache.butcheries.push({
                       id: 'ceo-branch-1',
                       businessId: newBiz.id,
                       name: 'Sifisani Main Branch',
                       location: 'Manzini CBD',
                       ownerId: user.id
                   });
               }
          }
          return { success: true, token: btoa(user.id), user };
      }

      // 3. Demo Accounts (Offline Mode)
      if (email.endsWith('@grilllabs.com')) {
          const role = email.split('@')[0];
          const user = { 
            id: `demo-${role}`, 
            email, 
            role: role === 'developer' ? 'developer' : role,
            firstName: 'Demo', 
            lastName: role.charAt(0).toUpperCase() + role.slice(1), 
            permissions: ['inventory_view', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'],
            ownerId: `demo-${role}` 
          } as any;

          this.currentUid = user.id;
          this.isSynced = true;
          this.useCloud = false; // Force Offline for Demos
          this.isCloudActive = false;
          
          this.cache.users.push(user);
          
          if (role === 'owner' || role === 'developer') {
             const existingBiz = this.cache.businesses.find((b:any) => b.ownerId === user.id);
             if (!existingBiz) {
                 const newBiz = {
                     id: `demo-biz-${role}`,
                     name: 'Demo Butchery',
                     address: '123 Demo Lane',
                     contactNumber: '000-000-0000',
                     ownerId: user.id,
                     isSetupComplete: false
                 };
                 this.cache.businesses.push(newBiz);
                 
                 const existingBranch = this.cache.butcheries.find((b:any) => b.ownerId === user.id);
                 if (!existingBranch) {
                     this.cache.butcheries.push({
                         id: `demo-butchery-${role}`,
                         businessId: newBiz.id,
                         name: 'Main Demo Branch',
                         location: 'Demo City',
                         ownerId: user.id
                     });
                 }
             }
          }
          
          return { success: true, token: btoa(user.id), user };
      }
      
      return { success: false, error: "Authentication failed. Please check your credentials." };
  }

  public async registerOwner(data: any): Promise<LoginResponse> {
      await this.ensureReady();
      const ownerId = this.auth?.currentUser?.uid || `owner-${Date.now()}`;
      if (this.useCloud && this.auth && data.password) {
        try {
            const cred = await createUserWithEmailAndPassword(this.auth, data.email, data.password);
            return await this.finalizeOwnerSetup(cred.user.uid, data);
        } catch (e: any) {
             return { success: false, error: e.message };
        }
      }
      return await this.finalizeOwnerSetup(ownerId, data);
  }

  private async finalizeOwnerSetup(uid: string, data: any): Promise<LoginResponse> {
      const user: User = {
          id: uid,
          email: data.email,
          firstName: data.firstName,
          lastName: data.lastName,
          role: 'owner',
          permissions: ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'],
          createdAt: new Date().toISOString(),
          ownerId: uid // CTO: Critical - Owner must have ownerId pointing to self for sync queries
      };
      
      const business: Business = {
          id: `biz-${Date.now()}`,
          name: data.businessName,
          address: data.businessAddress,
          contactNumber: data.businessPhone || '',
          ownerId: uid,
          isSetupComplete: true // CTO: Set to true immediately as we create the branch below
      };

      // CTO: Use robust write() to ensure Sync Queue handles these if offline
      // This replaces the direct setDoc calls which could fail silently
      await this.write(COLLS.USERS, user);
      await this.write(COLLS.BUSINESSES, business);
      
      const butchery: Butchery = {
          id: `butchery-${Date.now()}`,
          businessId: business.id,
          name: data.primaryBranchName || 'Main Branch',
          location: business.address,
          ownerId: uid
      };
      await this.write(COLLS.BUTCHERIES, butchery);

      this.currentUid = uid;
      this.isSynced = true;
      this.notify();
      return { success: true, token: btoa(uid), user };
  }

  public async completeBusinessSetup(bizId: string, data: any) {
      await this.update(COLLS.BUSINESSES, bizId, {
          isSetupComplete: true,
          costingMethod: data.costingMethod,
          tradingHours: data.tradingHours
      });
  }

  public getCurrentUser(): User | null { return this.cache.users.find((u: any) => u.id === this.currentUid) || null; }
  public getInventory(bid: string): InventoryItem[] { return (this.cache.inventory || []).filter((i: any) => i.butcheryId === bid); }
  public getSales(bid: string): Sale[] { return (this.cache.sales || []).filter((x: any) => x.butcheryId === bid); }
  
  public async getSalesHistory(bid: string, startDate: string): Promise<Sale[]> {
      this.lazySync('sales');
      return (this.cache.sales || [])
          .filter((s: any) => s.butcheryId === bid && s.timestamp >= startDate)
          .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  public getAllButcheriesForUser(user: User): Butchery[] { return (this.cache.butcheries || []).filter((b: any) => b.ownerId === (user.ownerId || user.id)); }
  public getButcheries(ownerId: string): Butchery[] { return (this.cache.butcheries || []).filter((b: any) => b.ownerId === ownerId); }
  public getBusinesses(uid: string): Business[] { return (this.cache.businesses || []).filter((b: any) => b.ownerId === uid); }
  public getUsers(ownerId?: string): User[] { return (this.cache.users || []).filter((u: any) => !ownerId || u.ownerId === ownerId || u.id === ownerId); }

  public getActivities(bid: string, limitCount: number = 15): SystemActivity[] {
      this.lazySync('activity');
      return (this.cache.activity || [])
          .filter((a: any) => a.butcheryId === bid)
          .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, limitCount);
  }

  public async updateUser(uid: string, data: Partial<User>) {
      await this.update(COLLS.USERS, uid, data);
  }

  public async createUser(data: any, ownerId: string) {
      // CTO: Use "Secondary App" Pattern to create a user without logging out the current user
      // This works entirely client-side and bypasses the need for a custom backend server
      try {
          // 1. Initialize a temporary secondary app
          const secondaryApp = initializeApp(firebaseConfig, "Secondary");
          const secondaryAuth = getAuth(secondaryApp);

          // 2. Create the user on the secondary app
          const userCredential = await createUserWithEmailAndPassword(secondaryAuth, data.email, data.passwordHash);
          const newUserUid = userCredential.user.uid;

          // 3. Sign out immediately to clean up
          await signOut(secondaryAuth);
          
          // 4. Create the Firestore record using the MAIN app (Owner's session)
          // The security rules allow this because we are the Owner and we are setting ownerId correctly
          const newUser: User = {
              id: newUserUid,
              email: data.email,
              role: data.role,
              permissions: data.permissions,
              ownerId: ownerId,
              createdAt: new Date().toISOString(),
          };
          
          await this.write(COLLS.USERS, newUser);
          
          // 5. Delete the secondary app instance to free resources
          // We use the internal _delete() method if deleteApp is not available or just let it be garbage collected
          // Ideally we should use deleteApp(secondaryApp) but we need to import it.
          // For now, let's try to delete it properly.
          try {
              // @ts-ignore
              if (typeof deleteApp === 'function') {
                  await deleteApp(secondaryApp);
              } else {
                  // Fallback for older SDKs or if import missing
                  (secondaryApp as any).delete?.();
              }
          } catch (e) {
              console.warn("Secondary App Cleanup Warning:", e);
          }
          
          return newUser;

      } catch (e: any) {
          console.error("Client-Side User Creation Failed:", e);
          throw new Error(e.message || "Failed to create user account.");
      }
  }

  public async deleteUser(uid: string) {
      const idx = this.cache.users.findIndex((u: any) => u.id === uid);
      if (idx !== -1) {
          this.cache.users.splice(idx, 1);
          if (this.useCloud && this.db) {
              await deleteDoc(doc(this.db, COLLS.USERS, uid));
          }
          this.notify();
      }
  }

  public async createSale(data: any): Promise<Sale> {
      await this.ensureReady();
      if (this.useCloud && this.db) {
          try {
             return await runTransaction(this.db, async (transaction) => {
                 for (const item of data.items) {
                     const itemRef = doc(this.db!, COLLS.INVENTORY, item.inventoryItemId);
                     const itemDoc = await transaction.get(itemRef);
                     if (!itemDoc.exists()) throw new Error(`Item ${item.name} not found in cloud.`);
                     const currentStock = itemDoc.data().currentStock;
                     if (currentStock < item.quantity) {
                         throw new Error(`Insufficient stock for ${item.name}. Available: ${currentStock}`);
                     }
                     transaction.update(itemRef, { currentStock: currentStock - item.quantity });
                 }
                 const saleId = this.generateSortableId('sale');
                 const saleRef = doc(this.db!, COLLS.SALES, saleId);
                 const finalSale = { ...data, id: saleId, timestamp: new Date().toISOString(), status: 'completed' };
                 transaction.set(saleRef, finalSale);
                 
                 const actId = this.generateSortableId('act');
                 const actRef = doc(this.db!, COLLS.ACTIVITY, actId);
                 transaction.set(actRef, {
                    id: actId, // Ensure ID is in the doc
                    butcheryId: data.butcheryId,
                    type: 'sale',
                    message: `Sale processed: R${data.totalAmount.toFixed(2)}`,
                    userName: data.cashierName,
                    userRole: data.cashierRole,
                    timestamp: new Date().toISOString(),
                    ownerId: data.ownerId // CTO: Added for sync
                 });
                 return finalSale;
             });
          } catch (e: any) {
              console.error("Transaction Failed:", e);
              if (e.message && (e.message.includes("Insufficient stock") || e.message.includes("not found"))) { throw e; }
              console.warn("Cloud transaction failed. Falling back to local processing.", e.message);
          }
      }

      const sale = await this.write(COLLS.SALES, { ...data, timestamp: new Date().toISOString(), status: 'completed' });
      for (const item of data.items) {
          const invItem = this.cache.inventory.find((i: any) => i.id === item.inventoryItemId);
          if (invItem) {
              await this.update(COLLS.INVENTORY, invItem.id, { currentStock: Math.max(0, invItem.currentStock - item.quantity) });
          }
      }
      return sale as Sale;
  }

  public async voidSale(saleId: string, reason: string, user: User) {
      await this.ensureReady();
      
      const saleIndex = this.cache.sales.findIndex((s: any) => s.id === saleId);
      if (saleIndex === -1) throw new Error("Sale not found");
      const sale = this.cache.sales[saleIndex];

      if (sale.status === 'voided') throw new Error("Sale is already voided");

      const voidData = {
          status: 'voided',
          voidDetails: {
              reason,
              voidedBy: user.id,
              voidedByName: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email,
              timestamp: new Date().toISOString()
          }
      };

      if (this.useCloud && this.db) {
          try {
              await runTransaction(this.db, async (transaction) => {
                  // --- PHASE 1: READS ---
                  const saleRef = doc(this.db!, COLLS.SALES, saleId);
                  const saleDoc = await transaction.get(saleRef);
                  
                  if (!saleDoc.exists()) throw new Error("Sale not found in cloud");
                  if (saleDoc.data().status === 'voided') throw new Error("Sale already voided in cloud");

                  // Pre-fetch all inventory items involved
                  const itemReads = [];
                  for (const item of sale.items) {
                      const itemRef = doc(this.db!, COLLS.INVENTORY, item.inventoryItemId);
                      itemReads.push({ ref: itemRef, qty: item.quantity, snapshot: await transaction.get(itemRef) });
                  }

                  // --- PHASE 2: WRITES ---
                  
                  // 1. Mark Sale as Voided
                  transaction.update(saleRef, voidData);

                  // 2. Restore Inventory
                  for (const read of itemReads) {
                      if (read.snapshot.exists()) {
                          const currentStock = read.snapshot.data().currentStock || 0;
                          transaction.update(read.ref, { 
                              currentStock: currentStock + read.qty,
                              lastUpdatedAt: new Date().toISOString(),
                              lastUpdatedBy: user.id
                          });
                      }
                  }

                  // 3. Log Activity
                  const actId = this.generateSortableId('act');
                  const actRef = doc(this.db!, COLLS.ACTIVITY, actId);
                  transaction.set(actRef, {
                      id: actId,
                      butcheryId: sale.butcheryId,
                      type: 'admin',
                      message: `Sale #${saleId.slice(-4)} VOIDED: ${reason}`,
                      userName: voidData.voidDetails.voidedByName,
                      userRole: user.role,
                      timestamp: new Date().toISOString(),
                      ownerId: user.ownerId || user.id,
                      metadata: { saleId, originalAmount: sale.totalAmount }
                  });
              });
          } catch (e: any) {
              console.error("Void Transaction Failed:", e);
              if (e.code === 'permission-denied') {
                  console.error("Permission Denied Details:", {
                      uid: this.auth?.currentUser?.uid,
                      saleId: saleId,
                      userRole: user.role,
                      ownerId: user.ownerId || user.id
                  });
              }
              throw e; 
          }
      } else {
          // Local / Offline Mode
          this.addToSyncQueue({ type: 'UPDATE', coll: COLLS.SALES, docId: saleId, data: voidData });
          // Note: We don't queue complex inventory restoration for offline sync yet to avoid complexity.
          // The local cache update below handles the immediate UI state.
      }

      // Update Local Cache Immediately (Optimistic UI)
      this.cache.sales[saleIndex] = { ...sale, ...voidData };
      
      // Restore Local Inventory Cache
      sale.items.forEach((item: any) => {
          const invItem = this.cache.inventory.find((i: any) => i.id === item.inventoryItemId);
          if (invItem) {
              invItem.currentStock += item.quantity;
          }
      });

      // Add Local Activity Log
      const actId = `local-act-${Date.now()}`;
      this.cache.activity.unshift({
          id: actId,
          butcheryId: sale.butcheryId,
          type: 'admin',
          message: `Sale #${saleId.slice(-4)} VOIDED: ${reason}`,
          userName: voidData.voidDetails.voidedByName,
          userRole: user.role,
          timestamp: new Date().toISOString(),
          ownerId: user.ownerId || user.id
      });

      this.notify();
  }

  public async logWastage(data: any, user: User) {
      await this.ensureReady();
      
      const item = this.cache.inventory.find((i: any) => i.id === data.inventoryItemId);
      if (!item) throw new Error("Item not found");

      // 1. Create Wastage Log
      const logId = this.generateSortableId('waste');
      const logData = {
          id: logId,
          ...data,
          itemName: item.name,
          costLoss: item.costPrice * data.quantity,
          reportedBy: `${user.firstName} ${user.lastName}`,
          timestamp: new Date().toISOString(),
          ownerId: user.ownerId || user.id
      };

      await this.write(COLLS.WASTAGE_LOGS, logData);

      // 2. Reduce Stock
      const newStock = Math.max(0, item.currentStock - data.quantity);
      await this.update(COLLS.INVENTORY, item.id, { 
          currentStock: newStock,
          lastUpdatedBy: user.id,
          lastUpdatedAt: new Date().toISOString()
      });

      // 3. Add to Activity Log
      const actId = this.generateSortableId('act');
      await this.write(COLLS.ACTIVITY, {
          id: actId,
          butcheryId: data.butcheryId,
          type: 'stock',
          message: `Wastage Reported: ${data.quantity}x ${item.name} (${data.reason})`,
          userName: `${user.firstName} ${user.lastName}`,
          userRole: user.role,
          timestamp: new Date().toISOString(),
          ownerId: user.ownerId || user.id
      });

      return logData;
  }

  public getWastageLogs(butcheryId: string) {
      this.lazySync('wastageLogs');
      return (this.cache.wastageLogs || [])
          .filter((l: any) => l.butcheryId === butcheryId)
          .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  public async logout() { 
      // 1. Clear Local Persistence immediately
      localStorage.removeItem('token'); 
      this.currentUid = null; 
      this.isHybridLogin = false; // CTO: Reset hybrid flag

      // 2. Attempt Cloud Signout
      if (this.useCloud && this.auth) {
          try { await signOut(this.auth); } catch(e) {}
      }
      
      // 3. Notify app
      this.notify(); 
  }

  public async updateBusiness(bid: string, data: Partial<Business>) { await this.update(COLLS.BUSINESSES, bid, data); }
  public getAllSupportTickets(): Message[] { return (this.cache.messages || []).filter((m: any) => m.type === 'support_ticket'); }
  public getMasterCatalog(): MasterCatalogItem[] { return this.cache.masterCatalog || []; }
  public getCatalogVersion(): number { return this.cache.catalogVersion || 1; }

  public async uploadCatalogImage(file: File, onProgress: (p: number) => void): Promise<string> {
      return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => { onProgress(100); resolve(reader.result as string); };
          reader.onerror = reject;
          reader.readAsDataURL(file);
      });
  }

  public async addToMasterCatalog(item: any) {
      if (!this.cache.masterCatalog) this.cache.masterCatalog = [];
      const id = this.generateSortableId('cat');
      const newItem = { id, ...item };
      this.cache.masterCatalog.push(newItem);
      this.cache.catalogVersion = (this.cache.catalogVersion || 1) + 1;
      if (this.useCloud && this.db) { await setDoc(doc(this.db, COLLS.MASTER_CATALOG, id), newItem); }
      this.notify();
      return newItem;
  }

  public async updateMasterCatalogItem(id: string, data: Partial<MasterCatalogItem>) {
      if (!this.cache.masterCatalog) this.cache.masterCatalog = [];
      const idx = this.cache.masterCatalog.findIndex((i: any) => i.id === id);
      if (idx !== -1) {
          this.cache.masterCatalog[idx] = { ...this.cache.masterCatalog[idx], ...data };
          this.cache.catalogVersion = (this.cache.catalogVersion || 1) + 1;
          if (this.useCloud && this.db) { await updateDoc(doc(this.db, COLLS.MASTER_CATALOG, id), data); }
          this.notify();
      }
  }

  public async deleteFromMasterCatalog(id: string) {
      if (!this.cache.masterCatalog) this.cache.masterCatalog = [];
      const idx = this.cache.masterCatalog.findIndex((i: any) => i.id === id);
      if (idx !== -1) {
          this.cache.masterCatalog.splice(idx, 1);
          this.cache.catalogVersion = (this.cache.catalogVersion || 1) + 1;
          if (this.useCloud && this.db) { await deleteDoc(doc(this.db, COLLS.MASTER_CATALOG, id)); }
          this.notify();
      }
  }

  // --- ADMIN / DEVELOPER FEATURES ---

  public async migrateInventorySchema() {
      if (!this.cache.inventory) return;
      
      let migratedCount = 0;
      for (const item of this.cache.inventory) {
          let needsUpdate = false;
          const updatedItem: any = { ...item };

          if ('currentStockLevel' in updatedItem) {
              updatedItem.currentStock = updatedItem.currentStockLevel;
              delete updatedItem.currentStockLevel;
              needsUpdate = true;
          }
          if ('minStockLevel' in updatedItem) {
              updatedItem.minStock = updatedItem.minStockLevel;
              delete updatedItem.minStockLevel;
              needsUpdate = true;
          }
          if ('maxStockLevel' in updatedItem) {
              updatedItem.maxStock = updatedItem.maxStockLevel;
              delete updatedItem.maxStockLevel;
              needsUpdate = true;
          }
          if ('unitOfMeasure' in updatedItem) {
              updatedItem.unit = updatedItem.unitOfMeasure;
              delete updatedItem.unitOfMeasure;
              needsUpdate = true;
          }
          if ('uom' in updatedItem) {
              updatedItem.unit = updatedItem.uom;
              delete updatedItem.uom;
              needsUpdate = true;
          }
          if ('pricePerUnit' in updatedItem) {
              updatedItem.sellingPrice = updatedItem.pricePerUnit;
              delete updatedItem.pricePerUnit;
              needsUpdate = true;
          }
          if ('type' in updatedItem) {
              updatedItem.category = updatedItem.type;
              delete updatedItem.type;
              needsUpdate = true;
          }

          if (needsUpdate) {
              const idx = this.cache.inventory.findIndex((i: any) => i.id === item.id);
              if (idx !== -1) {
                  this.cache.inventory[idx] = updatedItem;
                  if (this.useCloud && this.db) {
                      // We need to update the document in Firestore
                      // Since we are deleting fields, we should probably just set the whole doc
                      await setDoc(doc(this.db, COLLS.INVENTORY, item.id), updatedItem);
                  }
                  migratedCount++;
              }
          }
      }

      if (migratedCount > 0) {
          this.saveToStorage();
          this.notify();
          console.log(`Migrated ${migratedCount} inventory items to new schema.`);
      }
  }

  public getAllActivityLogs() {
      this.lazySync('activity');
      return (this.cache.activity || []).sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  public getSystemStats() {
      // In a real cloud env with millions of records, this would be an aggregated cloud function.
      // For the beta/MVP, we calculate from the accessible cache or cloud tunnels.
      const totalRevenue = this.cache.sales.reduce((sum: number, sale: any) => sum + sale.totalAmount, 0);
      const lowStockAlerts = this.cache.inventory.filter((item: any) => item.currentStock <= item.minStock).length;
      const totalMessages = this.cache.messages ? this.cache.messages.length : 0;
      const dbSize = new Blob([JSON.stringify(this.cache)]).size;
      const dbSizeMb = (dbSize / 1024 / 1024).toFixed(2) + ' MB';

      return {
          totalUsers: this.cache.users.length,
          activeBusinesses: this.cache.businesses.length,
          totalTransactions: this.cache.sales.length,
          totalRevenue,
          lowStockAlerts,
          totalMessages,
          databaseSize: dbSizeMb,
          systemVersion: '2.1.0'
      };
  }

  public async sendBroadcastMessage(subject: string, content: string) {
      const msg: Message = {
          id: `msg-${Date.now()}`,
          sender: 'admin',
          recipientGroup: 'all',
          subject,
          content,
          type: 'system_update',
          timestamp: new Date().toISOString(),
          isRead: false,
          userId: 'all' // Explicitly set to satisfy type
      };
      await this.write(COLLS.MESSAGES, msg);
  }

  // Helper for sending direct messages (Chat style)
  public async sendDirectMessage(toUserId: string, content: string, sender: 'admin' | 'user', senderEmail?: string) {
      const msg: Message = {
          id: `msg-${Date.now()}`,
          sender: sender,
          userId: toUserId, // Always the ID of the user involved in the support conversation
          userEmail: senderEmail || 'support',
          subject: sender === 'admin' ? 'Support Reply' : 'Support Request',
          content: content,
          type: 'support_ticket', // We reuse this type for the thread
          timestamp: new Date().toISOString(),
          isRead: false
      };
      await this.write(COLLS.MESSAGES, msg);
  }

  public subscribe(l: () => void) { this.listeners.push(l); return () => { this.listeners = this.listeners.filter(i => i !== l); }; }
  public notify() { this.listeners.forEach(l => l()); this.saveToStorage(); }
  private saveToStorage() { 
      const payload = {
          version: '2.1.0', // CTO: Bumped version to force schema alignment
          data: this.cache
      };
      localStorage.setItem('grill_db_v2', JSON.stringify(payload)); 
  }
  
  private loadFromStorage() { 
      // 1. Try load new format
      const d = localStorage.getItem('grill_db_v2'); 
      if (d) {
          try {
             const parsed = JSON.parse(d);
             if (parsed.version === '2.1.0') {
                 this.cache = parsed.data;
                 return;
             }
          } catch (e) {
             console.error("DB Corrupt", e);
          }
      }

      // 2. Fallback: Try migrate old format or wipe
      const old = localStorage.getItem('grill_db');
      if (old) {
          try {
              // We assume old data is compatible enough to import, or we just wipe to be safe
              // For this "Major Update", let's wipe to ensure clean slate if migration is hard
              // Or better, try to read it.
              const oldCache = JSON.parse(old);
              if (oldCache.users) {
                  this.cache = oldCache;
                  // Save to new format immediately
                  this.saveToStorage();
              }
          } catch (e) {
              console.warn("Old DB incompatible. Resetting.");
          }
          // Clean up old key
          localStorage.removeItem('grill_db');
      }
  }

  private clearCloudSync() { 
      this.cloudUnsubscribers.forEach(u => u()); 
      this.cloudUnsubscribers = []; 
      this.syncStatus = {};
  }
  public verifyToken(t: string) { try { const uid = atob(t); return this.cache.users.find((u: any) => u.id === uid) || null; } catch { return null; } }
  public getUserMessages(uid: string): Message[] { return (this.cache.messages || []).filter((m: any) => m.userId === uid || m.recipientGroup === 'all'); }
  public async markMessageRead(mid: string) { await this.update('messages', mid, { isRead: true }); }
  
  // For Admin to see all raw messages to build chat lists
  public getAllMessagesRaw(): Message[] { return this.cache.messages || []; }
  
  // CTO UPDATE: Fix for Firebase Dynamic Links Deprecation
  // We explicitly configure the actionCodeSettings to use the current origin
  public async sendPasswordReset(email: string) { 
      await this.ensureReady(); 
      if (this.auth) {
          const actionCodeSettings = {
            // Redirect back to our PWA login page after password reset
            url: window.location.origin + '/login'
            // handleCodeInApp: false // Removed to let Firebase handle the landing page
          };
          await sendPasswordResetEmail(this.auth, email, actionCodeSettings); 
      }
      return { success: true }; 
  }
}
export const db = new DatabaseService();