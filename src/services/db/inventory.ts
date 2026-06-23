import { DatabaseCore } from './core';
import { COLLS } from './config';
import { InventoryItem, InventoryLog, User } from '../../types';
import { ActivityService } from './activity';
import { doc, deleteDoc, query, collection, where, getDocs, limit } from 'firebase/firestore';

export class InventoryService {
    constructor(private core: DatabaseCore, private activityService: ActivityService) {}

    public getInventory(bid: string): InventoryItem[] { 
        return (this.core.cache.inventory || []).filter((i: any) => i.butcheryId === bid); 
    }

    public async addInventoryItem(data: any, user: User) { 
        const ownerId = user.ownerId || user.id;
        const newItem = await this.core.write(COLLS.INVENTORY, { ...data, ownerId });
        
        await this.logInventoryAction({
            id: `log-${Date.now()}`,
            itemId: newItem.id,
            itemName: newItem.name,
            action: 'create',
            details: { initialStock: newItem.currentStock, price: newItem.sellingPrice },
            userId: user.id,
            userEmail: user.email,
            userRole: user.role,
            timestamp: new Date().toISOString(),
            ownerId 
        });

        await this.activityService.logActivity(data.butcheryId, 'inventory', `Added new item: ${newItem.name}`, user);
        return newItem;
    }

    public async updateInventoryWithLog(itemId: string, data: Partial<InventoryItem>, user: User, logAction: 'edit' | 'receive_stock') {
        const currentItem = this.getInventory(data.butcheryId || '').find(i => i.id === itemId);
        
        await this.core.update(COLLS.INVENTORY, itemId, {
            ...data,
            lastUpdatedBy: user.id,
            lastUpdatedRole: user.role,
            lastUpdatedAt: new Date().toISOString()
        });

        const changes = Object.keys(data).reduce((acc: any, key) => {
            if (currentItem && (currentItem as any)[key] !== (data as any)[key]) {
                acc[key] = { from: (currentItem as any)[key], to: (data as any)[key] };
            }
            return acc;
        }, {});

        await this.logInventoryAction({
            id: `log-${Date.now()}`,
            itemId,
            itemName: currentItem?.name || 'Unknown Item',
            action: logAction,
            changes,
            userId: user.id,
            userEmail: user.email,
            userRole: user.role,
            timestamp: new Date().toISOString(),
            ownerId: user.ownerId || user.id
        });

        let msg = `Updated ${currentItem?.name || 'Item'}`;
        if (logAction === 'receive_stock') {
            const added = (data.currentStock || 0) - (currentItem?.currentStock || 0);
            msg = `Received ${added} ${currentItem?.unit || 'units'} of ${currentItem?.name}`;
        }
        await this.activityService.logActivity(data.butcheryId || currentItem?.butcheryId || '', 'inventory', msg, user);
    }

    public async logInventoryAction(log: any) {
        const logData = { ...log, id: log.id?.startsWith('log-') ? log.id : this.core.generateSortableId('log') };
        await this.core.write(COLLS.INVENTORY_LOGS, logData);
    }

    public async deleteInventoryItem(itemId: string, user: User) {
        const currentItem = this.core.cache.inventory.find((i: any) => i.id === itemId);
        if (!currentItem) return;

        const idx = this.core.cache.inventory.findIndex((i: any) => i.id === itemId);
        if (idx !== -1) {
            this.core.cache.inventory.splice(idx, 1);
            if (this.core.useCloud && this.core.db) {
                await deleteDoc(doc(this.core.db, COLLS.INVENTORY, itemId));
            }
            this.core.notify();
        }

        await this.logInventoryAction({
            id: `log-${Date.now()}`,
            itemId,
            itemName: currentItem.name,
            action: 'delete',
            details: { reason: 'User initiated deletion' },
            userId: user.id,
            userEmail: user.email,
            userRole: user.role,
            timestamp: new Date().toISOString(),
            ownerId: user.ownerId || user.id
        });

        await this.activityService.logActivity(currentItem.butcheryId, 'inventory', `Deleted ${currentItem.name} from inventory`, user);
    }

    public async getInventoryLogs(butcheryId: string, limitCount: number = 100): Promise<InventoryLog[]> {
        if (this.core.useCloud && this.core.db) {
            const q = query(collection(this.core.db, COLLS.INVENTORY_LOGS), where('ownerId', '==', this.core.currentOwnerId), limit(limitCount * 4));
            const snap = await getDocs(q);
            let logs = snap.docs.map(d => ({ id: d.id, ...d.data() } as InventoryLog));
            const butcheryItemIds = this.getInventory(butcheryId).map(i => i.id);
            return logs.filter(l => l.inventoryItemId && butcheryItemIds.includes(l.inventoryItemId))
                       .sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                       .slice(0, limitCount);
        }
        return [];
    }
}
