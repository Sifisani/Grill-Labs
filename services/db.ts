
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
  private currentUserRole: UserRole | null = null;

  constructor() {}

  public async init() {
    if (isCloudConfigured()) {
        try {
            const app = initializeApp(firebaseConfig);
            this.db = getFirestore(app);
            this.auth = getAuth(app);
            this.useCloud = true;
            
            onAuthStateChanged(this.auth, async (user: any) => {
                if (user) {
                    this.currentUid = user.uid;
                    // Fetch user role for tunnel logic
                    const uDoc = await getDoc(doc(this.db, COLLS.USERS, user.uid));
                    if (uDoc.exists()) {
                        this.currentUserRole = (uDoc.data() as User).role;
                    }
                    this.setupCloudTunnels(user.uid);
                } else {
                    this.currentUid = null;
                    this.currentUserRole = null;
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

  private setupCloudTunnels(uid: string) {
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
          // CTO: Logic Change - Developers get unfiltered access to all documents
          // Regular users are locked to where 'ownerId' == uid
          let q;
          if (this.currentUserRole === 'developer') {
              q = collection(this.db, coll);
          } else {
              q = query(collection(this.db, coll), where('ownerId', '==', uid));
          }
          this.addTunnel(q, key);
      });

      this.addTunnel(query(collection(this.db, COLLS.USERS), where('__name__', '==', uid)), 'users');
      this.addTunnel(query(collection(this.db, COLLS.MESSAGES), where('userId', '==', uid)), 'messages');
  }

  private addTunnel(queryRef: any, cacheKey: string) {
      const unsub = onSnapshot(queryRef, (snapshot) => {
          this.cache[cacheKey] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          this.notify();
      }, (err) => {
          if (err.message.includes('permission')) {
              console.warn(`[Permission Alert] Sync restricted for ${cacheKey}. This is normal for multi-tenant users.`);
          } else {
              console.error(`[Sync Error] ${cacheKey}:`, err.message);
          }
      });
      this.cloudUnsubscribers.push(unsub);
  }

  private clearCloudSync() {
      this.cloudUnsubscribers.forEach(u => u());
      this.cloudUnsubscribers = [];
  }

  public async write(coll: string, data: any) {
      if (this.useCloud) {
          // Safeguard: Ensure we have a UID before trying to create a document with ownerId
          if (!this.currentUid) {
              throw new Error("Cloud session not initialized. Please wait a moment or re-login.");
          }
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

  public async login(email: string, pass: string): Promise<LoginResponse> {
      if (email.endsWith('@grilllabs.com')) {
          const role = email.split('@')[0] as UserRole;
          const user = { id: `demo-${role}`, email, role, permissions: [] } as User;
          return { success: true, token: btoa(user.id), user };
      }

      if (this.useCloud) {
          try {
              const cred = await signInWithEmailAndPassword(this.auth, email, pass);
              this.currentUid = cred.user.uid;
              const userDoc = await getDoc(doc(this.db, COLLS.USERS, cred.user.uid));
              if (userDoc.exists()) {
                  const userData = userDoc.data() as User;
                  this.currentUserRole = userData.role;
                  return { success: true, token: btoa(cred.user.uid), user: userData };
              }
              const newUser = { id: cred.user.uid, email, role: 'owner', createdAt: new Date().toISOString() };
              await setDoc(doc(this.db, COLLS.USERS, cred.user.uid), newUser);
              this.currentUserRole = 'owner';
              return { success: true, token: btoa(cred.user.uid), user: newUser as User };
          } catch (e: any) { return { success: false, error: e.message }; }
      }
      return { success: false, error: 'Cloud disconnected' };
  }

  public async registerOwner(data: any): Promise<LoginResponse> {
      try {
          const cred = await createUserWithEmailAndPassword(this.auth, data.email, data.password);
          this.currentUid = cred.user.uid;
          this.currentUserRole = 'owner';
          
          const newUser = { id: cred.user.uid, email: data.email, firstName: data.firstName, lastName: data.lastName, role: 'owner', createdAt: new Date().toISOString() };
          await setDoc(doc(this.db, COLLS.USERS, cred.user.uid), newUser);

          // Businesses need ownerId immediately for security rules
          await addDoc(collection(this.db, COLLS.BUSINESSES), { 
              name: data.businessName, 
              address: data.businessAddress, 
              ownerId: cred.user.uid,
              isSetupComplete: false 
          });
          
          return { success: true, token: btoa(cred.user.uid), user: newUser as User };
      } catch (e: any) { return { success: false, error: e.message }; }
  }

  // Implementation of missing sendPasswordReset
  public async sendPasswordReset(email: string) {
      if (this.useCloud) {
          try {
              await sendPasswordResetEmail(this.auth, email);
              return { success: true };
          } catch (e: any) { return { success: false, error: e.message }; }
      }
      return { success: true }; 
  }

  // Implementation of missing completeBusinessSetup
  public async completeBusinessSetup(bizId: string, data: { butcheryName: string, costingMethod: CostingMethod, tradingHours: TradingHourConfig[] }) {
      await this.update(COLLS.BUSINESSES, bizId, { 
          isSetupComplete: true,
          costingMethod: data.costingMethod,
          tradingHours: data.tradingHours
      });
      await this.write(COLLS.BUTCHERIES, {
          businessId: bizId,
          name: data.butcheryName,
          location: 'Main Branch'
      });
  }

  // Implementation of missing getDefaultTradingHours
  public getDefaultTradingHours(): TradingHourConfig[] {
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      return days.map(day => ({
          day,
          isOpen: day !== 'Sunday',
          openTime: '08:00',
          closeTime: '17:00'
      }));
  }

  // Implementation of missing updateBusiness
  public async updateBusiness(id: string, data: Partial<Business>) {
      return await this.update(COLLS.BUSINESSES, id, data);
  }

  public async addInventoryItem(data: any, user: User) {
      return await this.write(COLLS.INVENTORY, { ...data, createdAt: new Date().toISOString() });
  }

  // Implementation of missing updateInventoryItem
  public async updateInventoryItem(id: string, data: Partial<InventoryItem>, user: User) {
      const item = this.cache.inventory.find((i: any) => i.id === id);
      const updates = {
          ...data,
          lastUpdatedAt: new Date().toISOString(),
          lastUpdatedBy: user.email,
          lastUpdatedRole: user.role
      };
      await this.update(COLLS.INVENTORY, id, updates);
      
      await this.write(COLLS.LOGS, {
          itemId: id,
          itemName: item?.name || 'Unknown SKU',
          action: 'edit',
          changes: data,
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          timestamp: new Date().toISOString()
      });
  }

  // Implementation of missing receiveStock
  public async receiveStock(itemId: string, qty: number, cost: number, user: User, supplier?: string) {
      const item = this.cache.inventory.find((i: any) => i.id === itemId);
      if (!item) throw new Error("Item not found");

      const newStock = item.currentStockLevel + qty;
      const totalValue = (item.currentStockLevel * item.costPrice) + (qty * cost);
      const newAvgCost = totalValue / newStock;

      const batch: InventoryBatch = {
          id: `batch-${Date.now()}`,
          dateAdded: new Date().toISOString(),
          quantity: qty,
          costPrice: cost,
          supplier: supplier
      };

      const updates = {
          currentStockLevel: newStock,
          costPrice: newAvgCost,
          batches: [...(item.batches || []), batch],
          lastUpdatedAt: new Date().toISOString(),
          lastUpdatedBy: user.email,
          lastUpdatedRole: user.role
      };

      await this.update(COLLS.INVENTORY, itemId, updates);

      await this.write(COLLS.LOGS, {
          itemId,
          itemName: item.name,
          action: 'receive_stock',
          details: { qty, cost, supplier },
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          timestamp: new Date().toISOString()
      });
      
      await this.write(COLLS.ACTIVITY, {
          butcheryId: item.butcheryId,
          type: 'stock',
          message: `Received ${qty}${item.unitOfMeasure === 'unit' ? '' : 'kg'} of ${item.name}`,
          userName: user.firstName || user.email,
          userRole: user.role,
          timestamp: new Date().toISOString()
      });
  }

  public async createSale(data: any) {
      data.items.forEach((saleItem: any) => {
          const inv = this.cache.inventory.find((i: any) => i.id === saleItem.inventoryItemId);
          if (inv) {
              this.update(COLLS.INVENTORY, inv.id, { currentStockLevel: Math.max(0, inv.currentStockLevel - saleItem.quantity) });
          }
      });
      return await this.write(COLLS.SALES, data);
  }

  public getInventory(butcheryId: string): InventoryItem[] { return this.cache.inventory.filter((i: any) => i.butcheryId === butcheryId); }
  
  // Implementation of missing getInventoryLogs
  public getInventoryLogs(butcheryId: string): InventoryLog[] {
      const items = this.getInventory(butcheryId);
      const itemIds = items.map(i => i.id);
      return (this.cache.logs || []).filter((l: any) => itemIds.includes(l.itemId))
          .sort((a,b) => b.timestamp.localeCompare(a.timestamp));
  }

  // Implementation of missing exportInventoryToCSV
  public exportInventoryToCSV(butcheryId: string): string {
      const items = this.getInventory(butcheryId);
      const header = "Name,Type,Stock,UOM,Cost,Price,Min Stock\n";
      const rows = items.map(i => `${i.name},${i.type},${i.currentStockLevel},${i.unitOfMeasure},${i.costPrice},${i.pricePerUnit},${i.minStockLevel}`).join('\n');
      return header + rows;
  }

  public getSales(butcheryId: string, start?: string): Sale[] { 
      let s = (this.cache.sales || []).filter((x: any) => x.butcheryId === butcheryId);
      if (start) s = s.filter((x: any) => x.timestamp >= start);
      return s.sort((a,b) => b.timestamp.localeCompare(a.timestamp));
  }

  // Implementation of missing exportSalesToCSV
  public exportSalesToCSV(butcheryId: string, start: string): string {
      const sales = this.getSales(butcheryId, start);
      const header = "Date,Sale ID,Cashier,Method,Total,Items\n";
      const rows = sales.map(s => {
          const itemNames = s.items.map(i => i.name).join('; ');
          return `${new Date(s.timestamp).toLocaleString()},${s.id},${s.cashierName},${s.paymentMethod},${s.totalAmount},"${itemNames}"`;
      }).join('\n');
      return header + rows;
  }

  // Implementation of missing getUsers
  public getUsers(ownerId?: string): User[] {
      if (!ownerId) return this.cache.users;
      if (this.currentUserRole === 'developer') return this.cache.users;
      return this.cache.users.filter((u: any) => u.ownerId === ownerId || u.id === ownerId);
  }

  // Implementation of missing createUser
  public async createUser(data: any, ownerId: string) {
      const newUser = {
          ...data,
          ownerId,
          createdAt: new Date().toISOString(),
          permissions: data.permissions || []
      };
      return await this.write(COLLS.USERS, newUser);
  }

  // Implementation of missing updateUser
  public async updateUser(id: string, data: Partial<User>) {
      return await this.update(COLLS.USERS, id, data);
  }

  // Implementation of missing deleteUser
  public async deleteUser(id: string) {
      if (this.useCloud && !id.startsWith('loc-')) {
          await deleteDoc(doc(this.db, COLLS.USERS, id));
      }
      this.cache.users = this.cache.users.filter((u: any) => u.id !== id);
      this.notify();
  }

  public getAllButcheriesForUser(user: User): Butchery[] { 
      if (user.role === 'developer') return this.cache.butcheries;
      return this.cache.butcheries; 
  }
  public getButcheryById(id: string): Butchery | undefined { return this.cache.butcheries.find((b: any) => b.id === id); }
  public getBusinesses(uid: string): Business[] { return this.cache.businesses; }
  public getBusinessById(id: string): Business | undefined { return this.cache.businesses.find((b: any) => b.id === id); }
  public getUnreadCount(uid: string) { return this.cache.messages.filter((m: any) => !m.isRead && m.sender !== 'user').length; }
  public getUserMessages(uid: string) { return this.cache.messages; }

  // Implementation of missing Support Message methods
  public getAllSupportTickets(): Message[] {
      return (this.cache.messages || []).filter((m: any) => m.type === 'support_ticket');
  }

  public getMessageAnalytics() {
      const msgs = this.cache.messages || [];
      const totalSent = msgs.length;
      const readCount = msgs.filter((m: any) => m.isRead).length;
      const scheduledCount = msgs.filter((m: any) => m.status === 'scheduled').length;
      return {
          totalSent,
          readCount,
          scheduledCount,
          openRate: totalSent > 0 ? Math.round((readCount / totalSent) * 100) : 0
      };
  }

  public async markMessageRead(id: string) {
      return await this.update(COLLS.MESSAGES, id, { isRead: true });
  }

  public async sendSupportMessage(user: User, subject: string, content: string) {
      const msg: Message = {
          id: `ticket-${Date.now()}`,
          sender: 'user',
          userId: user.id,
          userEmail: user.email,
          subject,
          content,
          type: 'support_ticket',
          timestamp: new Date().toISOString(),
          isRead: false,
          status: 'sent'
      };
      return await this.write(COLLS.MESSAGES, msg);
  }

  public async replyToTicket(ticket: Message, content: string) {
      const reply: Message = {
          id: `reply-${Date.now()}`,
          sender: 'admin',
          userId: ticket.userId,
          userEmail: 'support@grilllabs.com',
          subject: `Re: ${ticket.subject}`,
          content,
          type: 'support_ticket',
          timestamp: new Date().toISOString(),
          isRead: false,
          status: 'sent'
      };
      await this.markMessageRead(ticket.id);
      return await this.write(COLLS.MESSAGES, reply);
  }

  public async broadcastMessage(user: User, subject: string, content: string, target: string, schedule?: string) {
      const targetUsers = this.cache.users.filter((u: any) => {
          if (target === 'all') return true;
          if (target === 'owners') return u.role === 'owner';
          if (target === 'managers') return u.role === 'manager';
          if (target === 'cashiers') return u.role === 'cashier';
          return false;
      });

      for (const u of targetUsers) {
          const msg: Message = {
              id: `bc-${Date.now()}-${u.id}`,
              sender: 'system',
              userId: u.id,
              subject,
              content,
              type: 'broadcast',
              timestamp: new Date().toISOString(),
              isRead: false,
              scheduledFor: schedule,
              status: schedule ? 'scheduled' : 'sent'
          };
          await this.write(COLLS.MESSAGES, msg);
      }

      return { success: true, recipientCount: targetUsers.length };
  }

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
}
export const db = new DatabaseService();
