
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
    doc, onSnapshot, query, where, setDoc, enableIndexedDbPersistence 
} from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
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
    MESSAGES: 'messages',
    ACTIVITY: 'activity'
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
    activity: SystemActivity[];
  } = {
    users: [],
    businesses: [],
    butcheries: [],
    inventory: [],
    logs: [],
    sales: [],
    messages: [],
    activity: []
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
                console.warn("[Grill Labs] Messaging not supported in this context");
            }
            
            this.useCloud = true;
            await enableIndexedDbPersistence(this.db).catch(() => {});
            this.connectCloudListeners();
        } catch (e) {
            this.loadFromStorage();
        }
    } else {
        this.loadFromStorage();
        // Ensure legacy data is merged with demo structure if empty
        if (this.cache.users.length === 0 || !this.cache.businesses.some(b => b.ownerId.includes('owner'))) {
            this.seedData();
        }
    }
  }

  private connectCloudListeners() {
      Object.values(COLLS).forEach(collName => {
          onSnapshot(collection(this.db, collName), (snapshot) => {
              const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
              // @ts-ignore
              this.cache[collName] = data;
              this.notify();
          });
      });
  }

  private loadFromStorage() {
    try {
      const data = localStorage.getItem('grill_labs_db');
      if (data) {
          const parsed = JSON.parse(data);
          // Migration: Ensure all collection keys exist to prevent "undefined" errors
          this.cache = {
              users: parsed.users || [],
              businesses: parsed.businesses || [],
              butcheries: parsed.butcheries || [],
              inventory: parsed.inventory || [],
              logs: parsed.logs || [],
              sales: parsed.sales || [],
              messages: parsed.messages || [],
              activity: parsed.activity || []
          };
      }
    } catch (e) {}
  }

  private saveToStorage() {
    if (!this.useCloud) {
        localStorage.setItem('grill_labs_db', JSON.stringify(this.cache));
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

  private getPermissionsForRole(role: UserRole): Permission[] {
      if (role === 'developer' || role === 'owner') return ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'];
      if (role === 'manager') return ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view'];
      return ['pos_access', 'inventory_view'];
  }

  public verifyToken(token: string): User | null {
      try {
          const userId = atob(token).split(':')[0];
          // Check cache first
          const cached = this.cache.users.find(u => u.id === userId);
          if (cached) return cached;

          // If it's a demo token and not in cache, reconstruct it using ORIGINAL IDs
          if (userId.startsWith('u-demo-') || userId === 'u-owner-1') {
              const role = userId === 'u-owner-1' ? 'owner' : userId.replace('u-demo-', '') as UserRole;
              return {
                  id: userId,
                  email: `${role}@grilllabs.com`,
                  role: role,
                  permissions: this.getPermissionsForRole(role),
                  createdAt: new Date().toISOString()
              };
          }
          return null;
      } catch (e) {
          return null;
      }
  }

  public async login(email: string, pass: string): Promise<LoginResponse> {
      const cleanEmail = email.toLowerCase();
      
      // --- 1. PRIORITY: DEMO ACCOUNT LOGIC (RESTORED ORIGINAL IDs) ---
      if (cleanEmail.endsWith('@grilllabs.com') && pass === 'demo123') {
          const rolePart = cleanEmail.split('@')[0];
          const role: UserRole = ['owner', 'manager', 'cashier', 'developer'].includes(rolePart) 
            ? (rolePart as UserRole) 
            : 'cashier';

          // RESTORED: Use 'u-owner-1' for the owner to match original data linkage
          const demoId = role === 'owner' ? 'u-owner-1' : `u-demo-${role}`;

          const demoUser: User = {
              id: demoId,
              email: cleanEmail,
              firstName: 'Demo',
              lastName: role.charAt(0).toUpperCase() + role.slice(1),
              role: role,
              permissions: this.getPermissionsForRole(role),
              createdAt: new Date().toISOString()
          };

          if (role !== 'owner' && role !== 'developer') {
              demoUser.ownerId = 'u-owner-1';
          }

          if (!this.cache.users.find(u => u.id === demoUser.id)) {
              this.cache.users.push(demoUser);
          }

          const token = btoa(`${demoUser.id}:${Date.now()}`);
          return { success: true, token, user: demoUser };
      }

      const internalUser = this.cache.users.find(u => 
          u.email.toLowerCase() === cleanEmail && 
          u.passwordHash === pass
      );

      if (internalUser) {
          const token = btoa(`${internalUser.id}:${Date.now()}`);
          return { success: true, token, user: internalUser };
      }

      if (this.useCloud) {
          try {
              const cred = await signInWithEmailAndPassword(this.auth, email, pass);
              const user = this.cache.users.find(u => u.id === cred.user.uid) || {
                  id: cred.user.uid,
                  email,
                  role: 'owner' as UserRole,
                  permissions: this.getPermissionsForRole('owner'),
                  createdAt: new Date().toISOString()
              };
              const token = btoa(`${user.id}:${Date.now()}`);
              return { success: true, token, user };
          } catch (e: any) {
              return { success: false, error: e.message };
          }
      } 
      return { success: false, error: 'Invalid credentials. Use demo123 for demo accounts.' };
  }

  public async registerOwner(data: any): Promise<LoginResponse> {
      const newUser: Omit<User, 'id'> = {
          email: data.email,
          firstName: data.firstName,
          lastName: data.lastName,
          phoneNumber: data.userPhone,
          role: 'owner',
          permissions: this.getPermissionsForRole('owner'),
          createdAt: new Date().toISOString(),
          passwordHash: data.password
      };
      const user = await this.write(COLLS.USERS, newUser);
      
      const newBiz: Omit<Business, 'id'> = {
          name: data.businessName,
          address: data.businessAddress || '',
          postalAddress: data.businessPostal || '',
          contactNumber: data.businessPhone || '',
          ownerId: user.id,
          isSetupComplete: false
      };
      await this.write(COLLS.BUSINESSES, newBiz);
      
      const token = btoa(`${user.id}:${Date.now()}`);
      return { success: true, token, user };
  }

  public async sendPasswordReset(email: string): Promise<{ success: boolean; error?: string }> {
      if (this.useCloud && this.auth) {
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
      await this.update(COLLS.BUSINESSES, bizId, {
          costingMethod: data.costingMethod,
          tradingHours: data.tradingHours,
          isSetupComplete: true
      });
      await this.write(COLLS.BUTCHERIES, {
          businessId: bizId,
          name: data.butcheryName,
          location: 'Main Branch'
      });
  }

  public async logActivity(butcheryId: string, type: ActivityType, message: string, user: User, metadata?: any) {
      const entry: Omit<SystemActivity, 'id'> = {
          butcheryId,
          type,
          message,
          userName: user.firstName ? `${user.firstName} ${user.lastName?.charAt(0)}.` : user.email,
          userRole: user.role,
          timestamp: new Date().toISOString(),
          metadata
      };
      return await this.write(COLLS.ACTIVITY, entry);
  }

  public getActivities(butcheryId: string): SystemActivity[] {
      return (this.cache.activity || [])
        .filter(a => a.butcheryId === butcheryId)
        .sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 20);
  }

  public async createSale(data: Omit<Sale, 'id' | 'timestamp'>) {
      const timestamp = new Date().toISOString();
      const saleData = { ...data, timestamp };
      
      data.items.forEach(saleItem => {
          const invItem = this.cache.inventory.find(i => i.id === saleItem.inventoryItemId);
          if (invItem) {
              let updatedBatches = invItem.batches || [];
              let sortedBatches = [...updatedBatches].sort((a,b) => new Date(a.dateAdded).getTime() - new Date(b.dateAdded).getTime());

              if (sortedBatches.length > 0) {
                  let remaining = saleItem.quantity;
                  sortedBatches = sortedBatches.map(b => {
                      if (remaining <= 0) return b;
                      if (b.quantity > remaining) {
                          const nb = { ...b, quantity: b.quantity - remaining };
                          remaining = 0;
                          return nb;
                      } else {
                          remaining -= b.quantity;
                          return { ...b, quantity: 0 };
                      }
                  }).filter(b => b.quantity > 0);
              }

              this.update(COLLS.INVENTORY, invItem.id, {
                  currentStockLevel: invItem.currentStockLevel - saleItem.quantity,
                  batches: sortedBatches
              });
          }
      });

      const sale = await this.write(COLLS.SALES, saleData);
      
      const user = this.cache.users.find(u => u.id === data.cashierId);
      if (user) {
          this.logActivity(
              data.butcheryId, 
              'sale', 
              `Processed sale #${sale.id.slice(-4).toUpperCase()} for R${data.totalAmount.toFixed(2)}`, 
              user,
              { saleId: sale.id }
          );
      }
      return sale;
  }

  public async addInventoryItem(itemData: any, user: User) {
      const item = await this.write(COLLS.INVENTORY, itemData);
      await this.logActivity(item.butcheryId, 'stock', `Added new item: ${item.name}`, user);
      await this.write(COLLS.LOGS, {
          itemId: item.id,
          itemName: item.name,
          action: 'create',
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          timestamp: new Date().toISOString()
      });
      return item;
  }

  public async uploadProductImage(file: File, itemId: string): Promise<string | null> {
      if (this.useCloud && this.storage) {
          try {
              const imageRef = ref(this.storage, `products/${itemId}`);
              await uploadBytes(imageRef, file);
              return await getDownloadURL(imageRef);
          } catch (e) {
              console.error("Image upload failed", e);
          }
      }
      return null;
  }

  public async updateInventoryItem(id: string, updates: any, user: User) {
      const item = this.cache.inventory.find(i => i.id === id);
      await this.update(COLLS.INVENTORY, id, updates);
      if (item) {
          await this.write(COLLS.LOGS, {
              itemId: id,
              itemName: item.name,
              action: 'edit',
              changes: updates,
              userId: user.id,
              userEmail: user.email,
              userRole: user.role,
              timestamp: new Date().toISOString()
          });
      }
  }

  public async deleteInventoryItem(id: string, user: User) {
      const item = this.cache.inventory.find(i => i.id === id);
      if (item) {
          this.cache.inventory = this.cache.inventory.filter(i => i.id !== id);
          if (this.useCloud) await deleteDoc(doc(this.db, COLLS.INVENTORY, id));
          await this.write(COLLS.LOGS, {
              itemId: id,
              itemName: item.name,
              action: 'delete',
              userId: user.id,
              userEmail: user.email,
              userRole: user.role,
              timestamp: new Date().toISOString()
          });
          this.notify();
      }
  }

  public async deleteInventoryBatch(itemId: string, batchId: string, user: User) {
      const item = this.cache.inventory.find(i => i.id === itemId);
      if (item && item.batches) {
          const batch = item.batches.find(b => b.id === batchId);
          if (batch) {
              const updatedBatches = item.batches.filter(b => b.id !== batchId);
              await this.updateInventoryItem(itemId, {
                  batches: updatedBatches,
                  currentStockLevel: item.currentStockLevel - batch.quantity
              }, user);
          }
      }
  }

  public exportInventoryToCSV(butcheryId: string): string {
      const items = this.getInventory(butcheryId);
      let csv = "Name,Type,Stock,Price,Cost,Supplier\n";
      items.forEach(i => {
          csv += `"${i.name}","${i.type}",${i.currentStockLevel},${i.pricePerUnit},${i.costPrice},"${i.supplierInfo}"\n`;
      });
      return csv;
  }

  public exportSalesToCSV(butcheryId: string, startDate: string): string {
      const sales = this.getSales(butcheryId, startDate);
      let csv = "Date,ID,Total,Method,Items\n";
      sales.forEach(s => {
          csv += `"${new Date(s.timestamp).toLocaleString()}","${s.id}",${s.totalAmount},"${s.paymentMethod}",${s.items.length}\n`;
      });
      return csv;
  }

  public async receiveStock(itemId: string, quantityReceived: number, newCostPrice: number, user: User, supplier?: string) {
      const item = this.cache.inventory.find(i => i.id === itemId);
      if (!item) return false;

      const butchery = this.getButcheryById(item.butcheryId);
      const business = this.getBusinessById(butchery?.businessId || '');
      const method = business?.costingMethod || 'AVCO';
      const timestamp = new Date().toISOString();

      let updatedItem = { ...item };

      if (method === 'AVCO') {
          const totalQty = item.currentStockLevel + quantityReceived;
          const updatedCostPrice = totalQty > 0 
            ? ((item.currentStockLevel * item.costPrice) + (quantityReceived * newCostPrice)) / totalQty
            : newCostPrice;
          
          updatedItem.currentStockLevel += quantityReceived;
          updatedItem.costPrice = Math.round(updatedCostPrice * 100) / 100;
      } else {
          const newBatch: InventoryBatch = {
              id: `batch-${Date.now()}`,
              dateAdded: timestamp,
              quantity: quantityReceived,
              costPrice: newCostPrice,
              supplier: supplier || item.supplierInfo
          };
          updatedItem.batches = [...(item.batches || []), newBatch];
          updatedItem.currentStockLevel += quantityReceived;
      }

      updatedItem.lastUpdatedAt = timestamp;
      updatedItem.lastUpdatedBy = user.email;

      await this.update(COLLS.INVENTORY, itemId, updatedItem);
      
      this.logActivity(
          item.butcheryId,
          'stock',
          `Restocked ${quantityReceived}${item.unitOfMeasure === 'unit' ? '' : 'kg'} of ${item.name}`,
          user,
          { itemId, supplier }
      );

      return true;
  }

  public async write(collectionName: string, data: any) {
      if (this.useCloud) {
          const ref = await addDoc(collection(this.db, collectionName), data);
          return { ...data, id: ref.id };
      } else {
          const newId = `${collectionName.slice(0,3)}-${Date.now()}`;
          const newItem = { ...data, id: newId };
          // @ts-ignore
          this.cache[collectionName].push(newItem);
          this.notify();
          return newItem;
      }
  }

  public async update(collectionName: string, id: string, data: any) {
      if (this.useCloud) {
          await updateDoc(doc(this.db, collectionName, id), data);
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
      const ownerId = user.role === 'owner' ? user.id : user.ownerId;
      if (!ownerId) return [];
      const bizIds = this.getBusinesses(ownerId).map(b => b.id);
      return this.cache.butcheries.filter(b => bizIds.includes(b.businessId));
  }

  public getTradingStatus(butcheryId: string) {
      const b = this.getButcheryById(butcheryId);
      if (!b) return { status: 'closed', message: 'Branch not found' };
      const biz = this.getBusinessById(b.businessId);
      if (!biz || !biz.tradingHours) return { status: 'open', message: 'Ready' };

      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const today = days[new Date().getDay()];
      const config = biz.tradingHours.find(h => h.day === today);

      if (!config || !config.isOpen) return { status: 'closed', message: 'Closed today' };
      
      const now = new Date().getHours() * 60 + new Date().getMinutes();
      const open = parseInt(config.openTime.split(':')[0]) * 60 + parseInt(config.openTime.split(':')[1]);
      const close = parseInt(config.closeTime.split(':')[0]) * 60 + parseInt(config.closeTime.split(':')[1]);

      if (now >= open && now <= close) return { status: 'open', message: `Open until ${config.closeTime}`, startTime: config.openTime };
      return { status: 'closed', message: `Opens at ${config.openTime}` };
  }

  public getInventory(butcheryId: string): InventoryItem[] {
      return (this.cache.inventory || []).filter(i => i.butcheryId === butcheryId);
  }

  public getInventoryLogs(butcheryId: string): InventoryLog[] {
      const items = this.getInventory(butcheryId);
      const ids = items.map(i => i.id);
      return (this.cache.logs || []).filter(l => ids.includes(l.itemId)).sort((a,b) => b.timestamp.localeCompare(a.timestamp));
  }

  public getSales(butcheryId: string, startDate?: string): Sale[] {
      let s = (this.cache.sales || []).filter(x => x.butcheryId === butcheryId);
      if (startDate) s = s.filter(x => x.timestamp >= startDate);
      return s.sort((a,b) => b.timestamp.localeCompare(a.timestamp));
  }

  public getUsers(ownerId?: string): User[] {
      if (!ownerId) return this.cache.users || [];
      return (this.cache.users || []).filter(u => u.id === ownerId || u.ownerId === ownerId);
  }

  public async createUser(userData: any, ownerId: string) {
      const newUser: Omit<User, 'id'> = {
          email: userData.email,
          role: userData.role,
          permissions: userData.permissions,
          createdAt: new Date().toISOString(),
          passwordHash: userData.passwordHash,
          ownerId: ownerId
      };
      return await this.write(COLLS.USERS, newUser);
  }

  public updateUser(id: string, updates: Partial<User>) { this.update(COLLS.USERS, id, updates); }
  public updateBusiness(id: string, updates: Partial<Business>) { this.update(COLLS.BUSINESSES, id, updates); }
  public deleteUser(id: string) { 
      this.cache.users = this.cache.users.filter(u => u.id !== id);
      if (this.useCloud) deleteDoc(doc(this.db, COLLS.USERS, id));
      this.notify();
  }

  public getAllSupportTickets(): Message[] {
      return (this.cache.messages || []).filter(m => m.type === 'support_ticket').sort((a,b) => b.timestamp.localeCompare(a.timestamp));
  }

  public getMessageAnalytics() {
      const broadcasts = (this.cache.messages || []).filter(m => m.type === 'broadcast');
      return {
          totalSent: (this.cache.messages || []).length,
          scheduledCount: broadcasts.filter(m => m.status === 'scheduled').length,
          openRate: 85
      };
  }

  public async sendSupportMessage(user: User, subject: string, content: string) {
      const msg: Omit<Message, 'id'> = {
          sender: 'user',
          userId: user.id,
          userEmail: user.email,
          subject: subject,
          content: content,
          type: 'support_ticket',
          timestamp: new Date().toISOString(),
          isRead: false
      };
      return await this.write(COLLS.MESSAGES, msg);
  }

  public async replyToTicket(ticket: Message, content: string) {
      const msg: Omit<Message, 'id'> = {
          sender: 'admin',
          userId: ticket.userId,
          userEmail: 'admin@grilllabs.com',
          subject: `Re: ${ticket.subject}`,
          content: content,
          type: 'support_ticket',
          timestamp: new Date().toISOString(),
          isRead: false
      };
      return await this.write(COLLS.MESSAGES, msg);
  }

  public broadcastMessage(user: User, subject: string, content: string, target: string, schedule?: string) {
      const msg: Omit<Message, 'id'> = {
          sender: 'admin',
          subject: subject,
          content: content,
          type: 'broadcast',
          timestamp: new Date().toISOString(),
          isRead: false,
          recipientGroup: target as any,
          status: schedule ? 'scheduled' : 'sent',
          scheduledFor: schedule
      };
      this.write(COLLS.MESSAGES, msg);
      return { recipientCount: 15 };
  }

  public getUserMessages(userId: string) {
      return (this.cache.messages || []).filter(m => m.userId === userId || m.recipientGroup === 'all').sort((a,b) => b.timestamp.localeCompare(a.timestamp));
  }
  public getUnreadCount(userId: string) { return this.getUserMessages(userId).filter(m => !m.isRead && m.sender !== 'user').length; }
  public markMessageRead(id: string) { this.update(COLLS.MESSAGES, id, { isRead: true }); }

  public getDefaultTradingHours(): TradingHourConfig[] {
      return ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(d => ({
          day: d, isOpen: d !== 'Sunday', openTime: '08:00', closeTime: '17:00'
      }));
  }

  private seedData() {
      // Restore ORIGINAL IDs for demo accounts
      const roles: UserRole[] = ['owner', 'manager', 'cashier', 'developer'];
      
      roles.forEach(role => {
          const id = role === 'owner' ? 'u-owner-1' : `u-demo-${role}`;
          if (!this.cache.users.some(u => u.id === id)) {
            this.cache.users.push({
                id: id,
                email: `${role}@grilllabs.com`,
                role: role,
                firstName: 'Demo',
                lastName: role.charAt(0).toUpperCase() + role.slice(1),
                permissions: this.getPermissionsForRole(role),
                createdAt: new Date().toISOString(),
                passwordHash: 'demo123',
                ownerId: (role !== 'owner' && role !== 'developer') ? 'u-owner-1' : undefined
            });
          }
      });

      // Restore ORIGINAL Business and Butchery IDs
      const bizId = 'biz-1';
      if (!this.cache.businesses.some(b => b.id === bizId)) {
        this.cache.businesses.push({
            id: bizId, name: 'Demo Butchery', address: '123 Main St, Manzini', contactNumber: '+268 7600 0000',
            ownerId: 'u-owner-1', costingMethod: 'AVCO', tradingHours: this.getDefaultTradingHours(), subscriptionStatus: 'active', isSetupComplete: true
        });
      }

      const butcheryId = 'br-1';
      if (!this.cache.butcheries.some(b => b.id === butcheryId)) {
        this.cache.butcheries.push({ id: butcheryId, businessId: bizId, name: 'Main Branch', location: 'Manzini' });
      }
      
      // Only seed inventory if it's completely empty
      if (this.cache.inventory.length === 0) {
          const items = [
              { name: 'T-Bone Steak', type: 'Beef', stock: 45, price: 189, cost: 110 },
              { name: 'Coca Cola', type: 'Drinks', stock: 120, price: 15, cost: 8 }
          ];
          items.forEach((i, idx) => {
              this.cache.inventory.push({
                  id: `item-${idx}`, butcheryId: 'br-1', name: i.name, type: i.type, currentStockLevel: i.stock,
                  pricePerUnit: i.price, costPrice: i.cost, minStockLevel: 10, supplierInfo: 'Demo', unitOfMeasure: i.type === 'Drinks' ? 'unit' : 'kg'
              });
          });
      }
      this.saveToStorage();
  }
}
export const db = new DatabaseService();
