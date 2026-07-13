import { DatabaseCore } from './core';
import { User, LoginResponse, InventoryItem, Sale, Butchery, Business, RegisterData } from '@core/domain/types';

export class AuthService {
    constructor(private core: DatabaseCore) {}
    async login(e: string, p: string): Promise<LoginResponse> { return { success: false }; }
    async registerOwner(data: RegisterData): Promise<LoginResponse> { return { success: false }; }
    async logout(): Promise<void> {}
}

export class InventoryService {
    constructor(private core: DatabaseCore, private activitySrc: ActivityService) {}
    getInventory(bid: string): InventoryItem[] { return []; }
    async addInventoryItem(data: Partial<InventoryItem>, user: User): Promise<InventoryItem> { return {} as any; }
    async updateInventoryWithLog(id: string, data: Partial<InventoryItem>, user: User, logAction: string): Promise<void> {}
    async logInventoryAction(log: any): Promise<void> {}
    async deleteInventoryItem(id: string, user: User): Promise<void> {}
    async getInventoryLogs(bid: string, limitCount = 100): Promise<any[]> { return []; }
}

export class SalesService {
    constructor(private core: DatabaseCore) {}
    async createSale(data: Partial<Sale>): Promise<Sale> { return {} as any; }
    async voidSale(sale: Sale, reason: string, user: User): Promise<void> {}
    async getSalesForMonth(bid: string, year: number, month: number): Promise<Sale[]> { return []; }
    async getSalesHistory(bid: string, startDate: string): Promise<Sale[]> { return []; }
}

export class UsersService {
    constructor(private core: DatabaseCore) {}
    async createUser(data: Partial<User>, ownerId: string): Promise<void> {}
    async updateUser(uid: string, data: Partial<User>): Promise<void> {}
    async deleteUser(uid: string): Promise<void> {}
}

export class TenantService {
    constructor(private core: DatabaseCore) {}
    async completeBusinessSetup(bid: string, data: Partial<Business>): Promise<void> {}
    async updateBusiness(bid: string, data: Partial<Business>): Promise<void> {}
    getAllButcheriesForUser(user: User): Butchery[] { return []; }
    getButcheries(ownerId: string): Butchery[] { return []; }
    getBusinesses(uid: string): Business[] { return []; }
}

export class ActivityService {
    constructor(private core: DatabaseCore) {}
    async logActivity(bid: string, type: string, msg: string, user: User): Promise<void> {}
    async getActivities(bid: string, limitCount = 15): Promise<any[]> { return []; }
    async getAllActivityLogs(): Promise<any[]> { return []; }
}

export class MessagesService {
    constructor(private core: DatabaseCore) {}
    getAllSupportTickets(): any[] { return []; }
    getUserMessages(uid: string): any[] { return []; }
    getAllMessagesRaw(): any[] { return []; }
    async sendBroadcastMessage(sub: string, cont: string): Promise<void> {}
    async sendDirectMessage(to: string, cont: string, sender: string, email?: string): Promise<void> {}
    async markMessageRead(mid: string): Promise<void> {}
}

export class WastageService {
    constructor(private core: DatabaseCore, private activitySrc: ActivityService) {}
    async logWastage(data: any, user: User): Promise<void> {}
    async getWastageLogs(bid: string, limitCount = 100): Promise<any[]> { return []; }
}

export class CatalogService {
    constructor(private core: DatabaseCore) {}
    getMasterCatalog(): any[] { return []; }
    getCatalogVersion(): number { return 1; }
    async uploadCatalogImage(file: any, p: (n: number) => void): Promise<string> { return ''; }
    async addToMasterCatalog(item: any): Promise<void> {}
    async updateMasterCatalogItem(id: string, data: any): Promise<void> {}
    async deleteFromMasterCatalog(id: string): Promise<void> {}
    async migrateInventorySchema(): Promise<void> {}
}

export class MetricsService {
    constructor(private core: DatabaseCore) {}
    async getSystemStats(): Promise<any> { return {}; }
}
