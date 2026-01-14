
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
  private connectionStatus: 'testing' | 'connected' | 'disconnected' | 'permission-denied' = 'testing';

  constructor() {}

  public get isCloudActive(): boolean {
      return this.useCloud;
  }

  public get cloudStatus() {
      return this.connectionStatus;
  }

  // Weight Precision (Grams)
  private p(num: number): number {
    return Math.round(num * 1000) / 1000;
  }

  // Currency Precision (Cents)
  private cur(num: number): number {
    return Math.round(num * 100) / 100;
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
                console.warn("[Grill Labs] Messaging not supported");
            }
            
            this.useCloud = true;
            await enableIndexedDbPersistence(this.db).catch(() => {});
            this.connectCloudListeners();
            this.connectionStatus = 'connected';
        } catch (e) {
            console.error("Cloud init failed, falling back to local storage", e);
            this.useCloud = false;
            this.connectionStatus = 'disconnected';
            this.loadFromStorage();
        }
    } else {
        this.loadFromStorage();
        this.connectionStatus = 'disconnected';
    }

    if (this.cache.users.length === 0) {
        this.seedData();
    }
  }

  public async verifySecurityHandshake(uid: string): Promise<{ success: boolean; error?: string }> {
      if (!this.useCloud) return { success: true };
      try {
          const userDoc = await getDoc(doc(this.db, COLLS.USERS, uid));
          if (userDoc.exists()) {
              this.connectionStatus = 'connected';
              return { success: true };
          } else {
              this.connectionStatus = 'permission-denied';
              return { success: false, error: "Auth UID exists, but no Firestore document found at users/" + uid };
          }
      } catch (e: any) {
          this.connectionStatus = 'permission-denied';
          return { success: false, error: e.message };
      }
  }

  private connectCloudListeners() {
      Object.keys(COLLS).forEach(key => {
          const collName = (COLLS as any)[key];
          onSnapshot(collection(this.db, collName), (snapshot) => {
              const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
              (this.cache as any)[collName] = data;
              this.notify();
          }, (error) => {
              if (error.message.includes("permission-denied")) {
                  console.warn(`[Security] Access restricted to ${collName}. Rules working correctly.`);
                  this.connectionStatus = 'permission-denied';
                  this.notify();
              }
          });
      });
  }

  private loadFromStorage() {
    try {
      const data = localStorage.getItem('grill_labs_db');
      if (data) {
          const parsed = JSON.parse(data);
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
    this.saveToStorage();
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
          const cached = this.cache.users.find(u => u.id === userId);
          if (cached) return cached;
          return null;
      } catch (e) { return null; }
  }

  public async login(email: string, pass: string): Promise<LoginResponse> {
      const cleanEmail = email.toLowerCase();
      if (cleanEmail.endsWith('@grilllabs.com') && pass === 'demo123') {
          const rolePart = cleanEmail.split('@')[0];
          const role: UserRole = ['owner', 'manager', 'cashier', 'developer'].includes(rolePart) ? (rolePart as UserRole) : 'cashier';
          const demoId = role === 'owner' ? 'u-owner-1' : `u-demo-${role}`;
          const demoUser: User = {
              id: demoId, email: cleanEmail, firstName: 'Demo', lastName: role.charAt(0).toUpperCase() + role.slice(1),
              role, permissions: this.getPermissionsForRole(role), createdAt: new Date().toISOString()
          };
          if (role !== 'owner' && role !== 'developer') demoUser.ownerId = 'u-owner-1';
          if (!this.cache.users.find(u => u.id === demoUser.id)) {
              this.cache.users.push(demoUser);
              this.notify();
          }
          return { success: true, token: btoa(`${demoUser.id}:${Date.now()}`), user: demoUser };
      }

      if (this.useCloud) {
          try {
              const cred = await signInWithEmailAndPassword(this.auth, email, pass);
              // Force security handshake
              await this.verifySecurityHandshake(cred.user.uid);
              
              const user = this.cache.users.find(u => u.id === cred.user.uid);
              if (user) {
                  return { success: true, token: btoa(`${user.id}:${Date.now()}`), user };
              }
              
              const tempUser: User = {
                  id: cred.user.uid, email, role: 'owner' as UserRole,
                  permissions: this.getPermissionsForRole('owner'), createdAt: new Date().toISOString()
              };
              // Add to cache immediately to avoid empty auth states
              this.cache.users.push(tempUser);
              return { success: true, token: btoa(`${tempUser.id}:${Date.now()}`), user: tempUser };
          } catch (e: any) { return { success: false, error: e.message }; }
      } 

      const internal = this.cache.users.find(u => u.email.toLowerCase() === cleanEmail && u.passwordHash === pass);
      if (internal) return { success: true, token: btoa(`${internal.id}:${Date.now()}`), user: internal };
      
      return { success: false, error: 'Invalid credentials.' };
  }

  public async registerOwner(data: any): Promise<LoginResponse> {
      if (this.useCloud) {
          try {
              const cred = await createUserWithEmailAndPassword(this.auth, data.email, data.password);
              const uid = cred.user.uid;
              
              const newUser: User = {
                  id: uid, email: data.email, firstName: data.firstName, lastName: data.lastName,
                  phoneNumber: data.userPhone, role: 'owner', permissions: this.getPermissionsForRole('owner'),
                  createdAt: new Date().toISOString()
              };
              
              await setDoc(doc(this.db, COLLS.USERS, uid), newUser);
              this.cache.users.push(newUser);
              
              const newBiz = {
                  name: data.businessName, address: data.businessAddress || '', postalAddress: data.businessPostal || '',
                  contactNumber: data.businessPhone || '', ownerId: uid, isSetupComplete: false
              };
              const bizRef = await addDoc(collection(this.db, COLLS.BUSINESSES), newBiz);
              this.cache.businesses.push({ ...newBiz, id: bizRef.id });

              this.notify();
              return { success: true, token: btoa(`${uid}:${Date.now()}`), user: newUser };
          } catch (e: any) { return { success: false, error: e.message }; }
      }

      const newUser: User = {
          id: `u-${Date.now()}`, email: data.email, firstName: data.firstName, lastName: data.lastName,
          phoneNumber: data.userPhone, role: 'owner', permissions: this.getPermissionsForRole('owner'),
          createdAt: new Date().toISOString(), passwordHash: data.password
      };
      this.cache.users.push(newUser);
      const newBiz: Business = {
          id: `biz-${Date.now()}`, name: data.businessName, address: data.businessAddress || '', postalAddress: data.businessPostal || '',
          contactNumber: data.businessPhone || '', ownerId: newUser.id, isSetupComplete: false
      };
      this.cache.businesses.push(newBiz);
      this.notify();
      return { success: true, token: btoa(`${newUser.id}:${Date.now()}`), user: newUser };
  }

  public async sendPasswordReset(email: string): Promise<{ success: boolean; error?: string }> {
      if (this.useCloud && this.auth) {
          try { await sendPasswordResetEmail(this.auth, email); return { success: true }; }
          catch (e: any) { return { success: false, error: e.message }; }
      }
      return { success: true };
  }

  public async logActivity(butcheryId: string, type: ActivityType, message: string, user: User, metadata?: any) {
      const entry: Omit<SystemActivity, 'id'> = {
          butcheryId, type, message,
          userName: user.firstName ? `${user.firstName} ${user.lastName?.charAt(0)}.` : user.email.split('@')[0],
          userRole: user.role, timestamp: new Date().toISOString(), metadata
      };
      return await this.write(COLLS.ACTIVITY, entry);
  }

  public getActivities(butcheryId: string, limit?: number): SystemActivity[] {
      let list = (this.cache.activity || [])
        .filter(a => a.butcheryId === butcheryId)
        .sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      
      if (limit) list = list.slice(0, limit);
      return list;
  }

  public async createSale(data: Omit<Sale, 'id' | 'timestamp'>) {
      const timestamp = new Date().toISOString();
      const processedItems = [...data.items];
      
      processedItems.forEach(saleItem => {
          const invItem = this.cache.inventory.find(i => i.id === saleItem.inventoryItemId);
          if (invItem) {
              const qtyToDeduct = this.p(saleItem.quantity);
              let sortedBatches = [...(invItem.batches || [])].sort((a,b) => new Date(a.dateAdded).getTime() - new Date(b.dateAdded).getTime());
              
              if (sortedBatches.length > 0) {
                  let remainingToDeduct = qtyToDeduct;
                  let totalCostForDeduction = 0;
                  const updatedBatches: InventoryBatch[] = [];

                  for (let b of sortedBatches) {
                      if (remainingToDeduct <= 0) {
                          updatedBatches.push(b);
                          continue;
                      }

                      if (b.quantity > remainingToDeduct) {
                          totalCostForDeduction += (remainingToDeduct * b.costPrice);
                          updatedBatches.push({ ...b, quantity: this.p(b.quantity - remainingToDeduct) });
                          remainingToDeduct = 0;
                      } else {
                          totalCostForDeduction += (b.quantity * b.costPrice);
                          remainingToDeduct = this.p(remainingToDeduct - b.quantity);
                      }
                  }
                  
                  saleItem.costPrice = qtyToDeduct > 0 ? this.cur(totalCostForDeduction / qtyToDeduct) : invItem.costPrice;
                  const nextBatch = updatedBatches[0];
                  const nextDisplayCost = nextBatch ? nextBatch.costPrice : invItem.costPrice;

                  this.update(COLLS.INVENTORY, invItem.id, {
                      currentStockLevel: this.p(Math.max(0, invItem.currentStockLevel - qtyToDeduct)),
                      batches: updatedBatches,
                      costPrice: this.cur(nextDisplayCost)
                  });
              } else {
                  this.update(COLLS.INVENTORY, invItem.id, {
                      currentStockLevel: this.p(Math.max(0, invItem.currentStockLevel - qtyToDeduct))
                  });
              }
          }
      });

      const sale = await this.write(COLLS.SALES, { ...data, items: processedItems, timestamp });
      const user = this.cache.users.find(u => u.id === data.cashierId);
      if (user) {
          await this.logActivity(
              data.butcheryId, 'sale', 
              `Processed sale #${sale.id.slice(-4).toUpperCase()} for R${data.totalAmount.toFixed(2)}`, 
              user, { saleId: sale.id }
          );
      }
      return sale;
  }

  public async addInventoryItem(itemData: any, user: User) {
      const itemDataPrecision = {
          ...itemData,
          currentStockLevel: this.p(itemData.currentStockLevel),
          minStockLevel: this.p(itemData.minStockLevel),
          maxStockLevel: itemData.maxStockLevel ? this.p(itemData.maxStockLevel) : undefined,
          costPrice: this.cur(itemData.costPrice)
      };
      const item = await this.write(COLLS.INVENTORY, itemDataPrecision);
      await this.logActivity(item.butcheryId, 'stock', `Added item: ${item.name}`, user);
      await this.write(COLLS.LOGS, {
          itemId: item.id, itemName: item.name, action: 'create', userId: user.id,
          userEmail: user.email, userRole: user.role, timestamp: new Date().toISOString()
      });
      return item;
  }

  public async uploadProductImage(file: File, itemId: string): Promise<string | null> {
      if (this.useCloud && this.storage) {
          try {
              const imageRef = ref(this.storage, `products/${itemId}`);
              await uploadBytes(imageRef, file);
              return await getDownloadURL(imageRef);
          } catch (e) { console.error("Image upload failed", e); }
      }
      return null;
  }

  public async updateInventoryItem(id: string, updates: any, user: User) {
      const item = this.cache.inventory.find(i => i.id === id);
      const precisionUpdates = { ...updates };
      if (updates.currentStockLevel !== undefined) precisionUpdates.currentStockLevel = this.p(updates.currentStockLevel);
      if (updates.minStockLevel !== undefined) precisionUpdates.minStockLevel = this.p(updates.minStockLevel);
      if (updates.costPrice !== undefined) precisionUpdates.costPrice = this.cur(updates.costPrice);
      if (updates.pricePerUnit !== undefined) precisionUpdates.pricePerUnit = this.cur(updates.pricePerUnit);
      
      await this.update(COLLS.INVENTORY, id, precisionUpdates);
      if (item) {
          await this.write(COLLS.LOGS, {
              itemId: id, itemName: item.name, action: 'edit', changes: precisionUpdates,
              userId: user.id, userEmail: user.email, userRole: user.role, timestamp: new Date().toISOString()
          });
      }
  }

  public async receiveStock(itemId: string, quantityReceived: number, newCostPrice: number, user: User, supplier?: string) {
      const item = this.cache.inventory.find(i => i.id === itemId);
      if (!item) return false;
      const butchery = this.getButcheryById(item.butcheryId);
      const business = this.getBusinessById(butchery?.businessId || '');
      const method = business?.costingMethod || 'AVCO';
      const timestamp = new Date().toISOString();
      let updatedItem = { ...item };

      const qtyRec = this.p(quantityReceived);
      const costRec = this.cur(newCostPrice);

      if (method === 'AVCO') {
          const totalQty = this.p(item.currentStockLevel + qtyRec);
          const currentTotalValue = (item.currentStockLevel * item.costPrice);
          const newAddedValue = (qtyRec * costRec);
          const updatedCostPrice = totalQty > 0 ? (currentTotalValue + newAddedValue) / totalQty : costRec;
          updatedItem.currentStockLevel = totalQty;
          updatedItem.costPrice = this.cur(updatedCostPrice);
      } else {
          const newBatch: InventoryBatch = { 
            id: `batch-${Date.now()}`, 
            dateAdded: timestamp, 
            quantity: qtyRec, 
            costPrice: costRec, 
            supplier: supplier || item.supplierInfo 
          };
          updatedItem.batches = [...(item.batches || []), newBatch];
          updatedItem.currentStockLevel = this.p(item.currentStockLevel + qtyRec);
          const sorted = [...updatedItem.batches].sort((a,b) => new Date(a.dateAdded).getTime() - new Date(b.dateAdded).getTime());
          updatedItem.costPrice = sorted[0].costPrice;
      }

      updatedItem.lastUpdatedAt = timestamp;
      updatedItem.lastUpdatedBy = user.email;
      await this.update(COLLS.INVENTORY, itemId, updatedItem);
      await this.logActivity(item.butcheryId, 'stock', `Restocked ${qtyRec}${item.unitOfMeasure === 'unit' ? '' : 'kg'} of ${item.name}`, user, { itemId, supplier });
      return true;
  }

  public async write(collectionName: string, data: any) {
      if (this.useCloud) {
          try {
              const colRef = collection(this.db, collectionName);
              const docRef = await addDoc(colRef, data);
              const newItem = { ...data, id: docRef.id };
              // FORCE LOCAL UPDATE: Avoid waiting for snapshot
              (this.cache as any)[collectionName] = [...((this.cache as any)[collectionName] || []), newItem];
              this.notify();
              return newItem;
          } catch (e: any) {
              console.error(`[Cloud Write Error] ${collectionName}:`, e);
              throw e;
          }
      }
      const newItem = { ...data, id: `${collectionName.slice(0,3)}-${Date.now()}` };
      (this.cache as any)[collectionName].push(newItem);
      this.notify();
      return newItem;
  }

  public async update(collectionName: string, id: string, data: any) {
      if (this.useCloud && !id.startsWith('temp-')) {
          try { 
              await updateDoc(doc(this.db, collectionName, id), data); 
          } catch (e: any) { console.error(`[Cloud Update Error]`, e); throw e; }
      }
      const list = (this.cache as any)[collectionName];
      const idx = list.findIndex((i: any) => i.id === id);
      if (idx !== -1) {
          list[idx] = { ...list[idx], ...data };
          this.notify();
      }
  }

  public async deleteInventoryItem(id: string, user: User) {
      const item = this.cache.inventory.find(i => i.id === id);
      if (item) {
          if (this.useCloud && !id.startsWith('temp-')) await deleteDoc(doc(this.db, COLLS.INVENTORY, id)).catch(console.error);
          this.cache.inventory = this.cache.inventory.filter(i => i.id !== id);
          this.notify();
          await this.write(COLLS.LOGS, {
              itemId: id, itemName: item.name, action: 'delete', userId: user.id,
              userEmail: user.email, userRole: user.role, timestamp: new Date().toISOString()
          });
      }
  }

  public getBusinesses(userId: string): Business[] { 
    const user = this.cache.users.find(u => u.id === userId);
    if (user?.role === 'developer') return this.cache.businesses;
    return this.cache.businesses.filter(b => b.ownerId === userId); 
  }
  public getBusinessById(id: string): Business | undefined { return this.cache.businesses.find(b => b.id === id); }
  public getButcheryById(id: string): Butchery | undefined { return this.cache.butcheries.find(b => b.id === id); }
  
  public getAllButcheriesForUser(user: User): Butchery[] {
      if (user.role === 'developer') return this.cache.butcheries;
      const ownerId = user.role === 'owner' ? user.id : user.ownerId;
      if (!ownerId) return [];
      const bizIds = this.cache.businesses.filter(b => b.ownerId === ownerId).map(b => b.id);
      return this.cache.butcheries.filter(b => bizIds.includes(b.businessId));
  }

  public getInventory(butcheryId: string): InventoryItem[] { return (this.cache.inventory || []).filter(i => i.butcheryId === butcheryId); }
  public getInventoryLogs(butcheryId: string): InventoryLog[] {
      const ids = this.getInventory(butcheryId).map(i => i.id);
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
      if (this.useCloud) {
          return await this.write(COLLS.USERS, { ...userData, ownerId, createdAt: new Date().toISOString() });
      }
      const newUser: User = { ...userData, id: `u-${Date.now()}`, ownerId, createdAt: new Date().toISOString() };
      this.cache.users.push(newUser);
      this.notify();
      return newUser;
  }
  public updateUser(id: string, updates: Partial<User>) { this.update(COLLS.USERS, id, updates); }
  public updateBusiness(id: string, updates: Partial<Business>) { this.update(COLLS.BUSINESSES, id, updates); }
  public deleteUser(id: string) { 
      if (this.useCloud && !id.startsWith('temp-')) deleteDoc(doc(this.db, COLLS.USERS, id)).catch(console.error);
      this.cache.users = this.cache.users.filter(u => u.id !== id);
      this.notify();
  }
  public getUserMessages(userId: string) { return (this.cache.messages || []).filter(m => m.userId === userId || m.recipientGroup === 'all').sort((a,b) => b.timestamp.localeCompare(a.timestamp)); }
  public getUnreadCount(userId: string) { return this.getUserMessages(userId).filter(m => !m.isRead && m.sender !== 'user').length; }
  public markMessageRead(id: string) { this.update(COLLS.MESSAGES, id, { isRead: true }); }
  
  public async completeBusinessSetup(bizId: string, data: { butcheryName: string, costingMethod: CostingMethod, tradingHours: TradingHourConfig[] }) {
      await this.update(COLLS.BUSINESSES, bizId, {
          isSetupComplete: true,
          costingMethod: data.costingMethod,
          tradingHours: data.tradingHours
      });
      const newButchery = {
          businessId: bizId,
          name: data.butcheryName,
          location: 'Main Branch'
      };
      await this.write(COLLS.BUTCHERIES, newButchery);
  }

  public getAllSupportTickets(): Message[] {
      return (this.cache.messages || []).filter(m => m.type === 'support_ticket').sort((a,b) => b.timestamp.localeCompare(a.timestamp));
  }

  public getMessageAnalytics() {
      const messages = this.cache.messages || [];
      const sent = messages.filter(m => m.sender === 'admin' || m.sender === 'system').length;
      const read = messages.filter(m => m.isRead && (m.sender === 'admin' || m.sender === 'system')).length;
      return {
          totalSent: sent,
          scheduledCount: messages.filter(m => m.status === 'scheduled').length,
          openRate: sent > 0 ? Math.round((read / sent) * 100) : 0
      };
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
          isRead: false,
          status: 'sent'
      };
      return await this.write(COLLS.MESSAGES, msg);
  }

  public async replyToTicket(ticket: Message, content: string) {
      const msg = {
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
      return await this.write(COLLS.MESSAGES, msg);
  }

  public async broadcastMessage(user: User, subject: string, content: string, target: string, schedule?: string) {
      const broadcastMsg = {
          sender: 'admin',
          subject,
          content,
          type: 'broadcast',
          recipientGroup: target as any,
          timestamp: new Date().toISOString(),
          isRead: false,
          status: schedule ? 'scheduled' : 'sent',
          scheduledFor: schedule
      };
      const entry = await this.write(COLLS.MESSAGES, broadcastMsg);
      const recipientCount = this.cache.users.filter(u => target === 'all' || (u.role + 's' === target)).length;
      return { ...entry, recipientCount };
  }

  public getDefaultTradingHours(): TradingHourConfig[] { return ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(d => ({ day: d, isOpen: d !== 'Sunday', openTime: '08:00', closeTime: '17:00' })); }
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

  public exportInventoryToCSV(butcheryId: string): string {
      const items = this.getInventory(butcheryId);
      let csv = "Name,Type,Stock,Price,Cost,Supplier\n";
      items.forEach(i => { csv += `"${i.name}","${i.type}",${i.currentStockLevel},${i.pricePerUnit},${i.costPrice},"${i.supplierInfo}"\n`; });
      return csv;
  }
  public exportSalesToCSV(butcheryId: string, startDate: string): string {
      const sales = this.getSales(butcheryId, startDate);
      let csv = "Date,ID,Total,Method,Items\n";
      sales.forEach(s => { csv += `"${new Date(s.timestamp).toLocaleString()}","${s.id}",${s.totalAmount},"${s.paymentMethod}",${s.items.length}\n`; });
      return csv;
  }

  private seedData() {
      if (this.useCloud) return; 
      const roles: UserRole[] = ['owner', 'manager', 'cashier', 'developer'];
      roles.forEach(role => {
          const id = role === 'owner' ? 'u-owner-1' : `u-demo-${role}`;
          if (!this.cache.users.some(u => u.id === id)) {
            this.cache.users.push({ id, email: `${role}@grilllabs.com`, role, firstName: 'Demo', lastName: role.charAt(0).toUpperCase() + role.slice(1), permissions: this.getPermissionsForRole(role), createdAt: new Date().toISOString(), passwordHash: 'demo123', ownerId: (role !== 'owner' && role !== 'developer') ? 'u-owner-1' : undefined });
          }
      });
      const bizId = 'biz-1';
      if (!this.cache.businesses.some(b => b.id === bizId)) {
        this.cache.businesses.push({ id: bizId, name: 'Demo Butchery', address: '123 Main St, Manzini', contactNumber: '+268 7600 0000', ownerId: 'u-owner-1', costingMethod: 'AVCO', tradingHours: this.getDefaultTradingHours(), subscriptionStatus: 'active', isSetupComplete: true });
      }
      const butcheryId = 'br-1';
      if (!this.cache.butcheries.some(b => b.id === butcheryId)) {
        this.cache.butcheries.push({ id: butcheryId, businessId: bizId, name: 'Main Branch', location: 'Manzini' });
      }
      if (this.cache.inventory.length === 0) {
          const items = [
            { name: 'T-Bone Steak', type: 'Beef', stock: 45, price: 189, cost: 110, img: 'https://images.unsplash.com/photo-1603048588665-791ca8aea617?auto=format&fit=crop&q=80&w=400' },
            { name: 'Ox Liver', type: 'Offal', stock: 25, price: 95, cost: 65, img: 'https://images.unsplash.com/photo-1628268909376-e8c44bb3153f?auto=format&fit=crop&q=80&w=400' },
            { name: 'Chicken Gizzards', type: 'Chicken', stock: 65, price: 75, cost: 45, img: 'https://images.unsplash.com/photo-1588168333986-5078d3ae3976?auto=format&fit=crop&q=80&w=400' },
            { name: 'Coca Cola 2L', type: 'Drinks', stock: 40, price: 28, cost: 18, img: 'https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&fit=crop&q=80&w=400' }
          ];
          items.forEach((i, idx) => { 
            this.cache.inventory.push({ 
                id: `item-${idx}`, 
                butcheryId: 'br-1', 
                name: i.name, 
                type: i.type, 
                currentStockLevel: i.stock, 
                pricePerUnit: i.price, 
                costPrice: i.cost, 
                minStockLevel: 10, 
                supplierInfo: 'Standard Supplier', 
                unitOfMeasure: i.type === 'Drinks' ? 'unit' : 'kg',
                imageUrl: i.img
            }); 
          });
      }
      this.saveToStorage();
  }
}
export const db = new DatabaseService();
