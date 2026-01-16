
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
  private userProfileUnsub: (() => void) | null = null;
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
            
            onAuthStateChanged(this.auth, (user: any) => {
                if (user) {
                    this.currentUid = user.uid;
                    // CTO FIX: Reactive Profile Watcher
                    // Instead of a one-time getDoc, we listen to the user's specific doc.
                    // If it's slow to arrive or changes (e.g. role upgrade), we re-sync everything.
                    if (this.userProfileUnsub) this.userProfileUnsub();
                    
                    this.userProfileUnsub = onSnapshot(doc(this.db, COLLS.USERS, user.uid), (docSnap) => {
                        if (docSnap.exists()) {
                            const uData = docSnap.data() as User;
                            this.currentUserRole = uData.role;
                            const targetOwnerId = uData.ownerId || user.uid;
                            
                            // Re-init tunnels if the ownerId logic hasn't been established yet
                            this.setupCloudTunnels(targetOwnerId);
                        } else {
                            // Fallback for brand new accounts before setDoc completes
                            this.setupCloudTunnels(user.uid);
                        }
                    });
                } else {
                    this.currentUid = null;
                    this.currentUserRole = null;
                    if (this.userProfileUnsub) this.userProfileUnsub();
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

  private setupCloudTunnels(ownerId: string) {
      // Prevent redundant tunnel creation if already syncing this owner
      if ((this as any)._lastSyncedOwner === ownerId) return;
      (this as any)._lastSyncedOwner = ownerId;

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
          let q;
          if (this.currentUserRole === 'developer') {
              q = collection(this.db, coll);
          } else {
              q = query(collection(this.db, coll), where('ownerId', '==', ownerId));
          }
          this.addTunnel(q, key);
      });

      // Sync all users belonging to this business so we can see staff names
      this.addTunnel(query(collection(this.db, COLLS.USERS), where('ownerId', '==', ownerId)), 'users');
      
      // Personal messages tunnel
      this.addTunnel(query(collection(this.db, COLLS.MESSAGES), where('userId', '==', this.currentUid)), 'messages');
  }

  private addTunnel(queryRef: any, cacheKey: string) {
      const unsub = onSnapshot(queryRef, (snapshot) => {
          this.cache[cacheKey] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          this.notify();
      }, (err) => {
          console.warn(`[Tunnel Restricted] ${cacheKey}:`, err.message);
      });
      this.cloudUnsubscribers.push(unsub);
  }

  private clearCloudSync() {
      this.cloudUnsubscribers.forEach(u => u());
      this.cloudUnsubscribers = [];
      (this as any)._lastSyncedOwner = null;
  }

  public async write(coll: string, data: any) {
      if (this.useCloud) {
          if (!this.currentUid) throw new Error("Authentication required.");
          const ownerId = data.ownerId || (this.cache.users.find((u:any) => u.id === this.currentUid)?.ownerId) || this.currentUid;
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
              const newUser = { id: cred.user.uid, email, role: 'owner', createdAt: new Date().toISOString(), ownerId: cred.user.uid };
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
          const uid = cred.user.uid;
          this.currentUid = uid;
          this.currentUserRole = 'owner';
          
          const newUser = { id: uid, email: data.email, firstName: data.firstName, lastName: data.lastName, role: 'owner', createdAt: new Date().toISOString(), ownerId: uid };
          await setDoc(doc(this.db, COLLS.USERS, uid), newUser);

          const bizData = { 
            name: data.businessName, 
            address: data.businessAddress, 
            ownerId: uid,
            isSetupComplete: true 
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
            message: 'Enterprise Cloud Infrastructure Initialized',
            userName: `${data.firstName} ${data.lastName}`,
            userRole: 'owner',
            timestamp: new Date().toISOString(),
            ownerId: uid
          };
          await addDoc(collection(this.db, COLLS.ACTIVITY), activityData);

          this.cache.users = [newUser];
          this.cache.businesses = [{ id: bizRef.id, ...bizData }];
          this.cache.butcheries = [{ id: branchRef.id, ...branchData }];
          this.cache.activity = [activityData];
          this.notify();
          
          return { success: true, token: btoa(uid), user: newUser as User };
      } catch (e: any) { return { success: false, error: e.message }; }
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

  public async addInventoryItem(data: any, user: User) {
      const ownerId = user.ownerId || user.id;
      const docData = { ...data, ownerId, createdAt: new Date().toISOString() };
      const item = await this.write(COLLS.INVENTORY, docData);
      await this.write(COLLS.ACTIVITY, {
          butcheryId: data.butcheryId,
          type: 'stock',
          message: `Added new SKU: ${data.name} (${data.currentStockLevel}${data.unitOfMeasure === 'unit' ? 'ea' : 'kg'})`,
          userName: user.firstName || user.email,
          userRole: user.role,
          timestamp: new Date().toISOString(),
          ownerId
      });
      await this.write(COLLS.LOGS, {
          itemId: item.id,
          itemName: data.name,
          action: 'create',
          details: data,
          userId: user.id,
          userEmail: user.email,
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
      if (this.useCloud) {
          await sendPasswordResetEmail(this.auth, email);
      }
      return { success: true };
  }

  public async completeBusinessSetup(bizId: string, data: any) {
      await this.update(COLLS.BUSINESSES, bizId, {
          isSetupComplete: true,
          costingMethod: data.costingMethod
      });
      const butcheries = this.cache.butcheries.filter((b: any) => b.businessId === bizId);
      if (butcheries.length > 0) {
          await this.update(COLLS.BUTCHERIES, butcheries[0].id, {
              name: data.butcheryName,
              tradingHours: data.tradingHours
          });
      }
  }

  public getInventoryLogs(butcheryId: string): InventoryLog[] {
      const items = this.getInventory(butcheryId);
      const itemIds = items.map(i => i.id);
      return (this.cache.logs || []).filter((l: any) => itemIds.includes(l.itemId))
          .sort((a,b) => b.timestamp.localeCompare(a.timestamp));
  }

  public getBusinessById(id: string): Business | undefined {
      return this.cache.businesses.find((b: any) => b.id === id);
  }

  public exportInventoryToCSV(butcheryId: string): string {
      const items = this.getInventory(butcheryId);
      const headers = ['Name', 'Type', 'Stock', 'UOM', 'Cost', 'Price', 'Min Stock'];
      const rows = items.map(i => [
          i.name, i.type, i.currentStockLevel, i.unitOfMeasure, i.costPrice, i.pricePerUnit, i.minStockLevel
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
          const totalValue = (item.currentStockLevel * item.costPrice) + (quantity * costPrice);
          newCost = totalValue / newStock;
      }

      const batch: InventoryBatch = {
          id: `batch-${Date.now()}`,
          dateAdded: new Date().toISOString(),
          quantity,
          costPrice,
          supplier
      };

      await this.update(COLLS.INVENTORY, itemId, {
          currentStockLevel: newStock,
          costPrice: newCost,
          batches: [...(item.batches || []), batch]
      });

      await this.write(COLLS.LOGS, {
          itemId,
          itemName: item.name,
          action: 'receive_stock',
          details: { quantity, costPrice, supplier },
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          timestamp: new Date().toISOString()
      });
  }

  public async updateInventoryItem(id: string, data: Partial<InventoryItem>, user: User) {
      const item = this.cache.inventory.find((i: any) => i.id === id);
      await this.update(COLLS.INVENTORY, id, data);
      await this.write(COLLS.LOGS, {
          itemId: id,
          itemName: item?.name || 'Unknown Item',
          action: 'edit',
          changes: data,
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          timestamp: new Date().toISOString()
      });
  }

  public getUsers(ownerId?: string): User[] {
      if (!ownerId) return this.cache.users || [];
      return (this.cache.users || []).filter((u: any) => u.ownerId === ownerId || u.id === ownerId);
  }

  public async updateUser(id: string, data: Partial<User>) {
      await this.update(COLLS.USERS, id, data);
  }

  public async createUser(data: any, ownerId: string) {
      return await this.write(COLLS.USERS, { ...data, ownerId, createdAt: new Date().toISOString() });
  }

  public async deleteUser(id: string) {
      if (this.useCloud && !id.startsWith('loc-')) {
          await deleteDoc(doc(this.db, COLLS.USERS, id));
      }
      this.cache.users = (this.cache.users || []).filter((u: any) => u.id !== id);
      this.notify();
  }

  public getAllSupportTickets(): Message[] {
      return (this.cache.messages || []).filter((m: any) => m.type === 'support_ticket');
  }

  public getMessageAnalytics() {
      const msgs = this.cache.messages || [];
      const total = msgs.length;
      const read = msgs.filter((m: any) => m.isRead).length;
      return {
          totalSent: total,
          scheduledCount: msgs.filter((m: any) => m.status === 'scheduled').length,
          openRate: total > 0 ? Math.round((read / total) * 100) : 0
      };
  }

  public async markMessageRead(id: string) {
      await this.update(COLLS.MESSAGES, id, { isRead: true });
  }

  public async sendSupportMessage(user: User, subject: string, content: string) {
      return await this.write(COLLS.MESSAGES, {
          userId: user.id,
          userEmail: user.email,
          sender: 'user',
          subject,
          content,
          type: 'support_ticket',
          timestamp: new Date().toISOString(),
          isRead: false
      });
  }

  public async replyToTicket(ticket: Message, content: string) {
      await this.markMessageRead(ticket.id);
      return await this.write(COLLS.MESSAGES, {
          userId: ticket.userId,
          sender: 'admin',
          subject: `Re: ${ticket.subject}`,
          content,
          type: 'support_ticket',
          timestamp: new Date().toISOString(),
          isRead: false
      });
  }

  public async broadcastMessage(user: User, subject: string, content: string, target: string, scheduleDate?: string) {
      const usersToNotify = (this.cache.users || []).filter((u: any) => target === 'all' || u.role === target.slice(0, -1));
      for (const u of usersToNotify) {
          await this.write(COLLS.MESSAGES, {
              userId: u.id,
              sender: 'admin',
              subject,
              content,
              type: 'broadcast',
              timestamp: new Date().toISOString(),
              status: scheduleDate ? 'scheduled' : 'sent',
              scheduledFor: scheduleDate,
              isRead: false
          });
      }
      return { recipientCount: usersToNotify.length };
  }

  public exportSalesToCSV(butcheryId: string, start: string): string {
      const sales = this.getSales(butcheryId, start);
      const headers = ['Date', 'ID', 'Cashier', 'Method', 'Total'];
      const rows = sales.map(s => [
          new Date(s.timestamp).toLocaleString(), s.id, s.cashierName, s.paymentMethod, s.totalAmount
      ].join(','));
      return [headers.join(','), ...rows].join('\n');
  }

  public async createSale(data: any) {
      data.items.forEach((saleItem: any) => {
          const inv = this.cache.inventory.find((i: any) => i.id === saleItem.inventoryItemId);
          if (inv) {
              this.update(COLLS.INVENTORY, inv.id, { 
                  currentStockLevel: Math.max(0, inv.currentStockLevel - saleItem.quantity) 
              });
          }
      });
      return await this.write(COLLS.SALES, { ...data, timestamp: new Date().toISOString() });
  }

  public getInventory(butcheryId: string): InventoryItem[] { return (this.cache.inventory || []).filter((i: any) => i.butcheryId === butcheryId); }
  public getSales(butcheryId: string, start?: string): Sale[] { 
      let s = (this.cache.sales || []).filter((x: any) => x.butcheryId === butcheryId);
      if (start) s = s.filter((x: any) => x.timestamp >= start);
      return s.sort((a,b) => b.timestamp.localeCompare(a.timestamp));
  }
  public getAllButcheriesForUser(user: User): Butchery[] { return (this.cache.butcheries || []).filter((b: any) => b.ownerId === user.ownerId || b.ownerId === user.id || user.role === 'developer'); }
  public getButcheryById(id: string): Butchery | undefined { return (this.cache.butcheries || []).find((b: any) => b.id === id); }
  public getBusinesses(uid: string): Business[] { return (this.cache.businesses || []).filter((b: any) => b.ownerId === uid); }
  public getUnreadCount(uid: string) { return (this.cache.messages || []).filter((m: any) => !m.isRead && m.sender !== 'user' && m.userId === uid).length; }
  public getUserMessages(uid: string) { return (this.cache.messages || []).filter((m: any) => m.userId === uid); }
  public getActivities(bid: string, limit?: number) { 
      let a = (this.cache.activity || []).filter((a: any) => a.butcheryId === bid);
      a.sort((x: any, y: any) => new Date(y.timestamp).getTime() - new Date(x.timestamp).getTime());
      if (limit) a = a.slice(0, limit);
      return a;
  }
  public getTradingStatus(bid: string) { return { status: 'open', message: 'Online' }; }
  
  // CTO FIX: Precise identity verification
  public verifyToken(t: string) { 
    try {
        const uid = atob(t);
        // We look specifically for the UID from the token, not just the first user in cache
        return (this.cache.users || []).find((u: any) => u.id === uid) || null; 
    } catch { return null; }
  }

  public subscribe(l: () => void) { this.listeners.push(l); return () => { this.listeners = this.listeners.filter(i => i !== l); }; }
  public notify() { this.listeners.forEach(l => l()); this.saveToStorage(); }
  private saveToStorage() { localStorage.setItem('grill_db', JSON.stringify(this.cache)); }
  private loadFromStorage() { const d = localStorage.getItem('grill_db'); if (d) this.cache = JSON.parse(d); }
}
export const db = new DatabaseService();
