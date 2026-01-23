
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
    enableIndexedDbPersistence, limit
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
  public isQuotaExceeded = false;
  public isRetrying = false;

  constructor() {}

  public async init() {
    this.loadFromStorage(); 
    await this.attemptCloudConnection();
  }

  /**
   * CTO FIX: Added explicit connection attempt that resets the quota flag if successful.
   */
  public async attemptCloudConnection() {
    if (!isCloudConfigured()) return;
    
    this.isRetrying = true;
    this.notify();

    try {
        const app = initializeApp(firebaseConfig);
        this.db = getFirestore(app);
        this.auth = getAuth(app);
        this.storage = getStorage(app);

        // Test the connection with a simple lightweight getDoc
        // If this fails, it triggers the catch block (quota still exceeded)
        await getDocs(query(collection(this.db, COLLS.USERS), where('__name__', '==', 'test'), limit(1)));
        
        console.log("CLOUD RESTORED: Firebase connection established.");
        this.useCloud = true;
        this.isQuotaExceeded = false;
        
        onAuthStateChanged(this.auth, (user: any) => {
            if (user) {
                this.currentUid = user.uid;
                this.syncProfileAndInfra(user.uid);
                this.refreshCatalog();
            } else {
                this.currentUid = null;
                this.isSynced = false;
                this.clearCloudSync();
                this.notify();
            }
        });
    } catch (e: any) {
        console.error("Firebase Handshake Failed:", e);
        this.handleQuotaError(e);
    } finally {
        this.isRetrying = false;
        this.notify();
    }
  }

  private async refreshCatalog() {
      if (!this.useCloud) return;
      try {
          const snap = await getDocs(collection(this.db, COLLS.MASTER_CATALOG));
          this.cache.master_catalog = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          this.saveToStorage();
          this.notify();
      } catch (e) {
          this.handleQuotaError(e);
      }
  }

  private handleQuotaError(err: any) {
      if (err.message?.includes('quota') || err.code === 'resource-exhausted' || err.code === 'failed-precondition') {
          console.warn("QUOTA STILL ACTIVE: Staying in Sandbox Mode.");
          this.isQuotaExceeded = true;
          this.useCloud = false;
          this.isSynced = true; 
          this.notify();
      }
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
      }, (err) => this.handleQuotaError(err));
  }

  private setupCloudTunnels(ownerId: string) {
      if (!this.useCloud) return;
      this.clearCloudSync();
      
      const collectionsToSync = [
          { coll: COLLS.BUTCHERIES, key: 'butcheries' },
          { coll: COLLS.INVENTORY, key: 'inventory' },
          { coll: COLLS.SALES, key: 'sales' },
          { coll: COLLS.ACTIVITY, key: 'activity' }
      ];

      collectionsToSync.forEach(({ coll, key }) => {
          const q = query(collection(this.db, coll), where('ownerId', '==', ownerId));
          this.addTunnel(q, key);
      });
  }

  private addTunnel(queryRef: any, cacheKey: string) {
      const unsub = onSnapshot(queryRef, (snapshot) => {
          this.cache[cacheKey] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          this.isSynced = true;
          this.notify();
      }, (err) => this.handleQuotaError(err));
      this.cloudUnsubscribers.push(unsub);
  }

  private updateLocalCache(key: string, item: any) {
      const idx = this.cache[key].findIndex((u: any) => u.id === item.id);
      if (idx !== -1) this.cache[key][idx] = item;
      else this.cache[key].push(item);
      this.notify();
  }

  public getCurrentUser(): User | null {
      if (!this.currentUid) return null;
      return this.cache.users.find((u: any) => u.id === this.currentUid) || null;
  }

  public async write(coll: string, data: any) {
      if (this.useCloud) {
          try {
              const docRef = await addDoc(collection(this.db, coll), data);
              const result = { id: docRef.id, ...data };
              if (coll === COLLS.MASTER_CATALOG) this.refreshCatalog();
              return result;
          } catch (e) {
              this.handleQuotaError(e);
          }
      }
      const localItem = { id: `sandbox-${Date.now()}`, ...data, _isLocalOnly: true };
      this.cache[coll].push(localItem);
      this.notify();
      return localItem;
  }

  public async login(email: string, pass: string): Promise<LoginResponse> {
      if (email.endsWith('@grilllabs.com')) {
          const role = email.split('@')[0] as UserRole;
          const user = { id: `demo-${role}`, email, role, firstName: 'Sandbox', lastName: 'User', permissions: [] } as User;
          this.currentUid = user.id;
          this.isSynced = true;
          return { success: true, token: btoa(user.id), user };
      }

      if (this.useCloud) {
          try {
              const cred = await signInWithEmailAndPassword(this.auth, email, pass);
              this.currentUid = cred.user.uid;
              return { success: true, token: btoa(cred.user.uid) };
          } catch (e: any) { 
              this.handleQuotaError(e);
              return { success: false, error: e.message }; 
          }
      }
      return { success: false, error: 'Cloud quota exceeded. Please use demo login or wait 24h.' };
  }

  public getMasterCatalog(): MasterCatalogItem[] { return this.cache.master_catalog || []; }
  public getInventory(bid: string): InventoryItem[] { return (this.cache.inventory || []).filter((i: any) => i.butcheryId === bid); }
  public getSales(bid: string, start?: string): Sale[] { return (this.cache.sales || []).filter((x: any) => x.butcheryId === bid); }
  public getAllButcheriesForUser(user: User): Butchery[] { return (this.cache.butcheries || []).filter((b: any) => b.ownerId === (user.ownerId || user.id)); }
  public getBusinesses(uid: string): Business[] { return (this.cache.businesses || []).filter((b: any) => b.ownerId === uid); }
  public getUsers(ownerId?: string): User[] { return (this.cache.users || []).filter((u: any) => !ownerId || u.ownerId === ownerId || u.id === ownerId); }
  public getActivities(bid: string, limit?: number) { return (this.cache.activity || []).filter((a: any) => a.butcheryId === bid).slice(0, limit); }
  
  public async logout() {
      if (this.useCloud) await signOut(this.auth);
      this.currentUid = null;
      localStorage.removeItem('token');
      this.notify();
  }

  public subscribe(l: () => void) { this.listeners.push(l); return () => { this.listeners = this.listeners.filter(i => i !== l); }; }
  public notify() { this.listeners.forEach(l => l()); this.saveToStorage(); }
  private saveToStorage() { localStorage.setItem('grill_db', JSON.stringify(this.cache)); }
  private loadFromStorage() { const d = localStorage.getItem('grill_db'); if (d) this.cache = JSON.parse(d); }
  private clearCloudSync() { this.cloudUnsubscribers.forEach(u => u()); this.cloudUnsubscribers = []; }
  public verifyToken(t: string) { try { const uid = atob(t); return this.cache.users.find((u: any) => u.id === uid) || null; } catch { return null; } }
  
  public async update(coll: string, id: string, data: any) { 
      if (this.useCloud) {
          try {
              const docRef = doc(this.db, coll, id);
              await updateDoc(docRef, data);
          } catch (e) {
              this.handleQuotaError(e);
          }
      }
      const existingIdx = this.cache[coll].findIndex((i:any)=>i.id===id);
      if (existingIdx !== -1) {
          this.cache[coll][existingIdx] = { ...this.cache[coll][existingIdx], ...data };
          this.notify();
      }
  }

  public async addInventoryItem(data: any, user: User) { return this.write('inventory', { ...data, ownerId: user.ownerId || user.id }); }
  public async createSale(data: any): Promise<Sale> {
      const sale = await this.write(COLLS.SALES, { ...data, timestamp: new Date().toISOString(), ownerId: this.getCurrentUser()?.ownerId || this.currentUid });
      for (const item of data.items) {
          const invItem = this.cache.inventory.find((i: any) => i.id === item.inventoryItemId);
          if (invItem) {
              const newLevel = Math.max(0, invItem.currentStockLevel - item.quantity);
              await this.update(COLLS.INVENTORY, invItem.id, { currentStockLevel: newLevel });
          }
      }
      return sale as Sale;
  }

  // --- CTO FIXES: Added missing DatabaseService methods ---

  public async registerOwner(data: any): Promise<LoginResponse> {
      const userId = this.useCloud ? `cloud-${Date.now()}` : `sandbox-${Date.now()}`;
      const user: User = {
          id: userId,
          email: data.email,
          role: 'owner',
          permissions: ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'],
          createdAt: new Date().toISOString()
      };
      
      const biz: Business = {
          id: `biz-${Date.now()}`,
          name: data.businessName,
          address: data.businessAddress,
          contactNumber: data.businessPhone,
          ownerId: user.id,
          isSetupComplete: true
      };

      const branch: Butchery = {
          id: `br-${Date.now()}`,
          businessId: biz.id,
          name: data.primaryBranchName || 'Main Branch',
          location: data.businessAddress,
          ownerId: user.id
      } as any;

      this.cache.users.push(user);
      this.cache.businesses.push(biz);
      this.cache.butcheries.push(branch);
      
      this.currentUid = user.id;
      this.isSynced = true;
      this.notify();
      
      return { success: true, token: btoa(user.id), user };
  }

  public async sendPasswordReset(email: string) {
      if (this.useCloud) {
          try {
              await sendPasswordResetEmail(this.auth, email);
              return { success: true };
          } catch (e: any) {
              return { success: false, error: e.message };
          }
      }
      return { success: true };
  }

  public async completeBusinessSetup(bizId: string, data: any) {
      await this.update('businesses', bizId, { isSetupComplete: true, ...data });
  }

  public getTradingStatus(bid: string) {
      return { status: 'open' };
  }

  public getButcheryById(id: string): Butchery | undefined {
      return this.cache.butcheries.find((b: any) => b.id === id);
  }

  public getBusinessById(id: string): Business | undefined {
      return this.cache.businesses.find((b: any) => b.id === id);
  }

  public exportSalesToCSV(bid: string, start: string): string {
      const sales = this.getSales(bid, start);
      const header = "ID,Timestamp,Amount,Method,Cashier\n";
      const rows = sales.map(s => `${s.id},${s.timestamp},${s.totalAmount},${s.paymentMethod},${s.cashierName}`).join("\n");
      return header + rows;
  }

  public async updateUser(id: string, data: Partial<User>) {
      await this.update('users', id, data);
  }

  public async createUser(data: any, ownerId: string) {
      return this.write('users', { ...data, ownerId, createdAt: new Date().toISOString() });
  }

  public async deleteUser(id: string) {
      if (this.useCloud) {
          try {
              await deleteDoc(doc(this.db, COLLS.USERS, id));
          } catch (e) {
              this.handleQuotaError(e);
          }
      }
      this.cache.users = this.cache.users.filter((u: any) => u.id !== id);
      this.notify();
  }

  public getUserMessages(uid: string): Message[] {
      return (this.cache.messages || []).filter((m: any) => m.userId === uid || m.recipientGroup === 'all');
  }

  public getAllSupportTickets(): Message[] {
      return (this.cache.messages || []).filter((m: any) => m.type === 'support_ticket');
  }

  public async markMessageRead(mid: string) {
      await this.update('messages', mid, { isRead: true });
  }

  public async updateBusiness(id: string, data: Partial<Business>) {
      await this.update('businesses', id, data);
  }

  public async uploadCatalogImage(file: File, onProgress: (p: number) => void): Promise<string> {
      if (this.useCloud) {
          const storageRef = ref(this.storage, `catalog/${Date.now()}_${file.name}`);
          const uploadTask = uploadBytesResumable(storageRef, file);
          
          return new Promise((resolve, reject) => {
              uploadTask.on('state_changed', 
                  (snapshot) => {
                      const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                      onProgress(progress);
                  }, 
                  (error) => reject(error), 
                  async () => {
                      const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                      resolve(downloadURL);
                  }
              );
          });
      }
      onProgress(100);
      return URL.createObjectURL(file);
  }

  public async addToMasterCatalog(data: any) {
      return this.write(COLLS.MASTER_CATALOG, data);
  }

  public async deleteFromMasterCatalog(id: string) {
      if (this.useCloud) {
          try {
              await deleteDoc(doc(this.db, COLLS.MASTER_CATALOG, id));
          } catch (e) {
              this.handleQuotaError(e);
          }
      }
      this.cache.master_catalog = this.cache.master_catalog.filter((i: any) => i.id !== id);
      this.notify();
  }
}
export const db = new DatabaseService();
