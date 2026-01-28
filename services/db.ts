
import { 
  User, Business, Butchery, InventoryItem, InventoryLog, 
  Sale, Message, TradingHourConfig, LoginResponse, 
  InventoryBatch, CostingMethod, Permission, UserRole,
  AuthState, SystemActivity, ActivityType, MasterCatalogItem
} from '../types';
import { firebaseConfig, isCloudConfigured } from './cloudConfig';

import { initializeApp, FirebaseApp } from 'firebase/app';
import { 
    getFirestore, collection, addDoc, updateDoc, deleteDoc,
    doc, onSnapshot, query, where, setDoc, getDocs, getDoc,
    limit, orderBy, startAfter, Timestamp, serverTimestamp,
    Firestore
} from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail, onAuthStateChanged, Auth } from 'firebase/auth';
import { getStorage, ref, uploadBytesResumable, getDownloadURL, FirebaseStorage } from 'firebase/storage';

const COLLS = {
    USERS: 'users',
    BUSINESSES: 'businesses',
    BUTCHERIES: 'butcheries',
    INVENTORY: 'inventory',
    SALES: 'sales',
    LOGS: 'logs',
    MESSAGES: 'messages',
    ACTIVITY: 'activity',
    MASTER_CATALOG: 'master_catalog',
    METADATA: 'system_metadata'
};

class DatabaseService {
  private cache: any = {
    users: [], businesses: [], butcheries: [], inventory: [],
    logs: [], sales: [], messages: [], activity: [], master_catalog: [],
    catalog_version: 0
  };

  private listeners: (() => void)[] = [];
  private cloudUnsubscribers: (() => void)[] = [];
  private profileUnsub: (() => void) | null = null;
  public useCloud = false; 
  private app: FirebaseApp | null = null;
  private db: Firestore | null = null;
  private auth: Auth | null = null;
  private storage: FirebaseStorage | null = null;
  private currentUid: string | null = null;
  
  private initPromise: Promise<void> | null = null;
  public isSynced = false;
  public isCloudActive = false;

  constructor() {}

  /**
   * CTO FIX: Ensure initialization only happens once and returns a shared promise.
   */
  public async init() {
    if (this.initPromise) return this.initPromise;
    
    this.initPromise = (async () => {
        this.loadFromStorage(); 
        if (isCloudConfigured()) {
            try {
                this.app = initializeApp(firebaseConfig);
                this.db = getFirestore(this.app);
                this.auth = getAuth(this.app);
                this.storage = getStorage(this.app);
                this.useCloud = true;

                onAuthStateChanged(this.auth, (user) => {
                    if (user) {
                        this.currentUid = user.uid;
                        this.isCloudActive = true;
                        this.syncProfileAndInfra(user.uid);
                        this.checkCatalogVersion();
                    } else {
                        this.currentUid = null;
                        this.isCloudActive = false;
                        this.isSynced = false;
                        this.clearCloudSync();
                        this.notify();
                    }
                });
            } catch (e) {
                console.error("[CTO] Cloud Initialization Critical Error:", e);
                this.useCloud = false;
            }
        }
    })();

    return this.initPromise;
  }

  /**
   * SAFETY GUARD: Ensures Firestore/Storage are alive before we try to use them.
   */
  private async ensureReady() {
      if (!this.useCloud) throw new Error("Cloud features disabled.");
      if (!this.initPromise) await this.init();
      await this.initPromise;
      if (!this.db) throw new Error("Firestore instance not initialized.");
      if (!this.auth) throw new Error("Auth service not available.");
  }

  private async checkCatalogVersion() {
      try {
          await this.ensureReady();
          const metaRef = doc(this.db!, COLLS.METADATA, 'master_catalog_meta');
          const metaSnap = await getDoc(metaRef);
          
          if (metaSnap.exists()) {
              const cloudVersion = metaSnap.data().version || 0;
              if (cloudVersion > (this.cache.catalog_version || 0)) {
                  await this.refreshCatalog(cloudVersion);
              }
          } else if (this.getCurrentUser()?.role === 'developer') {
                await setDoc(metaRef, { version: 1, last_updated: serverTimestamp() });
                await this.refreshCatalog(1);
          }
      } catch (e) { console.error("Catalog Version Check Failed:", e); }
  }

  private async refreshCatalog(newVersion: number) {
      try {
          await this.ensureReady();
          const snap = await getDocs(collection(this.db!, COLLS.MASTER_CATALOG));
          this.cache.master_catalog = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          this.cache.catalog_version = newVersion;
          this.saveToStorage();
          this.notify();
      } catch (e) { console.error("Catalog Fetch Error:", e); }
  }

  private async bumpCatalogVersion() {
      await this.ensureReady();
      const nextVersion = (this.cache.catalog_version || 0) + 1;
      const metaRef = doc(this.db!, COLLS.METADATA, 'master_catalog_meta');
      await updateDoc(metaRef, { version: nextVersion, last_updated: serverTimestamp() });
      this.cache.catalog_version = nextVersion;
      this.saveToStorage();
  }

  private async syncProfileAndInfra(uid: string) {
      await this.ensureReady();
      if (this.profileUnsub) this.profileUnsub();
      this.profileUnsub = onSnapshot(doc(this.db!, COLLS.USERS, uid), (snap) => {
          if (snap.exists()) {
              const uData = snap.data() as User;
              this.updateLocalCache('users', { id: uid, ...uData });
              this.setupCloudTunnels(uData.ownerId || uid);
          }
      });
  }

  private async setupCloudTunnels(ownerId: string) {
      await this.ensureReady();
      this.clearCloudSync();
      const configs = [
          { coll: COLLS.BUTCHERIES, key: 'butcheries', q: query(collection(this.db!, COLLS.BUTCHERIES), where('ownerId', '==', ownerId)) },
          { coll: COLLS.INVENTORY, key: 'inventory', q: query(collection(this.db!, COLLS.INVENTORY), where('ownerId', '==', ownerId)) },
          { coll: COLLS.SALES, key: 'sales', q: query(collection(this.db!, COLLS.SALES), where('ownerId', '==', ownerId), orderBy('timestamp', 'desc'), limit(50)) },
          { coll: COLLS.ACTIVITY, key: 'activity', q: query(collection(this.db!, COLLS.ACTIVITY), where('ownerId', '==', ownerId), orderBy('timestamp', 'desc'), limit(20)) }
      ];
      configs.forEach(({ key, q }) => {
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
      await this.ensureReady();
      const docRef = await addDoc(collection(this.db!, coll), data);
      return { id: docRef.id, ...data };
  }

  public async update(coll: string, id: string, data: any) {
      await this.ensureReady();
      await updateDoc(doc(this.db!, coll, id), data);
      const idx = this.cache[coll]?.findIndex((i:any)=>i.id===id);
      if (idx !== -1) {
          this.cache[coll][idx] = { ...this.cache[coll][idx], ...data };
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
      await this.ensureReady();
      const cred = await signInWithEmailAndPassword(this.auth!, email, pass);
      this.currentUid = cred.user.uid;
      return { success: true, token: btoa(cred.user.uid) };
  }

  public async getSalesHistory(bid: string, startIso: string): Promise<Sale[]> {
      await this.ensureReady();
      const q = query(collection(this.db!, COLLS.SALES), where('butcheryId', '==', bid), where('timestamp', '>=', startIso), orderBy('timestamp', 'desc'));
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() } as Sale));
  }

  public getCurrentUser(): User | null { return this.cache.users.find((u: any) => u.id === this.currentUid) || null; }
  public getMasterCatalog(): MasterCatalogItem[] { return this.cache.master_catalog || []; }
  public getCatalogVersion(): number { return this.cache.catalog_version || 0; }
  public getInventory(bid: string): InventoryItem[] { return (this.cache.inventory || []).filter((i: any) => i.butcheryId === bid); }
  public getSales(bid: string): Sale[] { return (this.cache.sales || []).filter((x: any) => x.butcheryId === bid); }
  public getAllButcheriesForUser(user: User): Butchery[] { return (this.cache.butcheries || []).filter((b: any) => b.ownerId === (user.ownerId || user.id)); }
  public getBusinesses(uid: string): Business[] { return (this.cache.businesses || []).filter((b: any) => b.ownerId === uid); }
  public getUsers(ownerId?: string): User[] { return (this.cache.users || []).filter((u: any) => !ownerId || u.ownerId === ownerId || u.id === ownerId); }
  public getActivities(bid: string, limitCount?: number) { return (this.cache.activity || []).filter((a: any) => a.butcheryId === bid).slice(0, limitCount); }

  public async registerOwner(data: any): Promise<LoginResponse> {
      await this.ensureReady();
      const cred = await createUserWithEmailAndPassword(this.auth!, data.email, data.password);
      const user: User = { id: cred.user.uid, email: data.email, role: 'owner', permissions: ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'], createdAt: new Date().toISOString(), firstName: data.firstName, lastName: data.lastName };
      const business: Business = { id: `biz-${Date.now()}`, name: data.businessName, address: data.businessAddress, ownerId: cred.user.uid, contactNumber: data.businessPhone || '', isSetupComplete: true };
      await setDoc(doc(this.db!, COLLS.USERS, cred.user.uid), user);
      await addDoc(collection(this.db!, COLLS.BUSINESSES), business);
      await addDoc(collection(this.db!, COLLS.BUTCHERIES), { businessId: business.id, name: data.primaryBranchName || 'Main Branch', location: data.businessAddress, ownerId: cred.user.uid });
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
      await this.write(COLLS.ACTIVITY, { butcheryId: data.butcheryId, ownerId: this.getCurrentUser()?.ownerId || this.currentUid, type: 'sale', message: `Sale of R${data.totalAmount.toFixed(2)} processed`, userName: data.cashierName || 'Staff', userRole: data.cashierRole || 'cashier', timestamp: new Date().toISOString() });
      return sale as Sale;
  }

  public async addToMasterCatalog(data: any) {
      const result = await this.write(COLLS.MASTER_CATALOG, data);
      await this.bumpCatalogVersion();
      return result;
  }

  public async deleteFromMasterCatalog(id: string) {
      await this.ensureReady();
      await deleteDoc(doc(this.db!, COLLS.MASTER_CATALOG, id));
      await this.bumpCatalogVersion();
      this.cache.master_catalog = this.cache.master_catalog.filter((i: any) => i.id !== id);
      this.notify();
  }

  public async uploadCatalogImage(file: File, onProgress: (p: number) => void): Promise<string> {
      await this.ensureReady();
      const storageRef = ref(this.storage!, `catalog/${Date.now()}_${file.name}`);
      const uploadTask = uploadBytesResumable(storageRef, file);
      return new Promise((resolve, reject) => {
          uploadTask.on('state_changed', 
              (snap) => onProgress((snap.bytesTransferred / snap.totalBytes) * 100), 
              (err) => reject(err), 
              async () => resolve(await getDownloadURL(uploadTask.snapshot.ref))
          );
      });
  }

  public async logout() { 
      if (this.useCloud && this.auth) await signOut(this.auth); 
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
  public async addInventoryItem(data: any, user: User) { return this.write(COLLS.INVENTORY, { ...data, ownerId: user.ownerId || user.id }); }
  public async deleteUser(id: string) { await this.ensureReady(); await deleteDoc(doc(this.db!, COLLS.USERS, id)); }
  public async createUser(data: any, ownerId: string) { return this.write(COLLS.USERS, { ...data, ownerId, createdAt: new Date().toISOString() }); }
  public getUserMessages(uid: string): Message[] { return (this.cache.messages || []).filter((m: any) => m.userId === uid || m.recipientGroup === 'all'); }
  public async markMessageRead(mid: string) { await this.update('messages', mid, { isRead: true }); }
  public async sendPasswordReset(email: string) { await this.ensureReady(); await sendPasswordResetEmail(this.auth!, email); return { success: true }; }
  public async completeBusinessSetup(bizId: string, data: { costingMethod: CostingMethod, tradingHours: TradingHourConfig[] }) { await this.update('businesses', bizId, { isSetupComplete: true, costingMethod: data.costingMethod, tradingHours: data.tradingHours }); }
  public getTradingStatus(bid: string) { const butchery = this.cache.butcheries.find((b: any) => b.id === bid); return { status: butchery ? 'open' : 'closed' }; }
  public async updateUser(uid: string, data: any) { await this.update('users', uid, data); }
  public async updateBusiness(bid: string, data: any) { await this.update('businesses', bid, data); }
  public getAllSupportTickets(): Message[] { return (this.cache.messages || []).filter((m: any) => m.type === 'support_ticket'); }
}
export const db = new DatabaseService();
