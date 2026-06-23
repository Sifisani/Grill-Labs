import { DatabaseCore } from './core';
import { COLLS } from './config';
import { User, SystemActivity } from '../../types';
import { query, collection, where, getDocs } from 'firebase/firestore';

export class ActivityService {
    constructor(private core: DatabaseCore) {}

    public async logActivity(butcheryId: string, type: string, message: string, user: User) {
        const actId = this.core.generateSortableId('act');
        await this.core.write(COLLS.ACTIVITY, {
            id: actId,
            butcheryId,
            type,
            message,
            userName: user.firstName || user.email,
            userRole: user.role,
            timestamp: new Date().toISOString(),
            ownerId: user.ownerId || user.id
        });
    }

    public async getActivities(bid: string, limitCount: number = 15): Promise<SystemActivity[]> {
        if (this.core.useCloud && this.core.db) {
            const q = query(collection(this.core.db, COLLS.ACTIVITY), where('ownerId', '==', this.core.currentOwnerId));
            const snap = await getDocs(q);
            let acts = snap.docs.map(d => ({ id: d.id, ...d.data() } as SystemActivity));
            return acts.filter(a => a.butcheryId === bid)
                       .sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                       .slice(0, limitCount);
        }
        return [];
    }
    
    public async getAllActivityLogs(): Promise<SystemActivity[]> {
        if (this.core.useCloud && this.core.db) {
            const q = query(collection(this.core.db, COLLS.ACTIVITY), where('ownerId', '==', this.core.currentOwnerId));
            const snap = await getDocs(q);
            let acts = snap.docs.map(d => ({ id: d.id, ...d.data() } as SystemActivity));
            return acts.sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 100);
        }
        return [];
    }
}
