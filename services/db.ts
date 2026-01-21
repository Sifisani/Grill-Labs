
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
    enableIndexedDbPersistence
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
  private useCloud = false;
  private db: any = null;
  private auth: any = null;
  private storage: any = null;
  private currentUid: string | null = null;
  
  public isSynced = false;

  constructor() {}

  public async init() {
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
                    this.syncProfileAndInfra(user.uid);
                } else {
                    this.currentUid = null;
                    this.isSynced = false;
                    this.clearCloudSync();
                    this.clearCache();
                    localStorage.removeItem('token');
                    this.notify();
                }
            });
        } catch (e) {
            console.error("Firebase Init Error:", e);
            this.useCloud = false;
            this.loadFromStorage();
        }
    } else {
        this.loadFromStorage();
    }
  }

  private syncProfileAndInfra(uid: string) {
      if (this.profileUnsub) this.profileUnsub();
      
      const syncTimeout = setTimeout(() => {
          if (!this.isSynced) {
              this.isSynced = true;
              this.notify();
          }
      }, 3500);

      this.profileUnsub = onSnapshot(doc(this.db, COLLS.USERS, uid), (snap) => {
          if (snap.exists()) {
              const uData = snap.data() as User;
              const ownerId = uData.ownerId || uid;
              
              const idx = this.cache.users.findIndex((u: any) => u.id === uid);
              if (idx !== -1) this.cache.users[idx] = { id: uid, ...uData };
              else this.cache.users.push({ id: uid, ...uData });
              
              this.setupCloudTunnels(ownerId);
              this.notify();
          } else {
              this.setupCloudTunnels(uid);
          }
      }, (err) => {
          console.warn("Profile Sync Warning:", err);
          this.isSynced = true;
          this.notify();
      });
  }

  private setupCloudTunnels(ownerId: string) {
      if ((this as any)._activeOwnerId === ownerId) return;
      (this as any)._activeOwnerId = ownerId;

      this.clearCloudSync();
      
      const collectionsToSync = [
          { coll: COLLS.BUSINESSES, key: 'businesses' },
          { coll: COLLS.BUTCHERIES, key: 'butcheries' },
          { coll: COLLS.INVENTORY, key: 'inventory' },
          { coll: COLLS.SALES, key: 'sales' },
          { coll: COLLS.ACTIVITY, key: 'activity' },
          { coll: COLLS.LOGS, key: 'logs' }
      ];

      collectionsToSync.forEach(({ coll, key }) => {
          const q = query(collection(this.db, coll), where('ownerId', '==', ownerId));
          this.addTunnel(q, key);
      });

      this.addTunnel(query(collection(this.db, COLLS.MASTER_CATALOG)), 'master_catalog');
      this.addTunnel(query(collection(this.db, COLLS.USERS), where('ownerId', '==', ownerId)), 'users');
      this.addTunnel(query(collection(this.db, COLLS.MESSAGES), where('userId', '==', this.currentUid)), 'messages');
  }

  private addTunnel(queryRef: any, cacheKey: string) {
      const unsub = onSnapshot(queryRef, (snapshot) => {
          this.cache[cacheKey] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          this.isSynced = true;
          this.notify();
      }, (err) => {
          console.warn(`Tunnel Error [${cacheKey}]:`, err);
          this.isSynced = true;
          this.notify();
      });
      this.cloudUnsubscribers.push(unsub);
  }

  private clearCloudSync() {
      this.cloudUnsubscribers.forEach(u => u());
      this.cloudUnsubscribers = [];
      (this as any)._activeOwnerId = null;
      if (this.profileUnsub) {
          this.profileUnsub();
          this.profileUnsub = null;
      }
  }

  public getCurrentUser(): User | null {
      if (!this.currentUid) return null;
      return this.cache.users.find((u: any) => u.id === this.currentUid) || null;
  }

  private clearCache() {
      this.cache = { users: [], businesses: [], butcheries: [], inventory: [], logs: [], sales: [], messages: [], activity: [], master_catalog: [] };
      localStorage.removeItem('grill_db');
  }

  public async logout() {
      if (this.useCloud) await signOut(this.auth);
      this.clearCache();
      localStorage.removeItem('token');
      this.notify();
  }

  public async write(coll: string, data: any) {
      if (this.useCloud) {
          try {
              const docRef = await addDoc(collection(this.db, coll), data);
              return { id: docRef.id, ...data };
          } catch (e) {
              console.error(`Cloud Write Error [${coll}]:`, e);
              throw e;
          }
      }
      const localItem = { id: `loc-${Date.now()}`, ...data };
      this.cache[coll].push(localItem);
      this.notify();
      return localItem;
  }

  public async uploadCatalogImage(file: File, onProgress?: (p: number) => void): Promise<string> {
      if (!this.useCloud) throw new Error("Cloud storage not configured.");
      
      const storageRef = ref(this.storage, `catalog/${Date.now()}_${file.name}`);
      const uploadTask = uploadBytesResumable(storageRef, file);

      return new Promise((resolve, reject) => {
          uploadTask.on('state_changed', 
              (snapshot) => {
                  const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                  onProgress?.(progress);
              }, 
              (error) => {
                  console.error("Storage Upload Error:", error);
                  reject(error);
              }, 
              async () => {
                  const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                  resolve(downloadURL);
              }
          );
      });
  }

  public async addToMasterCatalog(item: Omit<MasterCatalogItem, 'id'>) {
      // Manual cleanup to ensure no undefined fields hit Firestore
      const cleanItem = JSON.parse(JSON.stringify({
          ...item,
          isVerified: true,
          createdAt: new Date().toISOString()
      }));
      return await this.write(COLLS.MASTER_CATALOG, cleanItem);
  }

  public async deleteFromMasterCatalog(id: string) {
      if (this.useCloud) await deleteDoc(doc(this.db, COLLS.MASTER_CATALOG, id));
      const idx = this.cache.master_catalog.findIndex((i: any) => i.id === id);
      if (idx !== -1) { this.cache.master_catalog.splice(idx, 1); this.notify(); }
  }

  public async login(email: string, pass: string): Promise<LoginResponse> {
      if (email.endsWith('@grilllabs.com')) {
          const role = email.split('@')[0] as UserRole;
          const user = { id: `demo-${role}`, email, role, firstName: 'Demo', lastName: role.toUpperCase(), permissions: [] } as User;
          this.currentUid = user.id;
          this.isSynced = true;
          return { success: true, token: btoa(user.id), user };
      }

      if (this.useCloud) {
          try {
              const cred = await signInWithEmailAndPassword(this.auth, email, pass);
              this.currentUid = cred.user.uid;
              const userDoc = await getDoc(doc(this.db, COLLS.USERS, cred.user.uid));
              if (userDoc.exists()) {
                  const userData = { id: cred.user.uid, ...userDoc.data() } as User;
                  return { success: true, token: btoa(cred.user.uid), user: userData };
              }
              const newUser = { id: cred.user.uid, email, role: 'owner', createdAt: new Date().toISOString(), ownerId: cred.user.uid };
              await setDoc(doc(this.db, COLLS.USERS, cred.user.uid), newUser);
              return { success: true, token: btoa(cred.user.uid), user: newUser as User };
          } catch (e: any) { return { success: false, error: e.message }; }
      }
      return { success: false, error: 'Cloud disconnected' };
  }

  public async registerOwner(data: any): Promise<LoginResponse> {
      if (!this.useCloud) return { success: false, error: 'Cloud not configured.' };
      try {
          const cred = await createUserWithEmailAndPassword(this.auth, data.email, data.password);
          const uid = cred.user.uid;
          this.currentUid = uid;
          const newUser = { id: uid, email: data.email, firstName: data.firstName, lastName: data.lastName, role: 'owner', createdAt: new Date().toISOString(), ownerId: uid };
          await setDoc(doc(this.db, COLLS.USERS, uid), newUser);
          await addDoc(collection(this.db, COLLS.BUSINESSES), { name: data.businessName, address: data.businessAddress, ownerId: uid, isSetupComplete: true, contactNumber: data.businessPhone || '', costingMethod: 'AVCO' });
          this.isSynced = true; 
          return { success: true, token: btoa(uid), user: newUser as User };
      } catch (e: any) { return { success: false, error: e.message }; }
  }

  public async createUser(data: any, ownerId: string) {
      const userData = { ...data, ownerId, createdAt: new Date().toISOString() };
      return await this.write(COLLS.USERS, userData);
  }

  public async update(coll: string, id: string, data: any) {
      if (this.useCloud && !id.startsWith('loc-') && !id.startsWith('demo-')) await updateDoc(doc(this.db, coll, id), data);
      const idx = this.cache[coll].findIndex((i: any) => i.id === id);
      if (idx !== -1) { this.cache[coll][idx] = { ...this.cache[coll][idx], ...data }; this.notify(); }
  }

  public async addInventoryItem(data: any, user: User) {
      const ownerId = user.ownerId || user.id;
      const docData = { ...data, ownerId, createdAt: new Date().toISOString() };
      return await this.write(COLLS.INVENTORY, docData);
  }

  public getMasterCatalog(): MasterCatalogItem[] { return this.cache.master_catalog || []; }
  public getInventory(bid: string): InventoryItem[] { return (this.cache.inventory || []).filter((i: any) => i.butcheryId === bid); }
  public getSales(bid: string, start?: string): Sale[] { let s = (this.cache.sales || []).filter((x: any) => x.butcheryId === bid); if (start) s = s.filter((x: any) => x.timestamp >= start); return s.sort((a,b) => b.timestamp.localeCompare(a.timestamp)); }
  public getAllButcheriesForUser(user: User): Butchery[] { const ownerId = user.ownerId || user.id; return (this.cache.butcheries || []).filter((b: any) => b.ownerId === ownerId || user.role === 'developer'); }
  public getButcheryById(id: string): Butchery | undefined { return (this.cache.butcheries || []).find((b: any) => b.id === id); }
  public getBusinessById(id: string): Business | undefined { return this.cache.businesses.find((b: any) => b.id === id); }
  public getBusinesses(uid: string): Business[] { return (this.cache.businesses || []).filter((b: any) => b.ownerId === uid); }
  public getUsers(ownerId?: string): User[] { if (!ownerId) return this.cache.users || []; return (this.cache.users || []).filter((u: any) => u.ownerId === ownerId || u.id === ownerId); }
  public getUserMessages(uid: string) { return (this.cache.messages || []).filter((m: any) => m.userId === uid); }
  public getUnreadCount(uid: string) { return (this.cache.messages || []).filter((m: any) => !m.isRead && m.sender !== 'user' && m.userId === uid).length; }
  public getActivities(bid: string, limit?: number) { let a = (this.cache.activity || []).filter((a: any) => a.butcheryId === bid); a.sort((x: any, y: any) => new Date(y.timestamp).getTime() - new Date(x.timestamp).getTime()); return limit ? a.slice(0, limit) : a; }
  
  public async createSale(data: any) {
      data.items.forEach((si: any) => {
          const inv = this.cache.inventory.find((i: any) => i.id === si.inventoryItemId);
          if (inv) this.update(COLLS.INVENTORY, inv.id, { currentStockLevel: Math.max(0, inv.currentStockLevel - si.quantity) });
      });
      return await this.write(COLLS.SALES, { ...data, timestamp: new Date().toISOString() });
  }

  public async sendPasswordReset(email: string) {
      if (this.useCloud) await sendPasswordResetEmail(this.auth, email);
      return { success: true };
  }

  public async completeBusinessSetup(bizId: string, data: any) {
      await this.update(COLLS.BUSINESSES, bizId, { isSetupComplete: true, costingMethod: data.costingMethod });
  }

  public getTradingStatus(bid: string) {
      return { status: 'open' };
  }

  public exportSalesToCSV(bid: string, start: string) {
      return "Date,Amount\n2024-01-01,100";
  }

  public async updateUser(uid: string, data: any) {
      await this.update(COLLS.USERS, uid, data);
  }

  public async deleteUser(uid: string) {
      const idx = this.cache.users.findIndex((u: any) => u.id === uid);
      if (idx !== -1) { this.cache.users.splice(idx, 1); this.notify(); }
  }

  public getAllSupportTickets() {
      return [];
  }

  public async markMessageRead(id: string) {
      await this.update(COLLS.MESSAGES, id, { isRead: true });
  }

  public async updateBusiness(id: string, data: any) {
      await this.update(COLLS.BUSINESSES, id, data);
  }

  public verifyToken(t: string) { try { const uid = atob(t); return (this.cache.users || []).find((u: any) => u.id === uid) || null; } catch { return null; } }
  public subscribe(l: () => void) { this.listeners.push(l); return () => { this.listeners = this.listeners.filter(i => i !== l); }; }
  public notify() { this.listeners.forEach(l => l()); this.saveToStorage(); }
  private saveToStorage() { localStorage.setItem('grill_db', JSON.stringify(this.cache)); }
  private loadFromStorage() { const d = localStorage.getItem('grill_db'); if (d) this.cache = JSON.parse(d); }
}
export const db = new DatabaseService();