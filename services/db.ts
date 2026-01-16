
import { 
  User, Business, Butchery, InventoryItem, InventoryLog, 
  Sale, Message, TradingHourConfig, LoginResponse, 
  InventoryBatch, CostingMethod, Permission, UserRole,
  AuthState, SystemActivity, ActivityType
} from '../types';
import { firebaseConfig, isCloudConfigured } from './cloudConfig';

// Fix: Correctly importing named exports from firebase packages to resolve 'no exported member' errors.
import { initializeApp } from 'firebase/app';
import { 
    getFirestore, collection, addDoc, updateDoc, deleteDoc,
    doc, onSnapshot, query, where, setDoc, getDocs, getDoc 
} from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail, onAuthStateChanged } from 'firebase/auth';

const COLLS = {
    USERS: 'users',
    BUSINESSES: 'businesses',
    BUTCHERIES: 'butcheries',
    INVENTORY: 'inventory',
    SALES: 'sales',
    LOGS: 'logs',
    MESSAGES: 'messages',
    ACTIVITY: 'activity'
};

class DatabaseService {
  private cache: any = {
    users: [], businesses: [], butcheries: [], inventory: [],
    logs: [], sales: [], messages: [], activity: []
  };

  private listeners: (() => void)[] = [];
  private cloudUnsubscribers: (() => void)[] = [];
  private profileUnsub: (() => void) | null = null;
  private useCloud = false;
  private db: any = null;
  private auth: any = null;
  private currentUid: string | null = null;
  
  public isSynced = false;

  constructor() {}

  public async init() {
    if (isCloudConfigured()) {
        try {
            const app = initializeApp(firebaseConfig);
            this.db = getFirestore(app);
            this.auth = getAuth(app);
            this.useCloud = true;
            
            onAuthStateChanged(this.auth, (user: any) => {
                if (user) {
                    console.log("[CTO] Auth session confirmed:", user.uid);
                    this.currentUid = user.uid;
                    this.syncProfileAndInfra(user.uid);
                } else {
                    console.log("[CTO] No active session or stale token detected. Purging storage.");
                    this.currentUid = null;
                    this.isSynced = false;
                    this.clearCloudSync();
                    this.clearCache();
                    localStorage.removeItem('token');
                    this.notify();
                }
            });
        } catch (e) {
            console.error("[CTO] Cloud init failed:", e);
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
              console.log("[CTO] Initial sync lock released (Empty DB or slow network).");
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
          console.warn("[CTO] Security Restriction:", err.message);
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

      this.addTunnel(query(collection(this.db, COLLS.USERS), where('ownerId', '==', ownerId)), 'users');
      this.addTunnel(query(collection(this.db, COLLS.MESSAGES), where('userId', '==', this.currentUid)), 'messages');
  }

  private addTunnel(queryRef: any, cacheKey: string) {
      const unsub = onSnapshot(queryRef, (snapshot) => {
          this.cache[cacheKey] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          this.isSynced = true;
          this.notify();
      }, (err) => {
          console.warn(`[CTO Tunnel Restricted] ${cacheKey}:`, err.message);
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
      this.cache = { users: [], businesses: [], butcheries: [], inventory: [], logs: [], sales: [], messages: [], activity: [] };
      localStorage.removeItem('grill_db');
  }

  public async logout() {
      if (this.useCloud) {
          await signOut(this.auth);
      }
      this.clearCache();
      localStorage.removeItem('token');
      this.notify();
  }

  public async write(coll: string, data: any) {
      if (this.useCloud) {
          if (!this.currentUid) throw new Error("Authentication required.");
          const user = this.getCurrentUser();
          const ownerId = data.ownerId || user?.ownerId || this.currentUid;
          const docData = { ...data, ownerId };
          const docRef = await addDoc(collection(this.db, coll), docData);
          return { id: docRef.id, ...docData };
      }
      const localItem = { id: `loc-${Date.now()}`, ...data };
      this.cache[coll].push(localItem);
      this.notify();
      return localItem;
  }

  public async login(email: string, pass: string): Promise<LoginResponse> {
      if (email.endsWith('@grilllabs.com')) {
          const role = email.split('@')[0] as UserRole;
          const user = { id: `demo-${role}`, email, role, firstName: 'Demo', lastName: role.toUpperCase(), permissions: [] } as User;
          
          // Inject Demo Data into Cache for reviewers
          this.cache.users = [user];
          const demoBizId = 'demo-biz-001';
          const demoBranchId = 'demo-branch-001';
          
          this.cache.businesses = [{ 
              id: demoBizId, name: 'The Grill Master (Demo)', address: '123 Mbabane St', ownerId: user.id, 
              isSetupComplete: true, costingMethod: 'AVCO' 
          }];
          this.cache.butcheries = [{ 
              id: demoBranchId, businessId: demoBizId, name: 'Mbabane Central', location: 'Mbabane Mall', ownerId: user.id, isMain: true 
          }];
          
          // Catalog Injection
          this.cache.inventory = [
              { id: 'inv-1', butcheryId: demoBranchId, name: 'T-Bone Steak', type: 'Beef', currentStockLevel: 50, pricePerUnit: 189, costPrice: 120, minStockLevel: 10, unitOfMeasure: 'kg', imageUrl: 'https://images.unsplash.com/photo-1603048588665-791ca8aea617?auto=format&fit=crop&q=80&w=400' },
              { id: 'inv-2', butcheryId: demoBranchId, name: 'Ox Liver', type: 'Offal', currentStockLevel: 5, pricePerUnit: 85, costPrice: 45, minStockLevel: 10, unitOfMeasure: 'kg', imageUrl: 'https://images.unsplash.com/photo-1628268909376-e8c44bb3153f?auto=format&fit=crop&q=80&w=400' },
              { id: 'inv-3', butcheryId: demoBranchId, name: 'Coca Cola 2L', type: 'Drinks', currentStockLevel: 24, pricePerUnit: 28, costPrice: 21, minStockLevel: 6, unitOfMeasure: 'unit', imageUrl: 'https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&fit=crop&q=80&w=400' }
          ];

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
          
          const newUser = { 
              id: uid, 
              email: data.email, 
              firstName: data.firstName, 
              lastName: data.lastName, 
              role: 'owner', 
              createdAt: new Date().toISOString(), 
              ownerId: uid 
          };
          await setDoc(doc(this.db, COLLS.USERS, uid), newUser);

          const bizData = { 
              name: data.businessName, 
              address: data.businessAddress, 
              ownerId: uid, 
              isSetupComplete: true,
              contactNumber: data.businessPhone || '',
              costingMethod: 'AVCO'
          };
          const bizRef = await addDoc(collection(this.db, COLLS.BUSINESSES), bizData);

          const branchData = { 
              businessId: bizRef.id, 
              name: data.primaryBranchName || 'Main Branch', 
              location: data.businessAddress || 'Main Location', 
              ownerId: uid, 
              isMain: true 
          };
          const branchRef = await addDoc(collection(this.db, COLLS.BUTCHERIES), branchData);

          const activityData = {
            butcheryId: branchRef.id, 
            type: 'admin', 
            message: 'Enterprise Cloud Initialized', 
            userName: `${data.firstName} ${data.lastName}`, 
            userRole: 'owner', 
            timestamp: new Date().toISOString(), 
            ownerId: uid
          };
          await addDoc(collection(this.db, COLLS.ACTIVITY), activityData);

          this.isSynced = true; 
          return { success: true, token: btoa(uid), user: newUser as User };
      } catch (e: any) { 
          return { success: false, error: e.message }; 
      }
  }

  public async update(coll: string, id: string, data: any) {
      if (this.useCloud && !id.startsWith('loc-') && !id.startsWith('demo-')) {
          await updateDoc(doc(this.db, coll, id), data);
      }
      const idx = this.cache[coll].findIndex((i: any) => i.id === id);
      if (idx !== -1) {
          this.cache[coll][idx] = { ...this.cache[coll][idx], ...data };
          this.notify();
      }
  }

  public async addInventoryItem(data: any, user: User) {
      const ownerId = user.ownerId || user.id;
      const docData = { ...data, ownerId, createdAt: new Date().toISOString() };
      const item = await this.write(COLLS.INVENTORY, docData);
      await this.write(COLLS.ACTIVITY, {
          butcheryId: data.butcheryId,
          type: 'stock',
          message: `Added SKU: ${data.name}`,
          userName: user.firstName || user.email,
          userRole: user.role,
          timestamp: new Date().toISOString(),
          ownerId
      });
      return item;
  }

  public async updateBusiness(id: string, data: Partial<Business>) {
      return await this.update(COLLS.BUSINESSES, id, data);
  }

  public async sendPasswordReset(email: string) {
      if (this.useCloud) await sendPasswordResetEmail(this.auth, email);
      return { success: true };
  }

  public async completeBusinessSetup(bizId: string, data: any) {
      await this.update(COLLS.BUSINESSES, bizId, { isSetupComplete: true, costingMethod: data.costingMethod });
      const butcheries = this.cache.butcheries.filter((b: any) => b.businessId === bizId);
      if (butcheries.length > 0) {
          await this.update(COLLS.BUTCHERIES, butcheries[0].id, { name: data.butcheryName, tradingHours: data.tradingHours });
      }
  }

  public getInventoryLogs(butcheryId: string): InventoryLog[] {
      const items = this.getInventory(butcheryId);
      const itemIds = items.map(i => i.id);
      return (this.cache.logs || []).filter((l: any) => itemIds.includes(l.itemId)).sort((a,b) => b.timestamp.localeCompare(a.timestamp));
  }

  public getBusinessById(id: string): Business | undefined { return this.cache.businesses.find((b: any) => b.id === id); }
  
  public exportInventoryToCSV(butcheryId: string): string {
      const items = this.getInventory(butcheryId);
      const headers = ['Name', 'Type', 'Stock', 'UOM', 'Cost', 'Price', 'Min Stock'];
      const rows = items.map(i => [i.name, i.type, i.currentStockLevel, i.unitOfMeasure, i.costPrice, i.pricePerUnit, i.minStockLevel].join(','));
      return [headers.join(','), ...rows].join('\n');
  }

  public exportSalesToCSV(bid: string, start?: string): string {
      const sales = this.getSales(bid, start);
      const headers = ['Sale ID', 'Timestamp', 'Cashier', 'Method', 'Total Amount', 'Items'];
      const rows = sales.map(s => [
          s.id, s.timestamp, s.cashierName || 'System', s.paymentMethod, s.totalAmount, 
          s.items.map(i => `${i.name} (x${i.quantity})`).join('; ')
      ].join(','));
      return [headers.join(','), ...rows].join('\n');
  }

  public async receiveStock(itemId: string, quantity: number, costPrice: number, user: User, supplier?: string) {
      const item = this.cache.inventory.find((i: any) => i.id === itemId);
      if (!item) throw new Error("Item not found");
      const newStock = item.currentStockLevel + quantity;
      const business = this.getBusinessById(this.getButcheryById(item.butcheryId)?.businessId || '');
      let newCost = item.costPrice;
      if (business?.costingMethod === 'AVCO' || !business?.costingMethod) {
          newCost = ((item.currentStockLevel * item.costPrice) + (quantity * costPrice)) / newStock;
      }
      await this.update(COLLS.INVENTORY, itemId, { currentStockLevel: newStock, costPrice: newCost });
  }

  public async updateInventoryItem(id: string, data: Partial<InventoryItem>, user: User) {
      await this.update(COLLS.INVENTORY, id, data);
  }

  public getUsers(ownerId?: string): User[] {
      if (!ownerId) return this.cache.users || [];
      return (this.cache.users || []).filter((u: any) => u.ownerId === ownerId || u.id === ownerId);
  }

  public async updateUser(id: string, data: Partial<User>) { await this.update(COLLS.USERS, id, data); }
  
  public async createUser(data: any, ownerId: string) {
      return await this.write(COLLS.USERS, { ...data, ownerId, createdAt: new Date().toISOString() });
  }

  public async deleteUser(id: string) {
      if (this.useCloud && !id.startsWith('loc-') && !id.startsWith('demo-')) await deleteDoc(doc(this.db, COLLS.USERS, id));
      this.cache.users = (this.cache.users || []).filter((u: any) => u.id !== id);
      this.notify();
  }

  public getAllSupportTickets(): Message[] { return (this.cache.messages || []).filter((m: any) => m.type === 'support_ticket'); }
  
  public getMessageAnalytics() {
      const msgs = this.cache.messages || [];
      return { totalSent: msgs.length, scheduledCount: msgs.filter((m: any) => m.status === 'scheduled').length, openRate: msgs.length > 0 ? 85 : 0 };
  }

  public async markMessageRead(id: string) { await this.update(COLLS.MESSAGES, id, { isRead: true }); }
  
  public async sendSupportMessage(user: User, subject: string, content: string) {
      return await this.write(COLLS.MESSAGES, { userId: user.id, userEmail: user.email, sender: 'user', subject, content, type: 'support_ticket', timestamp: new Date().toISOString(), isRead: false });
  }

  public async replyToTicket(ticket: Message, content: string) {
      await this.markMessageRead(ticket.id);
      return await this.write(COLLS.MESSAGES, { userId: ticket.userId, sender: 'admin', subject: `Re: ${ticket.subject}`, content, type: 'support_ticket', timestamp: new Date().toISOString(), isRead: false });
  }

  public async broadcastMessage(user: User, subject: string, content: string, target: string, scheduleDate?: string) {
      const users = this.getUsers().filter(u => target === 'all' || u.role === target.slice(0, -1));
      for (const u of users) {
          await this.write(COLLS.MESSAGES, { userId: u.id, sender: 'admin', subject, content, type: 'broadcast', timestamp: new Date().toISOString(), status: scheduleDate ? 'scheduled' : 'sent', isRead: false });
      }
      return { recipientCount: users.length };
  }

  public async createSale(data: any) {
      data.items.forEach((si: any) => {
          const inv = this.cache.inventory.find((i: any) => i.id === si.inventoryItemId);
          if (inv) this.update(COLLS.INVENTORY, inv.id, { currentStockLevel: Math.max(0, inv.currentStockLevel - si.quantity) });
      });
      return await this.write(COLLS.SALES, { ...data, timestamp: new Date().toISOString() });
  }

  public getInventory(bid: string): InventoryItem[] { return (this.cache.inventory || []).filter((i: any) => i.butcheryId === bid); }
  public getSales(bid: string, start?: string): Sale[] { 
      let s = (this.cache.sales || []).filter((x: any) => x.butcheryId === bid);
      if (start) s = s.filter((x: any) => x.timestamp >= start);
      return s.sort((a,b) => b.timestamp.localeCompare(a.timestamp));
  }
  public getAllButcheriesForUser(user: User): Butchery[] { 
    const ownerId = user.ownerId || user.id;
    return (this.cache.butcheries || []).filter((b: any) => b.ownerId === ownerId || user.role === 'developer'); 
  }
  public getButcheryById(id: string): Butchery | undefined { return (this.cache.butcheries || []).find((b: any) => b.id === id); }
  public getBusinesses(uid: string): Business[] { return (this.cache.businesses || []).filter((b: any) => b.ownerId === uid); }
  public getUnreadCount(uid: string) { return (this.cache.messages || []).filter((m: any) => !m.isRead && m.sender !== 'user' && m.userId === uid).length; }
  public getUserMessages(uid: string) { return (this.cache.messages || []).filter((m: any) => m.userId === uid); }
  public getActivities(bid: string, limit?: number) { 
      let a = (this.cache.activity || []).filter((a: any) => a.butcheryId === bid);
      a.sort((x: any, y: any) => new Date(y.timestamp).getTime() - new Date(x.timestamp).getTime());
      return limit ? a.slice(0, limit) : a;
  }
  public getTradingStatus(bid: string) { return { status: 'open', message: 'Online' }; }
  
  public verifyToken(t: string) { 
    try {
        const uid = atob(t);
        if (this.currentUid === uid) return this.getCurrentUser();
        return (this.cache.users || []).find((u: any) => u.id === uid) || null; 
    } catch { return null; }
  }

  public subscribe(l: () => void) { this.listeners.push(l); return () => { this.listeners = this.listeners.filter(i => i !== l); }; }
  public notify() { this.listeners.forEach(l => l()); this.saveToStorage(); }
  private saveToStorage() { localStorage.setItem('grill_db', JSON.stringify(this.cache)); }
  private loadFromStorage() { const d = localStorage.getItem('grill_db'); if (d) this.cache = JSON.parse(d); }
}
export const db = new DatabaseService();