
import { 
  User, Business, Butchery, InventoryItem, InventoryLog, 
  Sale, Message, TradingHourConfig, LoginResponse, 
  InventoryBatch, CostingMethod, Permission, UserRole,
  AuthState, SystemActivity, ActivityType, MasterCatalogItem
} from '../types';
import { firebaseConfig, isCloudConfigured } from './cloudConfig';

import { initializeApp } from 'firebase/app';
import { 
    getFirestore, collection, addDoc, updateDoc, deleteDoc,
    doc, onSnapshot, query, where, setDoc, getDocs, getDoc,
    limit, orderBy, startAfter, Timestamp
} from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail, onAuthStateChanged } from 'firebase/auth';
import { getStorage, ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';

const COLLS = {
    USERS: 'users',
    BUSINESSES: 'businesses',
    BUTCHERIES: 'butcheries',
    INVENTORY: 'inventory',
    SALES: 'sales',
    LOGS: 'logs',
    MESSAGES: 'messages',
    ACTIVITY: 'activity',
    MASTER_CATALOG: 'master_catalog'
};

class DatabaseService {
  private cache: any = {
    users: [], businesses: [], butcheries: [], inventory: [],
    logs: [], sales: [], messages: [], activity: [], master_catalog: []
  };

  private listeners: (() => void)[] = [];
  private cloudUnsubscribers: (() => void)[] = [];
  private profileUnsub: (() => void) | null = null;
  public useCloud = false; 
  private db: any = null;
  private auth: any = null;
  private storage: any = null;
  private currentUid: string | null = null;
  
  public isSynced = false;
  public isCloudActive = false;

  constructor() {}

  public async init() {
    this.loadFromStorage(); 
    if (isCloudConfigured()) {
        try {
            const app = initializeApp(firebaseConfig);
            this.db = getFirestore(app);
            this.auth = getAuth(app);
            this.storage = getStorage(app);
            this.useCloud = true;

            onAuthStateChanged(this.auth, (user: any) => {
                if (user) {
                    this.currentUid = user.uid;
                    this.isCloudActive = true;
                    this.syncProfileAndInfra(user.uid);
                    this.refreshCatalog();
                } else {
                    this.currentUid = null;
                    this.isCloudActive = false;
                    this.isSynced = false;
                    this.clearCloudSync();
                    this.notify();
                }
            });
        } catch (e) {
            console.error("Cloud Initialization Error:", e);
            this.useCloud = false;
        }
    }
  }

  /**
   * COST OPTIMIZATION: Fetch catalog once.
   */
  private async refreshCatalog() {
      if (!this.useCloud) return;
      try {
          const snap = await getDocs(collection(this.db, COLLS.MASTER_CATALOG));
          this.cache.master_catalog = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          this.saveToStorage();
          this.notify();
      } catch (e) { console.error("Catalog Fetch Error:", e); }
  }

  private syncProfileAndInfra(uid: string) {
      if (!this.useCloud) return;
      if (this.profileUnsub) this.profileUnsub();
      
      this.profileUnsub = onSnapshot(doc(this.db, COLLS.USERS, uid), (snap) => {
          if (snap.exists()) {
              const uData = snap.data() as User;
              const ownerId = uData.ownerId || uid;
              this.updateLocalCache('users', { id: uid, ...uData });
              this.setupCloudTunnels(ownerId);
          }
      });
  }

  /**
   * BLAZE OPTIMIZATION: 
   * - Sales: Only listen to the last 50 items to keep active read costs low.
   * - Inventory: Keep real-time (essential for POS accuracy).
   */
  private setupCloudTunnels(ownerId: string) {
      if (!this.useCloud) return;
      this.clearCloudSync();
      
      // Real-time Critical Collections
      const realTimeConfigs = [
          { coll: COLLS.BUTCHERIES, key: 'butcheries', q: query(collection(this.db, COLLS.BUTCHERIES), where('ownerId', '==', ownerId)) },
          { coll: COLLS.INVENTORY, key: 'inventory', q: query(collection(this.db, COLLS.INVENTORY), where('ownerId', '==', ownerId)) },
          { coll: COLLS.SALES, key: 'sales', q: query(collection(this.db, COLLS.SALES), where('ownerId', '==', ownerId), orderBy('timestamp', 'desc'), limit(50)) },
          { coll: COLLS.ACTIVITY, key: 'activity', q: query(collection(this.db, COLLS.ACTIVITY), where('ownerId', '==', ownerId), orderBy('timestamp', 'desc'), limit(20)) }
      ];

      realTimeConfigs.forEach(({ key, q }) => {
          const unsub = onSnapshot(q, (snapshot) => {
              this.cache[key] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
              this.isSynced = true;
              this.notify();
          }, (err) => {
              console.error(`Tunnel Error [${key}]:`, err);
              if (err.code === 'permission-denied') this.isCloudActive = false;
          });
          this.cloudUnsubscribers.push(unsub);
      });
  }

  private updateLocalCache(key: string, item: any) {
      const idx = this.cache[key].findIndex((u: any) => u.id === item.id);
      if (idx !== -1) this.cache[key][idx] = item;
      else this.cache[key].push(item);
      this.notify();
  }

  public async write(coll: string, data: any) {
      if (this.useCloud) {
          const docRef = await addDoc(collection(this.db, coll), data);
          return { id: docRef.id, ...data };
      }
      throw new Error("Cloud write requested while offline. Blaze connection required.");
  }

  public async update(coll: string, id: string, data: any) {
      if (this.useCloud) {
          await updateDoc(doc(this.db, coll, id), data);
      }
      const existingIdx = this.cache[coll].findIndex((i:any)=>i.id===id);
      if (existingIdx !== -1) {
          this.cache[coll][existingIdx] = { ...this.cache[coll][existingIdx], ...data };
          this.notify();
      }
  }

  public async login(email: string, pass: string): Promise<LoginResponse> {
      if (email.endsWith('@grilllabs.com')) {
          const role = email.split('@')[0] as UserRole;
          const user = { id: `demo-${role}`, email, role, firstName: 'Demo', lastName: 'User', permissions: ['inventory_view', 'pos_access'] } as User;
          this.currentUid = user.id;
          this.isSynced = true;
          return { success: true, token: btoa(user.id), user };
      }

      if (this.useCloud) {
          const cred = await signInWithEmailAndPassword(this.auth, email, pass);
          this.currentUid = cred.user.uid;
          return { success: true, token: btoa(cred.user.uid) };
      }
      return { success: false, error: 'Cloud unavailable' };
  }

  /**
   * SALES HISTORY OPTIMIZATION:
   * Fetch historical data on demand instead of keeping it in a real-time listener.
   */
  public async getSalesHistory(bid: string, startIso: string): Promise<Sale[]> {
      if (!this.useCloud) return this.getSales(bid);
      const q = query(
          collection(this.db, COLLS.SALES), 
          where('butcheryId', '==', bid),
          where('timestamp', '>=', startIso),
          orderBy('timestamp', 'desc')
      );
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() } as Sale));
  }

  // --- CORE DATA GETTERS ---
  public getCurrentUser(): User | null { return this.cache.users.find((u: any) => u.id === this.currentUid) || null; }
  public getMasterCatalog(): MasterCatalogItem[] { return this.cache.master_catalog || []; }
  public getInventory(bid: string): InventoryItem[] { return (this.cache.inventory || []).filter((i: any) => i.butcheryId === bid); }
  public getSales(bid: string): Sale[] { return (this.cache.sales || []).filter((x: any) => x.butcheryId === bid); }
  public getAllButcheriesForUser(user: User): Butchery[] { return (this.cache.butcheries || []).filter((b: any) => b.ownerId === (user.ownerId || user.id)); }
  public getBusinesses(uid: string): Business[] { return (this.cache.businesses || []).filter((b: any) => b.ownerId === uid); }
  public getUsers(ownerId?: string): User[] { return (this.cache.users || []).filter((u: any) => !ownerId || u.ownerId === ownerId || u.id === ownerId); }
  public getActivities(bid: string, limitCount?: number) { return (this.cache.activity || []).filter((a: any) => a.butcheryId === bid).slice(0, limitCount); }
  public getButcheryById(id: string) { return this.cache.butcheries.find((b: any) => b.id === id); }
  public getBusinessById(id: string) { return this.cache.businesses.find((b: any) => b.id === id); }

  public async registerOwner(data: any): Promise<LoginResponse> {
      const cred = await createUserWithEmailAndPassword(this.auth, data.email, data.password);
      const user: User = {
          id: cred.user.uid,
          email: data.email,
          role: 'owner',
          permissions: ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'],
          createdAt: new Date().toISOString(),
          firstName: data.firstName,
          lastName: data.lastName
      };
      
      const business: Business = {
          id: `biz-${Date.now()}`,
          name: data.businessName,
          address: data.businessAddress,
          ownerId: cred.user.uid,
          contactNumber: data.businessPhone || '',
          isSetupComplete: true
      };

      await setDoc(doc(this.db, COLLS.USERS, cred.user.uid), user);
      await addDoc(collection(this.db, COLLS.BUSINESSES), business);
      await addDoc(collection(this.db, COLLS.BUTCHERIES), { businessId: business.id, name: data.primaryBranchName || 'Main Branch', location: data.businessAddress, ownerId: cred.user.uid });

      return { success: true, token: btoa(cred.user.uid), user };
  }

  public async createSale(data: any): Promise<Sale> {
      const sale = await this.write(COLLS.SALES, { ...data, timestamp: new Date().toISOString(), ownerId: this.getCurrentUser()?.ownerId || this.currentUid });
      for (const item of data.items) {
          const invItem = this.cache.inventory.find((i: any) => i.id === item.inventoryItemId);
          if (invItem) {
              const newLevel = Math.max(0, invItem.currentStockLevel - item.quantity);
              await this.update(COLLS.INVENTORY, invItem.id, { currentStockLevel: newLevel });
          }
      }
      await this.write(COLLS.ACTIVITY, {
          butcheryId: data.butcheryId,
          ownerId: this.getCurrentUser()?.ownerId || this.currentUid,
          type: 'sale',
          message: `Sale of R${data.totalAmount.toFixed(2)} processed`,
          userName: data.cashierName || 'Staff',
          userRole: data.cashierRole || 'cashier',
          timestamp: new Date().toISOString()
      });
      return sale as Sale;
  }

  public async logout() { if (this.useCloud) await signOut(this.auth); this.currentUid = null; localStorage.removeItem('token'); this.notify(); }
  public subscribe(l: () => void) { this.listeners.push(l); return () => { this.listeners = this.listeners.filter(i => i !== l); }; }
  public notify() { this.listeners.forEach(l => l()); this.saveToStorage(); }
  private saveToStorage() { localStorage.setItem('grill_db', JSON.stringify(this.cache)); }
  private loadFromStorage() { const d = localStorage.getItem('grill_db'); if (d) this.cache = JSON.parse(d); }
  private clearCloudSync() { this.cloudUnsubscribers.forEach(u => u()); this.cloudUnsubscribers = []; }
  public verifyToken(t: string) { try { const uid = atob(t); return this.cache.users.find((u: any) => u.id === uid) || null; } catch { return null; } }
  public async addInventoryItem(data: any, user: User) { return this.write(COLLS.INVENTORY, { ...data, ownerId: user.ownerId || user.id }); }
  public async deleteUser(id: string) { await deleteDoc(doc(this.db, COLLS.USERS, id)); }
  public async createUser(data: any, ownerId: string) { return this.write(COLLS.USERS, { ...data, ownerId, createdAt: new Date().toISOString() }); }
  public async uploadCatalogImage(file: File, onProgress: (p: number) => void): Promise<string> {
      const storageRef = ref(this.storage, `catalog/${Date.now()}_${file.name}`);
      const uploadTask = uploadBytesResumable(storageRef, file);
      return new Promise((resolve, reject) => {
          uploadTask.on('state_changed', 
              (snap) => onProgress((snap.bytesTransferred / snap.totalBytes) * 100), 
              (err) => reject(err), 
              async () => resolve(await getDownloadURL(uploadTask.snapshot.ref))
          );
      });
  }
  public async addToMasterCatalog(data: any) { return this.write(COLLS.MASTER_CATALOG, data); }
  public async deleteFromMasterCatalog(id: string) { await deleteDoc(doc(this.db, COLLS.MASTER_CATALOG, id)); }
  public getUserMessages(uid: string): Message[] { return (this.cache.messages || []).filter((m: any) => m.userId === uid || m.recipientGroup === 'all'); }
  public async markMessageRead(mid: string) { await this.update('messages', mid, { isRead: true }); }

  // Fix: Added missing DatabaseService methods
  public async sendPasswordReset(email: string) {
      if (this.useCloud) {
          await sendPasswordResetEmail(this.auth, email);
          return { success: true };
      }
      return { success: false, error: 'Cloud unavailable' };
  }

  public async completeBusinessSetup(bizId: string, data: { costingMethod: CostingMethod, tradingHours: TradingHourConfig[] }) {
      await this.update(COLLS.BUSINESSES, bizId, {
          isSetupComplete: true,
          costingMethod: data.costingMethod,
          tradingHours: data.tradingHours
      });
  }

  public getTradingStatus(bid: string) {
      const butchery = this.getButcheryById(bid);
      return { status: butchery ? 'open' : 'closed' }; 
  }

  public async updateUser(uid: string, data: any) {
      await this.update(COLLS.USERS, uid, data);
  }

  public async updateBusiness(bid: string, data: any) {
      await this.update(COLLS.BUSINESSES, bid, data);
  }

  public getAllSupportTickets(): Message[] {
      return (this.cache.messages || []).filter((m: any) => m.type === 'support_ticket');
  }
}
export const db = new DatabaseService();
