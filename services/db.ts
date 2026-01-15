
import { 
  User, Business, Butchery, InventoryItem, InventoryLog, 
  Sale, Message, TradingHourConfig, LoginResponse, 
  InventoryBatch, CostingMethod, Permission, UserRole,
  AuthState, SystemActivity, ActivityType
} from '../types';
import { firebaseConfig, isCloudConfigured } from './cloudConfig';
import { initializeApp } from 'firebase/app';
import { 
    getFirestore, collection, addDoc, updateDoc, deleteDoc,
    doc, onSnapshot, query, where, setDoc, enableIndexedDbPersistence, getDoc 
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
  private useCloud = false;
  private db: any = null;
  private auth: any = null;
  private currentUid: string | null = null;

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
                    this.currentUid = user.uid;
                    this.setupOwnerTunnels(user.uid);
                } else {
                    this.currentUid = null;
                    this.clearCloudSync();
                }
            });
        } catch (e) {
            this.useCloud = false;
            this.loadFromStorage();
        }
    } else {
        this.loadFromStorage();
    }
  }

  // --- THE TUNNEL ENGINE ---
  // We only listen to data where 'ownerId' == currentUser.uid
  private setupOwnerTunnels(uid: string) {
      this.clearCloudSync();
      
      // 1. Private Data Tunnels (Strict filtering to satisfy Firestore Rules)
      const collectionsToSync = [
          { coll: COLLS.BUSINESSES, key: 'businesses' },
          { coll: COLLS.BUTCHERIES, key: 'butcheries' },
          { coll: COLLS.INVENTORY, key: 'inventory' },
          { coll: COLLS.SALES, key: 'sales' },
          { coll: COLLS.ACTIVITY, key: 'activity' },
          { coll: COLLS.LOGS, key: 'logs' }
      ];

      collectionsToSync.forEach(({ coll, key }) => {
          const q = query(collection(this.db, coll), where('ownerId', '==', uid));
          this.addTunnel(q, key);
      });

      // 2. Profile Tunnel
      this.addTunnel(query(collection(this.db, COLLS.USERS), where('__name__', '==', uid)), 'users');

      // 3. Messages Tunnel (Complex: My messages OR Broadcasts)
      this.addTunnel(query(collection(this.db, COLLS.MESSAGES), where('userId', '==', uid)), 'messages');
  }

  private addTunnel(queryRef: any, cacheKey: string) {
      const unsub = onSnapshot(queryRef, (snapshot) => {
          this.cache[cacheKey] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          this.notify();
      }, (err) => console.warn(`[Tunnel restricted] ${cacheKey}:`, err.message));
      this.cloudUnsubscribers.push(unsub);
  }

  private clearCloudSync() {
      this.cloudUnsubscribers.forEach(u => u());
      this.cloudUnsubscribers = [];
  }

  // --- CRUD WRAPPERS (Enforcing ownerId) ---
  public async write(coll: string, data: any) {
      if (this.useCloud && this.currentUid) {
          const docData = { ...data, ownerId: this.currentUid };
          const docRef = await addDoc(collection(this.db, coll), docData);
          return { id: docRef.id, ...docData };
      }
      const localItem = { id: `loc-${Date.now()}`, ...data };
      this.cache[coll].push(localItem);
      this.notify();
      return localItem;
  }

  public async update(coll: string, id: string, data: any) {
      if (this.useCloud && !id.startsWith('loc-')) {
          await updateDoc(doc(this.db, coll, id), data);
      }
      const idx = this.cache[coll].findIndex((i: any) => i.id === id);
      if (idx !== -1) {
          this.cache[coll][idx] = { ...this.cache[coll][idx], ...data };
          this.notify();
      }
  }

  // --- BUSINESS LOGIC ---
  public async login(email: string, pass: string): Promise<LoginResponse> {
      // Demo Override
      if (email.endsWith('@grilllabs.com')) {
          const role = email.split('@')[0] as UserRole;
          const user = { id: `demo-${role}`, email, role, permissions: [] } as User;
          return { success: true, token: btoa(user.id), user };
      }

      if (this.useCloud) {
          try {
              const cred = await signInWithEmailAndPassword(this.auth, email, pass);
              const userDoc = await getDoc(doc(this.db, COLLS.USERS, cred.user.uid));
              if (userDoc.exists()) return { success: true, token: btoa(cred.user.uid), user: userDoc.data() as User };
              
              const newUser = { id: cred.user.uid, email, role: 'owner', createdAt: new Date().toISOString() };
              await setDoc(doc(this.db, COLLS.USERS, cred.user.uid), newUser);
              return { success: true, token: btoa(cred.user.uid), user: newUser as User };
          } catch (e: any) { return { success: false, error: e.message }; }
      }
      return { success: false, error: 'Cloud disconnected' };
  }

  public async registerOwner(data: any): Promise<LoginResponse> {
      try {
          const cred = await createUserWithEmailAndPassword(this.auth, data.email, data.password);
          const uid = cred.user.uid;
          
          const newUser = { id: uid, email: data.email, firstName: data.firstName, lastName: data.lastName, role: 'owner', createdAt: new Date().toISOString() };
          await setDoc(doc(this.db, COLLS.USERS, uid), newUser);

          // Use the internal write method which automatically attaches ownerId
          await this.write(COLLS.BUSINESSES, { name: data.businessName, address: data.businessAddress, isSetupComplete: false });
          
          return { success: true, token: btoa(uid), user: newUser as User };
      } catch (e: any) { return { success: false, error: e.message }; }
  }

  public async sendPasswordReset(email: string) {
    if (this.useCloud) {
        try {
            await sendPasswordResetEmail(this.auth, email);
            return { success: true };
        } catch (e: any) { return { success: false, error: e.message }; }
    }
    return { success: true };
  }

  public async completeBusinessSetup(bizId: string, data: any) {
    await this.update(COLLS.BUSINESSES, bizId, { ...data, isSetupComplete: true });
  }

  public async addInventoryItem(data: any, user: User) {
      return await this.write(COLLS.INVENTORY, { ...data, createdAt: new Date().toISOString() });
  }

  public async createSale(data: any) {
      // Inventory deduction logic
      data.items.forEach((saleItem: any) => {
          const inv = this.cache.inventory.find((i: any) => i.id === saleItem.inventoryItemId);
          if (inv) {
              this.update(COLLS.INVENTORY, inv.id, { currentStockLevel: Math.max(0, inv.currentStockLevel - saleItem.quantity) });
          }
      });
      return await this.write(COLLS.SALES, data);
  }

  // --- GETTERS ---
  public getInventory(butcheryId: string): InventoryItem[] { return this.cache.inventory.filter((i: any) => i.butcheryId === butcheryId); }
  public getSales(butcheryId: string, start?: string): Sale[] { 
      let s = this.cache.sales.filter((x: any) => x.butcheryId === butcheryId);
      if (start) s = s.filter((x: any) => x.timestamp >= start);
      return s;
  }
  public getAllButcheriesForUser(user: User): Butchery[] { return this.cache.butcheries; }
  public getButcheryById(id: string): Butchery | undefined { return this.cache.butcheries.find((b: any) => b.id === id); }
  public getBusinesses(uid: string): Business[] { return this.cache.businesses; }
  public getBusinessById(id: string): Business | undefined { return this.cache.businesses.find((b: any) => b.id === id); }
  public getUnreadCount(uid: string) { return this.cache.messages.filter((m: any) => !m.isRead && m.sender !== 'user').length; }
  public getUserMessages(uid: string) { return this.cache.messages; }
  public getActivities(bid: string, limit?: number) { 
      let a = this.cache.activity.filter((a: any) => a.butcheryId === bid);
      a.sort((x: any, y: any) => new Date(y.timestamp).getTime() - new Date(x.timestamp).getTime());
      if (limit) a = a.slice(0, limit);
      return a;
  }
  public getTradingStatus(bid: string) { return { status: 'open', message: 'Online' }; }
  public verifyToken(t: string) { return this.cache.users[0] || null; }
  public subscribe(l: () => void) { this.listeners.push(l); return () => this.listeners = this.listeners.filter(i => i !== l); }
  public notify() { this.listeners.forEach(l => l()); this.saveToStorage(); }
  private saveToStorage() { localStorage.setItem('grill_db', JSON.stringify(this.cache)); }
  private loadFromStorage() { const d = localStorage.getItem('grill_db'); if (d) this.cache = JSON.parse(d); }

  // --- ADDITIONAL HELPERS ---
  public getDefaultTradingHours(): TradingHourConfig[] {
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      return days.map(day => ({
          day,
          isOpen: day !== 'Sunday',
          openTime: '08:00',
          closeTime: '17:00'
      }));
  }

  public async updateBusiness(bizId: string, data: any) {
      await this.update(COLLS.BUSINESSES, bizId, data);
  }

  public getInventoryLogs(butcheryId: string) {
      const butcheryItems = this.getInventory(butcheryId).map(i => i.id);
      return this.cache.logs.filter((l: any) => butcheryItems.includes(l.itemId));
  }

  public exportInventoryToCSV(butcheryId: string) {
      const items = this.getInventory(butcheryId);
      const header = "Name,Type,Stock,UOM,Price,Cost,MinStock,Supplier\n";
      const rows = items.map(i => `${i.name},${i.type},${i.currentStockLevel},${i.unitOfMeasure},${i.pricePerUnit},${i.costPrice},${i.minStockLevel},${i.supplierInfo}`).join('\n');
      return header + rows;
  }

  public async receiveStock(itemId: string, qty: number, cost: number, user: User, supplier: string) {
      const inv = this.cache.inventory.find((i: any) => i.id === itemId);
      if (!inv) throw new Error("Item not found");

      const newStock = inv.currentStockLevel + qty;
      const newCost = ((inv.currentStockLevel * inv.costPrice) + (qty * cost)) / newStock;
      
      const batch: InventoryBatch = {
          id: `batch-${Date.now()}`,
          dateAdded: new Date().toISOString(),
          quantity: qty,
          costPrice: cost,
          supplier
      };

      const batches = [...(inv.batches || []), batch];
      
      await this.updateInventoryItem(itemId, { 
          currentStockLevel: newStock, 
          costPrice: newCost,
          batches 
      }, user);

      await this.write(COLLS.LOGS, {
          itemId,
          itemName: inv.name,
          action: 'receive_stock',
          details: { qty, cost, supplier },
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          timestamp: new Date().toISOString()
      });
  }

  public async updateInventoryItem(id: string, data: any, user: User) {
      const inv = this.cache.inventory.find((i: any) => i.id === id);
      await this.update(COLLS.INVENTORY, id, { ...data, lastUpdatedAt: new Date().toISOString(), lastUpdatedBy: user.email, lastUpdatedRole: user.role });
      
      await this.write(COLLS.LOGS, {
          itemId: id,
          itemName: inv?.name || 'Unknown',
          action: 'edit',
          changes: data,
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          timestamp: new Date().toISOString()
      });
  }

  public exportSalesToCSV(butcheryId: string, startDate: string) {
      const sales = this.getSales(butcheryId, startDate);
      const header = "SaleID,Time,Cashier,Method,Total\n";
      const rows = sales.map(s => `${s.id},${s.timestamp},${s.cashierName},${s.paymentMethod},${s.totalAmount}`).join('\n');
      return header + rows;
  }

  public getUsers(ownerId?: string) {
      if (ownerId) return this.cache.users.filter((u: any) => u.ownerId === ownerId || u.id === ownerId);
      return this.cache.users;
  }

  public async updateUser(userId: string, data: any) {
      await this.update(COLLS.USERS, userId, data);
  }

  public async createUser(data: any, ownerId: string) {
      return await this.write(COLLS.USERS, { ...data, ownerId, createdAt: new Date().toISOString() });
  }

  public async deleteUser(userId: string) {
      if (this.useCloud && !userId.startsWith('loc-')) {
          await deleteDoc(doc(this.db, COLLS.USERS, userId));
      }
      this.cache.users = this.cache.users.filter((u: any) => u.id !== userId);
      this.notify();
  }

  public getAllSupportTickets() {
      return this.cache.messages.filter((m: any) => m.type === 'support_ticket');
  }

  public getMessageAnalytics() {
      const totalSent = this.cache.messages.length;
      const readCount = this.cache.messages.filter((m: any) => m.isRead).length;
      return {
          totalSent,
          scheduledCount: this.cache.messages.filter((m: any) => m.status === 'scheduled').length,
          openRate: totalSent > 0 ? Math.round((readCount / totalSent) * 100) : 0
      };
  }

  public async markMessageRead(id: string) {
      await this.update(COLLS.MESSAGES, id, { isRead: true });
  }

  public async sendSupportMessage(user: User, subject: string, content: string) {
      const msg = {
          sender: 'user',
          userId: user.id,
          userEmail: user.email,
          subject,
          content,
          type: 'support_ticket',
          timestamp: new Date().toISOString(),
          isRead: false
      };
      return await this.write(COLLS.MESSAGES, msg);
  }

  public async replyToTicket(ticket: Message, content: string) {
      const reply = {
          sender: 'admin',
          userId: ticket.userId,
          userEmail: 'support@grilllabs.com',
          subject: `Re: ${ticket.subject}`,
          content,
          type: 'support_ticket',
          timestamp: new Date().toISOString(),
          isRead: false
      };
      await this.write(COLLS.MESSAGES, reply);
      await this.markMessageRead(ticket.id);
  }

  public async broadcastMessage(user: User, subject: string, content: string, target: string, schedule?: string) {
      const msg = {
          sender: 'admin',
          subject,
          content,
          type: 'broadcast',
          recipientGroup: target,
          scheduledFor: schedule,
          status: schedule ? 'scheduled' : 'sent',
          timestamp: new Date().toISOString(),
          isRead: false
      };
      await this.write(COLLS.MESSAGES, msg);
      return { recipientCount: this.cache.users.length };
  }
}
export const db = new DatabaseService();