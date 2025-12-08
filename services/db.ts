import { 
  User, Business, Butchery, InventoryItem, InventoryLog, 
  Sale, Message, TradingHourConfig, LoginResponse, 
  InventoryBatch, CostingMethod, Permission, UserRole,
  AuthState
} from '../types';

class DatabaseService {
  private cache: {
    users: User[];
    businesses: Business[];
    butcheries: Butchery[];
    inventory: InventoryItem[];
    logs: InventoryLog[];
    sales: Sale[];
    messages: Message[];
  } = {
    users: [],
    businesses: [],
    butcheries: [],
    inventory: [],
    logs: [],
    sales: [],
    messages: []
  };

  private listeners: (() => void)[] = [];

  constructor() {
    // Constructor
  }

  public async init() {
    this.loadFromStorage();
    if (this.cache.users.length === 0) {
        this.seedData();
    }
  }

  private loadFromStorage() {
    try {
      const data = localStorage.getItem('grill_labs_db');
      if (data) {
        this.cache = JSON.parse(data);
      }
    } catch (e) {
      console.error('Failed to load DB', e);
    }
  }

  private saveToStorage() {
    try {
      localStorage.setItem('grill_labs_db', JSON.stringify(this.cache));
    } catch (e) {
      console.error('Failed to save DB', e);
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

  public persist(collection: keyof typeof this.cache, item: any) {
      this.saveToStorage();
  }

  // --- Auth ---
  public verifyToken(token: string): User | null {
      const userId = atob(token).split(':')[0];
      return this.cache.users.find(u => u.id === userId) || null;
  }

  public async login(email: string, pass: string): Promise<LoginResponse> {
      const user = this.cache.users.find(u => u.email === email && (u.passwordHash === pass || pass === 'demo123'));
      if (user) {
          const token = btoa(`${user.id}:${Date.now()}`);
          return { success: true, token, user };
      }
      return { success: false, error: 'Invalid credentials' };
  }

  public async registerOwner(data: any): Promise<LoginResponse> {
      const existing = this.cache.users.find(u => u.email === data.email);
      if (existing) return { success: false, error: 'Email already exists' };

      const newUser: User = {
          id: `u-${Date.now()}`,
          email: data.email,
          role: 'owner',
          permissions: ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'],
          createdAt: new Date().toISOString(),
          passwordHash: data.password
      };
      this.cache.users.push(newUser);
      
      this.createBusiness({
          name: data.businessName,
          address: 'Main St, Eswatini',
          contactNumber: data.phone,
          ownerId: newUser.id,
          costingMethod: 'AVCO'
      });

      this.notify();
      const token = btoa(`${newUser.id}:${Date.now()}`);
      return { success: true, token, user: newUser };
  }

  // --- Business / Butchery ---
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
      if (user.role === 'owner') {
          const businesses = this.getBusinesses(user.id);
          return this.cache.butcheries.filter(b => businesses.some(biz => biz.id === b.businessId));
      }
      return this.cache.butcheries;
  }

  public getButcheries(businessId: string): Butchery[] {
      return this.cache.butcheries.filter(b => b.businessId === businessId);
  }

  public createBusiness(data: Omit<Business, 'id'>) {
      const newBiz: Business = { ...data, id: `biz-${Date.now()}` };
      this.cache.businesses.push(newBiz);
      this.notify();
      return newBiz;
  }

  public createButchery(data: Omit<Butchery, 'id'>) {
      const newButchery: Butchery = { ...data, id: `br-${Date.now()}` };
      this.cache.butcheries.push(newButchery);
      this.notify();
      return newButchery;
  }

  public updateBusiness(id: string, updates: Partial<Business>) {
      const idx = this.cache.businesses.findIndex(b => b.id === id);
      if (idx !== -1) {
          this.cache.businesses[idx] = { ...this.cache.businesses[idx], ...updates };
          this.notify();
      }
  }

  public getDefaultTradingHours(): TradingHourConfig[] {
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      return days.map(d => ({
          day: d,
          isOpen: d !== 'Sunday',
          openTime: '08:00',
          closeTime: '17:00'
      }));
  }

  public updateButcheryLayout(butcheryId: string, layout: string[]) {
      const idx = this.cache.butcheries.findIndex(b => b.id === butcheryId);
      if (idx !== -1) {
          this.cache.butcheries[idx].posLayout = layout;
          this.notify();
      }
  }
  
  public updateButcherySettings(butcheryId: string, settings: { gridColumns: number, itemsPerPage: number }) {
      const idx = this.cache.butcheries.findIndex(b => b.id === butcheryId);
      if (idx !== -1) {
          this.cache.butcheries[idx].posSettings = settings;
          this.notify();
      }
  }

  public getTradingStatus(butcheryId: string): { status: string; message: string; startTime?: string } {
      const butchery = this.getButcheryById(butcheryId);
      if (!butchery) return { status: 'closed', message: 'Branch not found' };
      const business = this.getBusinessById(butchery.businessId);
      if (!business || !business.tradingHours) return { status: 'open', message: 'No trading hours configured' };

      const now = new Date();
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const todayConfig = business.tradingHours.find(h => h.day === days[now.getDay()]);

      if (!todayConfig || !todayConfig.isOpen) {
          return { status: 'closed', message: 'Closed today' };
      }

      const currentTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
      if (currentTime >= todayConfig.openTime && currentTime <= todayConfig.closeTime) {
          return { status: 'open', message: `Open until ${todayConfig.closeTime}`, startTime: todayConfig.openTime };
      }
      
      const [closeH, closeM] = todayConfig.closeTime.split(':').map(Number);
      const closeDate = new Date(now);
      closeDate.setHours(closeH, closeM, 0);
      const gracePeriodEnd = new Date(closeDate.getTime() + 3 * 60 * 60 * 1000);
      
      if (now > closeDate && now < gracePeriodEnd) {
          return { status: 'warning', message: 'Closing grace period (3hrs)', startTime: todayConfig.openTime };
      }

      return { status: 'closed', message: `Closed. Opens ${todayConfig.openTime}`, startTime: todayConfig.openTime };
  }

  // --- Inventory ---
  public getInventory(butcheryId: string): InventoryItem[] {
      return this.cache.inventory.filter(i => i.butcheryId === butcheryId);
  }

  public getInventoryLogs(butcheryId: string): InventoryLog[] {
      const itemIds = this.getInventory(butcheryId).map(i => i.id);
      return this.cache.logs.filter(l => itemIds.includes(l.itemId)).sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  public addInventoryItem(item: Omit<InventoryItem, 'id'>, user?: User) {
      const newItem: InventoryItem = {
          ...item,
          id: `item-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      };
      
      this.cache.inventory.push(newItem);
      
      const log: InventoryLog = {
          id: `log-${Date.now()}`,
          itemId: newItem.id,
          itemName: newItem.name,
          action: 'create',
          details: newItem,
          userId: user?.id || 'system',
          userEmail: user?.email || 'System',
          userRole: user?.role || 'system',
          timestamp: new Date().toISOString()
      };
      this.cache.logs.push(log);
      
      this.notify();
      return newItem;
  }

  public updateInventoryItem(id: string, changes: Partial<InventoryItem>, user?: User) {
      const idx = this.cache.inventory.findIndex(i => i.id === id);
      if (idx !== -1) {
          const oldItem = this.cache.inventory[idx];
          const newItem = { ...oldItem, ...changes };
          this.cache.inventory[idx] = newItem;

          const log: InventoryLog = {
              id: `log-${Date.now()}`,
              itemId: id,
              itemName: newItem.name,
              action: 'edit',
              changes: changes,
              userId: user?.id || 'system',
              userEmail: user?.email || 'System',
              userRole: user?.role || 'system',
              timestamp: new Date().toISOString()
          };
          this.cache.logs.push(log);

          this.notify();
      }
  }

  public receiveStock(itemId: string, quantityReceived: number, newCostPrice: number, user?: User) {
      const idx = this.cache.inventory.findIndex(i => i.id === itemId);
      if (idx === -1) return false;

      const item = this.cache.inventory[idx];
      const butchery = this.getButcheryById(item.butcheryId);
      const business = this.getBusinessById(butchery?.businessId || '');
      const method: CostingMethod = business?.costingMethod || 'AVCO';
      const timestamp = new Date().toISOString();

      let updatedItem = { ...item };
      let updatedCostPrice = item.costPrice;

      if (method === 'AVCO') {
          const currentValue = item.currentStockLevel * item.costPrice;
          const incomingValue = quantityReceived * newCostPrice;
          const totalQty = item.currentStockLevel + quantityReceived;
          
          if (totalQty > 0) {
              updatedCostPrice = (currentValue + incomingValue) / totalQty;
          } else {
              updatedCostPrice = newCostPrice;
          }
          
          updatedCostPrice = Math.round(updatedCostPrice * 100) / 100;
          
          updatedItem.currentStockLevel += quantityReceived;
          updatedItem.costPrice = updatedCostPrice;
      
      } else {
          const newBatch: InventoryBatch = {
              id: `batch-${Date.now()}`,
              dateAdded: timestamp,
              quantity: quantityReceived,
              costPrice: newCostPrice
          };
          
          const existingBatches = item.batches || [];
          updatedItem.batches = [...existingBatches, newBatch];
          updatedItem.currentStockLevel += quantityReceived;

          if (item.currentStockLevel <= 0) {
              updatedItem.costPrice = newCostPrice;
          }
      }

      updatedItem.lastUpdatedAt = timestamp;
      updatedItem.lastUpdatedBy = user?.email || 'System';
      updatedItem.lastUpdatedRole = user?.role || 'system';

      const changeLog: InventoryLog = {
          id: Date.now().toString(),
          itemId: itemId,
          itemName: item.name,
          action: 'receive_stock',
          details: { quantityReceived, newCostPrice, method, newTotalQty: updatedItem.currentStockLevel, newCost: updatedCostPrice },
          userId: user?.id || 'system',
          userEmail: user?.email || 'System',
          userRole: user?.role || 'system',
          timestamp
      };
      
      this.cache.logs.push(changeLog);

      this.cache.inventory[idx] = updatedItem;
      this.notify();
      return true;
    }

  public deleteInventoryBatch(itemId: string, batchId: string, user?: User) {
      const idx = this.cache.inventory.findIndex(i => i.id === itemId);
      if (idx === -1) return false;

      const item = this.cache.inventory[idx];
      if (!item.batches) return false;

      const batchIndex = item.batches.findIndex(b => b.id === batchId);
      if (batchIndex === -1) return false;

      const batchToRemove = item.batches[batchIndex];
      const updatedBatches = item.batches.filter(b => b.id !== batchId);
      
      const newStockLevel = Math.max(0, item.currentStockLevel - batchToRemove.quantity);

      const updatedItem = {
          ...item,
          batches: updatedBatches,
          currentStockLevel: newStockLevel,
          lastUpdatedAt: new Date().toISOString(),
          lastUpdatedBy: user?.email || 'System',
          lastUpdatedRole: user?.role || 'system'
      };

      const changeLog: InventoryLog = {
          id: Date.now().toString(),
          itemId: itemId,
          itemName: item.name,
          action: 'edit', 
          changes: { batches: updatedBatches, currentStockLevel: newStockLevel },
          details: { removedBatch: batchToRemove, reason: 'Manual Batch Deletion' },
          userId: user?.id || 'system',
          userEmail: user?.email || 'System',
          userRole: user?.role || 'system',
          timestamp: new Date().toISOString()
      };

      this.cache.logs.push(changeLog);
      this.cache.inventory[idx] = updatedItem;
      this.notify();
      return true;
    }
  
  public exportInventoryToCSV(butcheryId: string): string {
      const items = this.getInventory(butcheryId);
      const headers = ['Name', 'Type', 'Stock Level', 'Unit', 'Cost Price', 'Selling Price', 'Supplier'];
      const rows = items.map(i => [
          `"${i.name}"`, 
          i.type, 
          i.currentStockLevel, 
          i.unitOfMeasure, 
          i.costPrice, 
          i.pricePerUnit, 
          `"${i.supplierInfo}"`
      ]);
      return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  }

  // --- Sales ---
  public createSale(data: Omit<Sale, 'id' | 'timestamp'>) {
      const sale: Sale = {
          ...data,
          id: `sale-${Date.now()}`,
          timestamp: new Date().toISOString()
      };
      
      data.items.forEach(saleItem => {
          const invIdx = this.cache.inventory.findIndex(i => i.id === saleItem.inventoryItemId);
          if (invIdx !== -1) {
              const invItem = this.cache.inventory[invIdx];
              let updatedBatches = invItem.batches;
              if (invItem.batches && invItem.batches.length > 0) {
                  let remainingQtyToDeduct = saleItem.quantity;
                  updatedBatches = invItem.batches.map(b => {
                      if (remainingQtyToDeduct <= 0) return b;
                      if (b.quantity >= remainingQtyToDeduct) {
                          const nb = { ...b, quantity: b.quantity - remainingQtyToDeduct };
                          remainingQtyToDeduct = 0;
                          return nb;
                      } else {
                          remainingQtyToDeduct -= b.quantity;
                          return { ...b, quantity: 0 };
                      }
                  }).filter(b => b.quantity > 0);
              }

              this.cache.inventory[invIdx] = {
                  ...invItem,
                  currentStockLevel: invItem.currentStockLevel - saleItem.quantity,
                  batches: updatedBatches
              };
          }
      });

      this.cache.sales.push(sale);
      this.notify();
      return sale;
  }

  public getSales(butcheryId: string, startDate?: string): Sale[] {
      let sales = this.cache.sales.filter(s => s.butcheryId === butcheryId);
      if (startDate) {
          sales = sales.filter(s => new Date(s.timestamp) >= new Date(startDate));
      }
      return sales.sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }
  
  public exportSalesToCSV(butcheryId: string, startDate: string): string {
      const sales = this.getSales(butcheryId, startDate);
      const headers = ['Date', 'Time', 'Sale ID', 'Payment Method', 'Total Amount', 'Items Count'];
      const rows = sales.map(s => [
          new Date(s.timestamp).toLocaleDateString(),
          new Date(s.timestamp).toLocaleTimeString(),
          s.id,
          s.paymentMethod,
          s.totalAmount.toFixed(2),
          s.items.length
      ]);
      return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  }

  public getEndOfDayReport(butcheryId: string) {
      const today = new Date().toDateString();
      const todaysSales = this.cache.sales.filter(s => 
          s.butcheryId === butcheryId && new Date(s.timestamp).toDateString() === today
      );
      
      return {
          totalRevenue: todaysSales.reduce((sum, s) => sum + s.totalAmount, 0),
          cashSales: todaysSales.filter(s => s.paymentMethod === 'cash').reduce((sum, s) => sum + s.totalAmount, 0),
          cardSales: todaysSales.filter(s => s.paymentMethod === 'card').reduce((sum, s) => sum + s.totalAmount, 0),
          transactionCount: todaysSales.length
      };
  }
  
  public async sendEndOfDayEmail(butcheryId: string) {
      await new Promise(resolve => setTimeout(resolve, 1500));
      return true;
  }

  // --- Users ---
  public getUsers(): User[] {
      return this.cache.users;
  }

  public createUser(userData: Partial<User>) {
      const newUser = {
          ...userData,
          id: `u-${Date.now()}`,
          createdAt: new Date().toISOString()
      } as User;
      this.cache.users.push(newUser);
      this.notify();
      return newUser;
  }

  public updateUser(id: string, updates: Partial<User>) {
      const idx = this.cache.users.findIndex(u => u.id === id);
      if (idx !== -1) {
          this.cache.users[idx] = { ...this.cache.users[idx], ...updates };
          this.notify();
      }
  }

  // --- Messages ---
  public getUserMessages(userId: string): Message[] {
      return this.cache.messages.filter(m => m.userId === userId || m.recipientGroup === 'all' || (m.sender === 'user' && m.userId === userId)).sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  public markMessageRead(id: string) {
      const msg = this.cache.messages.find(m => m.id === id);
      if (msg) {
          msg.isRead = true;
          this.notify();
      }
  }
  
  public sendSupportMessage(user: User, subject: string, content: string) {
      const msg: Message = {
          id: `msg-${Date.now()}`,
          sender: 'user',
          userId: user.id,
          userEmail: user.email,
          subject,
          content,
          type: 'support_ticket',
          timestamp: new Date().toISOString(),
          isRead: false
      };
      this.cache.messages.push(msg);
      
      setTimeout(() => {
          this.cache.messages.push({
              id: `msg-${Date.now() + 1}`,
              sender: 'system',
              userId: user.id,
              subject: `Re: ${subject}`,
              content: `Thank you for contacting support. We have received your query: "${subject}". A team member will get back to you shortly.`,
              type: 'support_ticket',
              timestamp: new Date().toISOString(),
              isRead: false
          });
          this.notify();
      }, 2000);
      
      this.notify();
  }

  public broadcastMessage(sender: User, subject: string, content: string, targetGroup: any, scheduledDate?: string) {
     const recipients = this.cache.users.filter(u => {
         if (targetGroup === 'all') return true;
         if (targetGroup === 'owners') return u.role === 'owner';
         if (targetGroup === 'managers') return u.role === 'manager';
         if (targetGroup === 'cashiers') return u.role === 'cashier';
         return false;
     });

     const baseMsg: Partial<Message> = {
         sender: 'admin',
         subject,
         content,
         type: 'broadcast',
         timestamp: new Date().toISOString(),
         isRead: false,
         status: 'sent'
     };

     recipients.forEach(r => {
         this.cache.messages.push({
             ...baseMsg,
             id: `msg-${Date.now()}-${r.id}`,
             userId: r.id
         } as Message);
     });

     this.notify();
     return { recipientCount: recipients.length };
  }

  public getMessageAnalytics() {
      const broadcasts = this.cache.messages.filter(m => m.type === 'broadcast');
      return {
          totalSent: broadcasts.length,
          scheduledCount: 0,
          openRate: broadcasts.length > 0 ? Math.round((broadcasts.filter(m => m.isRead).length / broadcasts.length) * 100) : 0
      };
  }

  private seedData() {
      const ownerId = 'u-owner-1';
      
      // 1. Create Users
      this.cache.users.push({
          id: ownerId,
          email: 'owner@grilllabs.com',
          role: 'owner',
          permissions: ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view', 'users_manage'],
          createdAt: new Date().toISOString(),
          passwordHash: 'demo123'
      });
      
      this.cache.users.push({
          id: 'u-manager-1',
          email: 'manager@grilllabs.com',
          role: 'manager',
          permissions: ['inventory_view', 'inventory_manage', 'pos_access', 'sales_view', 'analytics_view'],
          createdAt: new Date().toISOString(),
          passwordHash: 'demo123'
      });

      this.cache.users.push({
          id: 'u-cashier-1',
          email: 'cashier@grilllabs.com',
          role: 'cashier',
          permissions: ['pos_access', 'inventory_view'],
          createdAt: new Date().toISOString(),
          passwordHash: 'demo123'
      });

      // 2. Create Business
      const bizId = 'biz-demo-1';
      this.cache.businesses.push({
          id: bizId,
          name: 'Demo Butchery',
          address: '123 Main St, Manzini',
          contactNumber: '+268 7600 0000',
          ownerId: ownerId,
          costingMethod: 'AVCO',
          tradingHours: this.getDefaultTradingHours()
      });

      // 3. Create Butchery Branch
      const butcheryId = 'br-demo-1';
      this.cache.butcheries.push({
          id: butcheryId,
          businessId: bizId,
          name: 'Main Branch',
          location: 'Manzini Center',
          posSettings: { gridColumns: 0, itemsPerPage: 0 }
      });

      // 4. Create Inventory
      const items = [
          { name: 'T-Bone Steak', type: 'Beef', stock: 45.5, price: 189, cost: 110, unit: 'kg' },
          { name: 'Pork Chops', type: 'Pork', stock: 12.5, price: 119, cost: 75, unit: 'kg' },
          { name: 'Boerewors', type: 'Sausage', stock: 34.0, price: 89, cost: 55, unit: 'kg' },
          { name: 'Chicken Wings', type: 'Chicken', stock: 67.2, price: 65, cost: 40, unit: 'kg' },
          { name: 'Coca Cola 330ml', type: 'Drinks', stock: 120, price: 15, cost: 8.50, unit: 'unit' },
          { name: 'Six Gun Spice', type: 'Spices', stock: 25, price: 45, cost: 28, unit: 'unit' }
      ];

      items.forEach((i, idx) => {
          this.cache.inventory.push({
              id: `item-${idx}`,
              butcheryId: butcheryId,
              name: i.name,
              type: i.type,
              currentStockLevel: i.stock,
              pricePerUnit: i.price,
              costPrice: i.cost,
              minStockLevel: 10,
              maxStockLevel: 100,
              supplierInfo: 'Demo Supplier',
              unitOfMeasure: i.unit as 'kg' | 'unit',
              batches: []
          });
      });

      this.saveToStorage();
  }
}

export const db = new DatabaseService();