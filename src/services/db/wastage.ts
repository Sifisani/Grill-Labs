import { DatabaseCore } from './core';
import { COLLS } from './config';
import { WastageLog, User } from '../../types';
import { ActivityService } from './activity';
import { query, collection, where, getDocs } from 'firebase/firestore';

export class WastageService {
    constructor(private core: DatabaseCore, private activityService: ActivityService) {}

    public async logWastage(data: any, user: User) {
        await this.core.ensureReady();
        
        const item = this.core.cache.inventory.find((i: any) => i.id === data.inventoryItemId);
        if (!item) throw new Error("Item not found");

        const logId = this.core.generateSortableId('waste');
        const logData = {
            id: logId,
            ...data,
            itemName: item.name,
            costLoss: item.costPrice * data.quantity,
            reportedBy: `${user.firstName} ${user.lastName}`,
            timestamp: new Date().toISOString(),
            ownerId: user.ownerId || user.id
        };

        await this.core.write(COLLS.WASTAGE_LOGS, logData);

        const newStock = Math.max(0, item.currentStock - data.quantity);
        await this.core.update(COLLS.INVENTORY, item.id, { 
            currentStock: newStock,
            lastUpdatedBy: user.id,
            lastUpdatedAt: new Date().toISOString()
        });

        await this.activityService.logActivity(data.butcheryId, 'stock', `Wastage Reported: ${data.quantity}x ${item.name} (${data.reason})`, user);

        return logData;
    }

    public async getWastageLogs(butcheryId: string, limitCount: number = 100): Promise<WastageLog[]> {
        if (this.core.useCloud && this.core.db) {
            const q = query(collection(this.core.db, COLLS.WASTAGE_LOGS), where('ownerId', '==', this.core.currentOwnerId));
            const snap = await getDocs(q);
            let logs = snap.docs.map(d => ({ id: d.id, ...d.data() } as WastageLog));
            return logs.filter(l => l.butcheryId === butcheryId)
                       .sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                       .slice(0, limitCount);
        }
        return [];
    }
}
