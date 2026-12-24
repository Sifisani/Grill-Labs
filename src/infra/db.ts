import { DatabaseCore } from './db/core';
import { 
    AuthService, InventoryService, SalesService, UsersService, 
    TenantService, ActivityService, MessagesService, WastageService, 
    CatalogService, MetricsService 
} from './db/services';

import { COLLS } from './db/config';
import { sendPasswordResetEmail } from 'firebase/auth';
import type { LoginResponse, User, Business, Butchery, InventoryItem, Sale, MasterCatalogItem, CatalogItem, SystemActivity, InventoryLog, WastageLog, Message } from '@core/domain/types';
import type { StarterPackId } from '@core/shared/starterCatalog';
export { COLLS };

class DatabaseFacade {
    public core: DatabaseCore;
    private authSrc: AuthService;
    private invSrc: InventoryService;
    private salesSrc: SalesService;
    private usersSrc: UsersService;
    private tenantSrc: TenantService;
    private activitySrc: ActivityService;
    private messageSrc: MessagesService;
    private wasteSrc: WastageService;
    private catalogSrc: CatalogService;
    private metricsSrc: MetricsService;

    constructor() {
        this.core = new DatabaseCore();
        this.authSrc = new AuthService(this.core);
        this.activitySrc = new ActivityService(this.core);
        this.invSrc = new InventoryService(this.core, this.activitySrc);
        this.salesSrc = new SalesService(this.core);
        this.usersSrc = new UsersService(this.core);
        this.tenantSrc = new TenantService(this.core);
        this.messageSrc = new MessagesService(this.core);
        this.wasteSrc = new WastageService(this.core, this.activitySrc);
        this.catalogSrc = new CatalogService(this.core);
        this.metricsSrc = new MetricsService(this.core);
    }

    // --- Core Properties (Proxy) ---
    get useCloud() { return this.core.useCloud; }
    get isSynced() { return this.core.isSynced; }
    get isCloudActive() { return this.core.isCloudActive; }
    get db() { return this.core.db; }

    // --- Core Methods ---
    public async init() { return this.core.init(); }
    public subscribe(l: () => void) { return this.core.subscribe(l); }
    public notify() { this.core.notify(); }
    public async write(coll: string, data: any) { return this.core.write(coll, data); }
    public async update(coll: string, id: string, data: any) { return this.core.update(coll, id, data); }
    
    // --- Auth, Users, Roles ---
    public async login(e: string, p: string) { return this.authSrc.login(e, p); }
    public async registerOwner(data: any) { return this.authSrc.registerOwner(data); }
    public async logout() { return this.authSrc.logout(); }
    public verifyToken(t: string) { try { const uid = atob(t); return this.core.cache.users?.find((u: any) => u.id === uid) || null; } catch { return null; } }
    public async sendPasswordReset(email: string) { 
        await this.core.ensureReady(); 
        if (this.core.auth) {
            const actionCodeSettings = { url: window.location.origin + '/login' };
            await sendPasswordResetEmail(this.core.auth, email, actionCodeSettings); 
        }
        return { success: true }; 
    }
    public async createUser(data: any, ownerId: string) { return this.usersSrc.createUser(data, ownerId); }
    public async updateUser(uid: string, data: Partial<User>) { return this.usersSrc.updateUser(uid, data); }
    public async deleteUser(uid: string) { return this.usersSrc.deleteUser(uid); }
    public async setUserPassword(uid: string, password: string) { return this.usersSrc.setUserPassword(uid, password); }
    public getCurrentUser(): User | null { return this.core.getCurrentUser(); }
    public getUsers(ownerId?: string): User[] { return this.core.getUsers(ownerId); }

    // --- Tenant ---
    public async completeBusinessSetup(bid: string, data: any) { return this.tenantSrc.completeBusinessSetup(bid, data); }
    public async updateBusiness(bid: string, data: Partial<Business>) { return this.tenantSrc.updateBusiness(bid, data); }
    public getAllButcheriesForUser(user: User): Butchery[] { return this.tenantSrc.getAllButcheriesForUser(user); }
    public getButcheries(ownerId: string): Butchery[] { return this.tenantSrc.getButcheries(ownerId); }
    public getBusinesses(uid: string): Business[] { return this.tenantSrc.getBusinesses(uid); }

    // --- Inventory & Wastage ---
    public getInventory(bid: string): InventoryItem[] { return this.invSrc.getInventory(bid); }
    public async addInventoryItem(data: any, user: User) { return this.invSrc.addInventoryItem(data, user); }
    public async updateInventoryWithLog(id: string, data: Partial<InventoryItem> & { stockDelta?: number }, user: User, logAction: 'edit' | 'receive_stock') { return this.invSrc.updateInventoryWithLog(id, data, user, logAction); }
    public async adjustStock(id: string, delta: number, user: User, reason: 'edit' | 'receive_stock' = 'receive_stock') { return this.invSrc.adjustStock(id, delta, user, reason); }
    public async logInventoryAction(log: any) { return this.invSrc.logInventoryAction(log); }
    public async deleteInventoryItem(id: string, user: User) { return this.invSrc.deleteInventoryItem(id, user); }
    public async getInventoryLogs(bid: string, limitCount = 100): Promise<InventoryLog[]> { return this.invSrc.getInventoryLogs(bid, limitCount); }
    public async logWastage(data: any, user: User) { return this.wasteSrc.logWastage(data, user); }
    public async getWastageLogs(bid: string, limitCount = 100): Promise<WastageLog[]> { return this.wasteSrc.getWastageLogs(bid, limitCount); }

    // --- Sales ---
    public async createSale(data: any): Promise<Sale> { return this.salesSrc.createSale(data); }
    public async voidSale(sale: Sale, reason: string, user: User) { return this.salesSrc.voidSale(sale, reason, user); }
    public async getSalesForMonth(bid: string, year: number, month: number): Promise<Sale[]> { return this.salesSrc.getSalesForMonth(bid, year, month); }
    public async getSalesHistory(bid: string, startDate: string): Promise<Sale[]> { return this.salesSrc.getSalesHistory(bid, startDate); }

    // --- Activity & Metrics ---
    public async logActivity(bid: string, type: string, msg: string, user: User) { return this.activitySrc.logActivity(bid, type, msg, user); }
    public async getActivities(bid: string, limitCount = 15): Promise<SystemActivity[]> { return this.activitySrc.getActivities(bid, limitCount); }
    public async getAuditFeed(bid: string, limitCount = 100): Promise<SystemActivity[]> { return this.activitySrc.getAuditFeed(bid, limitCount); }
    public async recordLogin(user: User) { return this.activitySrc.recordLogin(user); }
    public async touchPresence(user: User) { return this.activitySrc.touchPresence(user); }
    public async getAllActivityLogs(): Promise<SystemActivity[]> { return this.activitySrc.getAllActivityLogs(); }
    public async getSystemStats() { return this.metricsSrc.getSystemStats(); }

    // --- Messages ---
    public getAllSupportTickets(): Message[] { return this.messageSrc.getAllSupportTickets(); }
    public getUserMessages(uid: string): Message[] { return this.messageSrc.getUserMessages(uid); }
    public getAllMessagesRaw(): Message[] { return this.messageSrc.getAllMessagesRaw(); }
    public async sendBroadcastMessage(sub: string, cont: string) { return this.messageSrc.sendBroadcastMessage(sub, cont); }
    public async sendDirectMessage(to: string, cont: string, sender: 'admin'|'user', email?: string) { return this.messageSrc.sendDirectMessage(to, cont, sender, email); }
    public async markMessageRead(mid: string) { return this.messageSrc.markMessageRead(mid); }

    // --- Master Catalog ---
    public getMasterCatalog(): MasterCatalogItem[] { return this.catalogSrc.getMasterCatalog(); }
    public getCatalogVersion(): number { return this.catalogSrc.getCatalogVersion(); }
    // The business's own catalog
    public getCatalog(includeHidden = false): CatalogItem[] { return this.catalogSrc.getCatalog(includeHidden); }
    public async addCatalogItem(data: Partial<CatalogItem>, user: User) { return this.catalogSrc.addCatalogItem(data, user); }
    public async updateCatalogItem(id: string, data: Partial<CatalogItem>) { return this.catalogSrc.updateCatalogItem(id, data); }
    public async removeCatalogItem(id: string) { return this.catalogSrc.removeCatalogItem(id); }
    public async restoreCatalogItem(id: string) { return this.catalogSrc.restoreCatalogItem(id); }
    public async installStarterPacks(packIds: StarterPackId[], user: User) { return this.catalogSrc.installStarterPacks(packIds, user); }
    public async uploadCatalogImage(file: File, p: (n: number) => void): Promise<string> { return this.catalogSrc.uploadCatalogImage(file, p); }
    public async addToMasterCatalog(item: any) { return this.catalogSrc.addToMasterCatalog(item); }
    public async updateMasterCatalogItem(id: string, data: Partial<MasterCatalogItem>) { return this.catalogSrc.updateMasterCatalogItem(id, data); }
    public async deleteFromMasterCatalog(id: string) { return this.catalogSrc.deleteFromMasterCatalog(id); }
    public async migrateInventorySchema() { return this.catalogSrc.migrateInventorySchema(); }
}

const db = new DatabaseFacade();
export { db };
export default db;
