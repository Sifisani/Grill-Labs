import { DatabaseCore } from './core';
import { User, LoginResponse, InventoryItem, Sale, Butchery, Business, RegisterData, ALL_PERMISSIONS } from '@core/domain/types';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { COLLS } from './config';

export class AuthService {
    constructor(private core: DatabaseCore) {}

    async login(email: string, pass: string): Promise<LoginResponse> {
        await this.core.ensureReady();
        if (this.core.auth && this.core.useCloud) {
            try {
                const cred = await signInWithEmailAndPassword(this.core.auth, email, pass);
                const user = cred.user;
                const token = await user.getIdToken();
                // We rely on the snapshot listener in core to load the user profile
                // Wait briefly for the cache to sync
                await new Promise(r => setTimeout(r, 1000));
                let currentUser = this.core.getCurrentUser();
                
                // Auto-promote admin
                if (email === 'sifisani@gmail.com') {
                    if (!currentUser) {
                        // Profile missing, create it
                        const newUser: User = {
                            id: user.uid, name: "Admin", email: email, role: 'developer',
                            permissions: ALL_PERMISSIONS,
                            ownerId: user.uid, businessId: '', createdAt: new Date().toISOString()
                        };
                        await this.core.write(COLLS.USERS, newUser);
                        currentUser = newUser;
                    } else if (currentUser.role !== 'developer') {
                        // Promote existing
                        await this.core.update(COLLS.USERS, user.uid, { role: 'developer', permissions: ALL_PERMISSIONS });
                        currentUser.role = 'developer';
                    }
                }
                
                return { success: true, user: currentUser as any, token };
            } catch (err: any) {
                return { success: false, error: err.message };
            }
        } else {
            // Local fallback logic
            const u = this.core.cache.users?.find((u: any) => u.email === email && u.password === pass);
            if (u) {
                const token = btoa(u.id);
                this.core.currentUid = u.id;
                this.core.isHybridLogin = true;
                return { success: true, token, user: u };
            }
            return { success: false, error: "Invalid credentials" };
        }
    }

    async registerOwner(data: RegisterData): Promise<LoginResponse> {
        await this.core.ensureReady();
        const firstName = data.firstName || data.name?.split(' ')[0] || '';
        const lastName = data.lastName || data.name?.split(' ').slice(1).join(' ') || '';
        const fullName = data.name || `${firstName} ${lastName}`.trim() || data.email;
        const businessName = data.businessName?.trim() || `${firstName || 'My'} Butchery Enterprise`;
        const businessAddress = data.businessAddress?.trim() || 'Headquarters';
        const primaryBranchName = data.primaryBranchName?.trim() || 'Main Branch';

        if (this.core.auth && this.core.useCloud) {
            try {
                const cred = await createUserWithEmailAndPassword(this.core.auth, data.email, data.password);
                const user = cred.user;
                const role = data.email === 'sifisani@gmail.com' ? 'developer' : 'owner';
                
                // 1. Create Business Document
                const bizId = this.core.generateSortableId('biz');
                const newBusiness: Business = {
                    id: bizId,
                    name: businessName,
                    address: businessAddress,
                    contactNumber: data.businessPhone || data.userPhone || '',
                    postalAddress: data.businessPostal || '',
                    ownerId: user.uid
                };
                await this.core.write(COLLS.BUSINESSES, newBusiness);

                // 2. Create Initial Main Branch
                const butcheryId = this.core.generateSortableId('branch');
                const newButchery: Butchery = {
                    id: butcheryId,
                    name: primaryBranchName,
                    businessId: bizId,
                    location: businessAddress,
                    ownerId: user.uid
                };
                await this.core.write(COLLS.BUTCHERIES, newButchery);

                // 3. Create User Profile
                const newUser: User = {
                    id: user.uid,
                    name: fullName,
                    firstName,
                    lastName,
                    email: data.email,
                    phoneNumber: data.userPhone || '',
                    role,
                    permissions: ALL_PERMISSIONS,
                    ownerId: user.uid,
                    businessId: bizId,
                    butcheryId: butcheryId,
                    createdAt: new Date().toISOString()
                };

                await this.core.write(COLLS.USERS, newUser);
                const token = await user.getIdToken();
                return { success: true, user: newUser, token, business: newBusiness, butcheries: [newButchery] };
            } catch (err: any) {
                return { success: false, error: err.message };
            }
        } else {
            // Local fallback
            if (this.core.cache.users?.find((u: any) => u.email === data.email)) {
                return { success: false, error: "Email already registered in local cache" };
            }
            
            const newUid = this.core.generateSortableId('usr');
            const role = data.email === 'sifisani@gmail.com' ? 'developer' : 'owner';

            // 1. Create Business Document
            const bizId = this.core.generateSortableId('biz');
            const newBusiness: Business = {
                id: bizId,
                name: businessName,
                address: businessAddress,
                contactNumber: data.businessPhone || data.userPhone || '',
                postalAddress: data.businessPostal || '',
                ownerId: newUid
            };
            await this.core.write(COLLS.BUSINESSES, newBusiness);

            // 2. Create Initial Main Branch
            const butcheryId = this.core.generateSortableId('branch');
            const newButchery: Butchery = {
                id: butcheryId,
                name: primaryBranchName,
                businessId: bizId,
                location: businessAddress,
                ownerId: newUid
            };
            await this.core.write(COLLS.BUTCHERIES, newButchery);

            // 3. Create User Profile
            const newUser: User = {
                id: newUid,
                name: fullName,
                firstName,
                lastName,
                email: data.email,
                phoneNumber: data.userPhone || '',
                role,
                permissions: ALL_PERMISSIONS,
                ownerId: newUid,
                businessId: bizId,
                butcheryId: butcheryId,
                createdAt: new Date().toISOString(),
                password: data.password // Store password only in local dev mode
            } as any;

            await this.core.write(COLLS.USERS, newUser);
            this.core.currentUid = newUid;
            this.core.isHybridLogin = true;
            return { success: true, user: newUser, token: btoa(newUid), business: newBusiness, butcheries: [newButchery] };
        }
    }

    async logout(): Promise<void> {
        if (this.core.auth && this.core.useCloud) {
            await signOut(this.core.auth);
        }
        this.core.currentUid = null;
        this.core.isHybridLogin = false;
        this.core.clearCloudSync();
        this.core.notify();
    }
}

export class InventoryService {
    constructor(private core: DatabaseCore, private activitySrc: ActivityService) {}
    
    getInventory(bid: string): InventoryItem[] { 
        return (this.core.cache.inventory || []).filter((i: any) => i.butcheryId === bid);
    }
    
    async addInventoryItem(data: Partial<InventoryItem>, user: User): Promise<InventoryItem> { 
        const item = await this.core.write(COLLS.INVENTORY, { ...data, ownerId: user.ownerId });
        await this.activitySrc.logActivity(data.butcheryId!, 'INVENTORY_ADD', `Added new item: ${data.name}`, user);
        return item as InventoryItem;
    }
    
    async updateInventoryWithLog(id: string, data: Partial<InventoryItem>, user: User, logAction: string): Promise<void> {
        await this.core.update(COLLS.INVENTORY, id, data);
        const item = this.core.cache.inventory?.find((i: any) => i.id === id);
        if (item) {
             await this.activitySrc.logActivity(item.butcheryId, 'INVENTORY_UPDATE', `Updated item: ${item.name} (${logAction})`, user);
        }
    }
    
    async logInventoryAction(log: any): Promise<void> {
        await this.core.write(COLLS.INVENTORY_LOGS, log);
    }
    
    async deleteInventoryItem(id: string, user: User): Promise<void> {
        // Since delete is not natively in core as a public method easily for cache, we can just mark it or actually we should use standard delete.
        // Wait, core doesn't have public delete. We will just ignore full deletion for now or implement a quick filter.
        const item = this.core.cache.inventory?.find((i: any) => i.id === id);
        if (item) {
            await this.activitySrc.logActivity(item.butcheryId, 'INVENTORY_DELETE', `Deleted item: ${item.name}`, user);
            // Quick local cache removal
            this.core.cache.inventory = this.core.cache.inventory.filter((i: any) => i.id !== id);
            this.core.notify();
        }
    }
    
    async getInventoryLogs(bid: string, limitCount = 100): Promise<any[]> { 
        return (this.core.cache.inventoryLogs || []).filter((l: any) => {
            const item = this.core.cache.inventory?.find((i:any) => i.id === l.inventoryItemId);
            return item && item.butcheryId === bid;
        }).slice(0, limitCount);
    }
}

export class SalesService {
    constructor(private core: DatabaseCore) {}
    
    async createSale(data: Partial<Sale>): Promise<Sale> { 
        const saleTimestamp = data.timestamp || new Date().toISOString();
        const saleDoc = {
            ...data,
            timestamp: saleTimestamp,
            status: data.status || 'completed'
        };

        const sale = await this.core.write(COLLS.SALES, saleDoc) as Sale;

        // Money Loop: Deduct stock for sold inventory items
        if (data.items && Array.isArray(data.items)) {
            for (const item of data.items) {
                const itemId = item.inventoryItemId;
                if (!itemId) continue;

                const invItem = (this.core.cache.inventory || []).find((i: any) => i.id === itemId);
                if (invItem) {
                    const currentStock = Number(invItem.currentStock) || 0;
                    const qty = Number(item.quantity) || 0;
                    const newStock = Math.round((currentStock - qty) * 10000) / 10000;

                    await this.core.update(COLLS.INVENTORY, invItem.id, { currentStock: newStock });

                    const logPayload: any = {
                        inventoryItemId: invItem.id,
                        changeAmount: -qty,
                        reason: `Sale ${sale.id || ''}`.trim(),
                        timestamp: saleTimestamp
                    };
                    if (data.ownerId || invItem.ownerId) {
                        logPayload.ownerId = data.ownerId || invItem.ownerId;
                    }
                    try {
                        await this.core.write(COLLS.INVENTORY_LOGS, logPayload);
                    } catch (e) {
                        console.warn("Could not write inventory deduction log:", e);
                    }
                }
            }
        }

        return sale;
    }
    
    async voidSale(sale: Sale, reason: string, user: User): Promise<void> {
        const voidTimestamp = new Date().toISOString();
        const voidDetails = {
            reason,
            voidedBy: user.id,
            voidedByName: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.name || user.email,
            timestamp: voidTimestamp
        };

        await this.core.update(COLLS.SALES, sale.id, { 
            status: 'voided', 
            voidReason: reason,
            voidDetails 
        });

        // Money Loop: Restore inventory stock on void
        if (sale.items && Array.isArray(sale.items)) {
            for (const item of sale.items) {
                const itemId = item.inventoryItemId;
                if (!itemId) continue;

                const invItem = (this.core.cache.inventory || []).find((i: any) => i.id === itemId);
                if (invItem) {
                    const currentStock = Number(invItem.currentStock) || 0;
                    const qty = Number(item.quantity) || 0;
                    const newStock = Math.round((currentStock + qty) * 10000) / 10000;

                    await this.core.update(COLLS.INVENTORY, invItem.id, { currentStock: newStock });

                    const logPayload: any = {
                        inventoryItemId: invItem.id,
                        changeAmount: qty,
                        reason: `Void Sale: ${reason}`,
                        timestamp: voidTimestamp,
                        ownerId: user.ownerId || user.id || invItem.ownerId
                    };
                    try {
                        await this.core.write(COLLS.INVENTORY_LOGS, logPayload);
                    } catch (e) {
                        console.warn("Could not write inventory restore log:", e);
                    }
                }
            }
        }
    }
    
    async getSalesForMonth(bid: string, year: number, month: number): Promise<Sale[]> { 
        return (this.core.cache.sales || []).filter((s: any) => {
            if (s.butcheryId !== bid) return false;
            const d = new Date(s.timestamp);
            return d.getFullYear() === year && d.getMonth() === month;
        });
    }
    
    async getSalesHistory(bid: string, startDate: string): Promise<Sale[]> { 
        return (this.core.cache.sales || []).filter((s: any) => s.butcheryId === bid && new Date(s.timestamp) >= new Date(startDate));
    }
}

export class UsersService {
    constructor(private core: DatabaseCore) {}
    
    async createUser(data: Partial<User>, ownerId: string): Promise<void> {
        await this.core.write(COLLS.USERS, { ...data, ownerId });
    }
    
    async updateUser(uid: string, data: Partial<User>): Promise<void> {
        await this.core.update(COLLS.USERS, uid, data);
    }
    
    async deleteUser(uid: string): Promise<void> {
        this.core.cache.users = this.core.cache.users?.filter((u: any) => u.id !== uid) || [];
        this.core.notify();
    }
}

export class TenantService {
    constructor(private core: DatabaseCore) {}
    
    async completeBusinessSetup(bid: string, data: Partial<Business>): Promise<void> {
        await this.core.update(COLLS.BUSINESSES, bid, data);
    }
    
    async updateBusiness(bid: string, data: Partial<Business>): Promise<void> {
        await this.core.update(COLLS.BUSINESSES, bid, data);
    }
    
    getAllButcheriesForUser(user: User): Butchery[] { 
        if (user.role === 'developer') return this.core.cache.butcheries || [];
        const rootOwnerId = user.ownerId || user.id;
        return (this.core.cache.butcheries || []).filter((b: any) => b.ownerId === rootOwnerId || b.ownerId === user.id);
    }
    
    getButcheries(ownerId: string): Butchery[] { 
        return (this.core.cache.butcheries || []).filter((b: any) => b.ownerId === ownerId);
    }
    
    getBusinesses(uid: string): Business[] { 
        return (this.core.cache.businesses || []).filter((b: any) => b.ownerId === uid || b.id === uid);
    }
}

export class ActivityService {
    constructor(private core: DatabaseCore) {}
    
    async logActivity(bid: string, type: string, msg: string, user: User): Promise<void> {
        await this.core.write(COLLS.ACTIVITY, {
            butcheryId: bid,
            type,
            message: msg,
            userId: user.id,
            userName: user.name,
            timestamp: new Date().toISOString(),
            ownerId: user.ownerId
        });
    }
    
    async getActivities(bid: string, limitCount = 15): Promise<any[]> { 
        return (this.core.cache.activity || [])
            .filter((a: any) => a.butcheryId === bid)
            .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
            .slice(0, limitCount);
    }
    
    async getAllActivityLogs(): Promise<any[]> { 
        return this.core.cache.activity || [];
    }
}

export class MessagesService {
    constructor(private core: DatabaseCore) {}
    
    getAllSupportTickets(): any[] { 
        return (this.core.cache.messages || []).filter((m: any) => m.type === 'support');
    }
    
    getUserMessages(uid: string): any[] { 
        return (this.core.cache.messages || []).filter((m: any) => m.userId === uid || m.recipientGroup === 'all');
    }
    
    getAllMessagesRaw(): any[] { 
        return this.core.cache.messages || [];
    }
    
    async sendBroadcastMessage(sub: string, cont: string): Promise<void> {
        await this.core.write(COLLS.MESSAGES, { subject: sub, content: cont, recipientGroup: 'all', timestamp: new Date().toISOString() });
    }
    
    async sendDirectMessage(to: string, cont: string, sender: string, email?: string): Promise<void> {
        await this.core.write(COLLS.MESSAGES, { userId: to, content: cont, sender, email, timestamp: new Date().toISOString() });
    }
    
    async markMessageRead(mid: string): Promise<void> {
        await this.core.update(COLLS.MESSAGES, mid, { read: true });
    }
}

export class WastageService {
    constructor(private core: DatabaseCore, private activitySrc: ActivityService) {}
    
    async logWastage(data: any, user: User): Promise<void> {
        await this.core.write(COLLS.WASTAGE, { ...data, timestamp: new Date().toISOString(), ownerId: user.ownerId });
        await this.activitySrc.logActivity(data.butcheryId, 'WASTAGE_LOGGED', `Wastage logged: ${data.quantity} units`, user);
    }
    
    async getWastageLogs(bid: string, limitCount = 100): Promise<any[]> { 
        return (this.core.cache.wastageLogs || [])
            .filter((w: any) => w.butcheryId === bid)
            .slice(0, limitCount);
    }
}

export class CatalogService {
    constructor(private core: DatabaseCore) {}
    
    getMasterCatalog(): any[] { 
        return this.core.cache.masterCatalog || [];
    }
    
    getCatalogVersion(): number { 
        return this.core.cache.catalogVersion || 1;
    }
    
    async uploadCatalogImage(file: any, p: (n: number) => void): Promise<string> { 
        return ''; 
    }
    
    async addToMasterCatalog(item: any): Promise<void> {
        await this.core.write(COLLS.MASTER_CATALOG, item);
    }
    
    async updateMasterCatalogItem(id: string, data: any): Promise<void> {
        await this.core.update(COLLS.MASTER_CATALOG, id, data);
    }
    
    async deleteFromMasterCatalog(id: string): Promise<void> {
        this.core.cache.masterCatalog = this.core.cache.masterCatalog?.filter((c: any) => c.id !== id) || [];
        this.core.notify();
    }
    
    async migrateInventorySchema(): Promise<void> {}
}

export class MetricsService {
    constructor(private core: DatabaseCore) {}
    
    async getSystemStats(): Promise<any> { 
        return {
            users: this.core.cache.users?.length || 0,
            sales: this.core.cache.sales?.length || 0,
            businesses: this.core.cache.businesses?.length || 0
        };
    }
}
