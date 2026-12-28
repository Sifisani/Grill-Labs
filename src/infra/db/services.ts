import { DatabaseCore } from './core';
import { User, LoginResponse, InventoryItem, Sale, CatalogItem, Butchery, Business, RegisterData, ALL_PERMISSIONS } from '@core/domain/types';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { COLLS } from './config';
import { WriteOp, buildStockOps, round2, round4 } from './stockOps';
import { buildAuditFeed } from '@core/domain/audit';
import { planStarterInstall, starterToCatalogDoc } from '@core/domain/catalog';
import { StarterPackId } from '@core/shared/starterCatalog';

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
    
    async updateInventoryWithLog(id: string, data: Partial<InventoryItem> & { stockDelta?: number }, user: User, logAction: string): Promise<void> {
        const { stockDelta, currentStock, ...fields } = data;
        const delta = round4(Number(stockDelta) || 0);
        const item = this.core.cache.inventory?.find((i: any) => i.id === id);
        const ops: WriteOp[] = [];
        let logOps: WriteOp[] = [];
        let stockInc: { field: string; by: number } | undefined;

        if (delta !== 0) {
            const stockOps = buildStockOps({
                lines: [{ inventoryItemId: id, quantity: Math.abs(delta) }],
                inventory: this.core.cache.inventory || [],
                direction: delta > 0 ? 1 : -1,
                reason: `Stock adjustment: ${logAction}`,
                timestamp: new Date().toISOString(),
                ownerId: user.ownerId || user.id,
                newId: (prefix) => this.core.generateSortableId(prefix)
            });
            const inc = stockOps.find((o): o is Extract<WriteOp, { kind: 'increment' }> => o.kind === 'increment');
            if (inc) stockInc = { field: inc.field, by: inc.by };
            logOps = stockOps.filter(o => o.kind !== 'increment');
        }

        if (Object.keys(fields).length > 0 || stockInc) {
            ops.push({
                kind: 'update',
                coll: COLLS.INVENTORY,
                id,
                data: fields,
                ...(stockInc ? { increments: [stockInc] } : {})
            });
        }
        ops.push(...logOps);
        if (ops.length > 0) await this.core.commitOps(ops);

        if (item) {
            const stockNote = delta !== 0 ? `, stock ${delta > 0 ? '+' : ''}${delta}` : '';
            await this.activitySrc.logActivity(item.butcheryId, 'INVENTORY_UPDATE', `Updated item: ${item.name} (${logAction}${stockNote})`, user);
        }
    }

    async adjustStock(id: string, delta: number, user: User, reason: string = 'receive_stock'): Promise<void> {
        await this.updateInventoryWithLog(id, { stockDelta: delta }, user, reason);
    }
    
    async logInventoryAction(log: any): Promise<void> {
        await this.core.write(COLLS.INVENTORY_LOGS, log);
    }
    
    async deleteInventoryItem(id: string, user: User): Promise<void> {
        const item = this.core.cache.inventory?.find((i: any) => i.id === id);
        if (item) {
            await this.activitySrc.logActivity(item.butcheryId, 'INVENTORY_DELETE', `Deleted item: ${item.name}`, user);
            await this.core.delete(COLLS.INVENTORY, id);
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
        const timestamp = data.timestamp || new Date().toISOString();
        const saleId = data.id || this.core.generateSortableId('sale');
        const total = round2(Number(data.totalAmount) || 0);
        const saleDoc: any = {
            ...data,
            id: saleId,
            timestamp,
            status: data.status || 'completed',
            totalAmount: total
        };
        if (data.amountTendered !== undefined) saleDoc.amountTendered = round2(Number(data.amountTendered) || total);
        if (data.changeGiven !== undefined) saleDoc.changeGiven = round2(Number(data.changeGiven) || 0);

        // The sale, every stock deduction and every stock log are saved together or not at all.
        const ops: WriteOp[] = [
            { kind: 'set', coll: COLLS.SALES, id: saleId, data: saleDoc },
            ...buildStockOps({
                lines: (data.items || []) as any[],
                inventory: this.core.cache.inventory || [],
                direction: -1,
                reason: `Sale ${saleId}`,
                timestamp,
                ownerId: data.ownerId,
                newId: (prefix) => this.core.generateSortableId(prefix)
            })
        ];
        await this.core.commitOps(ops);
        return saleDoc as Sale;
    }
    
    async voidSale(sale: Sale, reason: string, user: User): Promise<void> {
        const current = (this.core.cache.sales || []).find((s: any) => s.id === sale.id) || sale;
        if (current.status === 'voided') {
            throw new Error('This sale has already been voided.');
        }

        const voidTimestamp = new Date().toISOString();
        const voidDetails = {
            reason,
            voidedBy: user.id,
            voidedByName: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.name || user.email,
            timestamp: voidTimestamp
        };

        // Mark the sale voided and put the stock back in one all-or-nothing commit.
        const ops: WriteOp[] = [
            { kind: 'update', coll: COLLS.SALES, id: sale.id, data: { status: 'voided', voidReason: reason, voidDetails } },
            ...buildStockOps({
                lines: (sale.items || []) as any[],
                inventory: this.core.cache.inventory || [],
                direction: 1,
                reason: `Void Sale: ${reason}`,
                timestamp: voidTimestamp,
                ownerId: user.ownerId || user.id,
                newId: (prefix) => this.core.generateSortableId(prefix)
            })
        ];
        await this.core.commitOps(ops);
    }
    
    /** Completed sales for a calendar month (voided sales are excluded so revenue is never overstated). */
    async getSalesForMonth(bid: string, year: number, month: number): Promise<Sale[]> { 
        return (this.core.cache.sales || []).filter((s: any) => {
            if (s.butcheryId !== bid) return false;
            if (s.status === 'voided') return false;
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

    /** Online: user accounts are created/changed by the secure server API, never by the browser. */
    private get usesServerApi(): boolean {
        return !!(this.core.useCloud && this.core.auth?.currentUser);
    }

    private async callUserApi(path: string, body: Record<string, any>): Promise<any> {
        const current = this.core.auth?.currentUser;
        if (!current) throw new Error('You must be signed in online to manage users.');
        const token = await current.getIdToken();
        const res = await fetch(path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(body)
        });
        const json = await res.json().catch(() => null);
        if (!json || typeof json !== 'object') {
            // e.g. the host returned a web page instead of the API (route not deployed) or crashed
            throw new Error(`The user service is not available on this server (HTTP ${res.status}).`);
        }
        if (!res.ok) throw new Error(json.error || `The user service failed (HTTP ${res.status}).`);
        if (json.success !== true) throw new Error('The user service returned an unexpected response.');
        return json;
    }
    
    async createUser(data: Partial<User>, ownerId: string): Promise<void> {
        const password = data.password || data.passwordHash || '';
        if (this.usesServerApi) {
            await this.callUserApi('/api/create-user', {
                email: data.email,
                password,
                role: data.role,
                firstName: data.firstName,
                lastName: data.lastName,
                permissions: data.permissions,
                butcheryId: data.butcheryId
            });
            return; // the new profile arrives through the live user list
        }
        // Local/offline mode only (no cloud login exists in this mode)
        const { passwordHash, ...rest } = data;
        await this.core.write(COLLS.USERS, { ...rest, password, ownerId });
    }
    
    async updateUser(uid: string, data: Partial<User>): Promise<void> {
        const { password, passwordHash, ...safe } = data;
        await this.core.update(COLLS.USERS, uid, safe);
    }

    async setUserPassword(uid: string, password: string): Promise<void> {
        if (this.usesServerApi) {
            await this.callUserApi('/api/manage-user', { action: 'setPassword', uid, password });
            return;
        }
        await this.core.update(COLLS.USERS, uid, { password });
    }
    
    async deleteUser(uid: string): Promise<void> {
        if (this.usesServerApi) {
            await this.callUserApi('/api/manage-user', { action: 'delete', uid });
            return; // the live user list removes them
        }
        await this.core.delete(COLLS.USERS, uid);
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
            userName: user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email,
            userRole: user.role,
            timestamp: new Date().toISOString(),
            ownerId: user.ownerId || user.id
        });
    }

    /** Logged events plus every sale and void for this branch, newest first (see buildAuditFeed). */
    async getAuditFeed(bid: string, limitCount = 100): Promise<any[]> {
        return buildAuditFeed(this.core.cache.activity || [], this.core.cache.sales || [], bid, limitCount);
    }

    /** Records that someone signed in, and stamps their profile so owners can see who is online. */
    async recordLogin(user: User): Promise<void> {
        const now = new Date().toISOString();
        try {
            await this.core.update(COLLS.USERS, user.id, { lastLoginAt: now, lastSeenAt: now });
        } catch (e) {
            console.warn('Could not stamp last sign-in on the profile:', e); // the login is still logged below
        }
        await this.logActivity(user.butcheryId || 'all', 'LOGIN', `${user.name || user.firstName || user.email} signed in`, user);
    }

    /** Heartbeat: "this person's app is open right now". Called about once a minute while the app is visible. */
    async touchPresence(user: User): Promise<void> {
        await this.core.update(COLLS.USERS, user.id, { lastSeenAt: new Date().toISOString() });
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
        await this.core.update(COLLS.MESSAGES, mid, { isRead: true, read: true });
    }
}

export class WastageService {
    constructor(private core: DatabaseCore, private activitySrc: ActivityService) {}
    
    async logWastage(data: any, user: User): Promise<void> {
        const qty = round4(Number(data.quantity));
        if (!(qty > 0)) throw new Error('Wastage quantity must be greater than zero.');
        const invItem = (this.core.cache.inventory || []).find((i: any) => i.id === data.inventoryItemId);
        if (!invItem) throw new Error('Inventory item not found.');

        const timestamp = new Date().toISOString();
        const logId = this.core.generateSortableId('doc');
        const logDoc = {
            ...data,
            id: logId,
            quantity: qty,
            itemName: invItem.name,
            costLoss: round2(qty * (Number(invItem.costPrice) || 0)),
            reportedBy: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.name || user.email || 'Unknown',
            timestamp,
            ownerId: user.ownerId
        };

        // The wastage record and the stock deduction are saved together or not at all.
        const ops: WriteOp[] = [
            { kind: 'set', coll: COLLS.WASTAGE_LOGS, id: logId, data: logDoc },
            ...buildStockOps({
                lines: [{ inventoryItemId: invItem.id, quantity: qty }],
                inventory: this.core.cache.inventory || [],
                direction: -1,
                reason: `Wastage: ${data.reason || 'unspecified'}`,
                timestamp,
                ownerId: user.ownerId,
                newId: (prefix) => this.core.generateSortableId(prefix)
            })
        ];
        await this.core.commitOps(ops);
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
        await this.core.delete(COLLS.MASTER_CATALOG, id, 'masterCatalog');
    }
    
    async migrateInventorySchema(): Promise<void> {}

    // ---------------- The business's OWN catalog ----------------

    /** This business's catalog, A-Z by category then name. Hidden (archived) items are left out unless asked for. */
    getCatalog(includeHidden = false): CatalogItem[] {
        const all: CatalogItem[] = this.core.cache.catalog || [];
        return all
            .filter(i => includeHidden || i.isActive !== false)
            .slice()
            .sort((a, b) =>
                (a.category || '').localeCompare(b.category || '') ||
                (a.subcategory || '').localeCompare(b.subcategory || '') ||
                (a.name || '').localeCompare(b.name || ''));
    }

    async addCatalogItem(data: Partial<CatalogItem>, user: User): Promise<CatalogItem> {
        const ownerId = user.ownerId || user.id;
        const name = (data.name || '').trim();
        if (!name) throw new Error('Please enter a name.');
        const exists = this.getCatalog(true).some(i =>
            i.category === data.category && (i.name || '').trim().toLowerCase() === name.toLowerCase());
        if (exists) throw new Error(`"${name}" is already in your catalog.`);
        const doc = {
            name, category: data.category || 'Other', subcategory: (data.subcategory || '').trim(),
            defaultUnit: data.defaultUnit || 'kg', aliases: data.aliases || [], variants: data.variants || [],
            ownerId, isActive: true, createdAt: new Date().toISOString()
        };
        return await this.core.write(COLLS.CATALOG_ITEMS, doc) as CatalogItem;
    }

    async updateCatalogItem(id: string, data: Partial<CatalogItem>): Promise<void> {
        const { id: _id, ownerId: _o, starterKey: _k, ...fields } = data as any; // identity never changes
        await this.core.update(COLLS.CATALOG_ITEMS, id, fields);
    }

    /** Starter items are hidden (so "add missing items" never brings them back); your own items are erased. */
    async removeCatalogItem(id: string): Promise<void> {
        const item = (this.core.cache.catalog || []).find((i: CatalogItem) => i.id === id);
        if (item?.starterKey) await this.core.update(COLLS.CATALOG_ITEMS, id, { isActive: false });
        else await this.core.delete(COLLS.CATALOG_ITEMS, id);
    }

    async restoreCatalogItem(id: string): Promise<void> {
        await this.core.update(COLLS.CATALOG_ITEMS, id, { isActive: true });
    }

    /**
     * Copies the chosen starter packs into this business's catalog. Only items the business does not have yet are
     * added: nothing is duplicated, hidden items stay hidden, and nothing the owner edited is overwritten.
     */
    async installStarterPacks(packIds: StarterPackId[], user: User): Promise<{ added: number; skipped: number }> {
        const ownerId = user.ownerId || user.id;
        const existing: CatalogItem[] = this.core.cache.catalog || [];
        const toAdd = planStarterInstall(existing, packIds);
        const now = new Date().toISOString();
        const ops: WriteOp[] = toAdd.map(item => {
            const doc = starterToCatalogDoc(item, ownerId, now);
            return { kind: 'set' as const, coll: COLLS.CATALOG_ITEMS, id: doc.id, data: doc };
        });
        for (let i = 0; i < ops.length; i += 400) {
            await this.core.commitOps(ops.slice(i, i + 400));
        }
        const requested = planStarterInstall([], packIds).length;
        return { added: toAdd.length, skipped: requested - toAdd.length };
    }
}

export class MetricsService {
    constructor(private core: DatabaseCore) {}
    
    /** Real figures from this account's loaded data (sales: the last 35 days; voided sales are not counted). */
    async getSystemStats(): Promise<any> { 
        const c = this.core.cache;
        const completed = (c.sales || []).filter((s: any) => s.status !== 'voided');
        return {
            totalUsers: c.users?.length || 0,
            activeBusinesses: c.butcheries?.length || 0,
            totalTransactions: completed.length,
            totalRevenue: completed.reduce((sum: number, s: any) => sum + (Number(s.totalAmount) || 0), 0),
            lowStockAlerts: (c.inventory || []).filter((i: any) => i.currentStock <= i.minStock).length,
            totalMessages: c.messages?.length || 0
        };
    }
}
