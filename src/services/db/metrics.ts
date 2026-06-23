import { DatabaseCore } from './core';
import { COLLS } from './config';
import { query, collection, where, getDocs, limit } from 'firebase/firestore';

export class MetricsService {
    constructor(private core: DatabaseCore) {}

    public async getSystemStats() {
        let totalRevenue = 0;
        let totalTransactions = 0;

        if (this.core.useCloud && this.core.db) {
            try {
                const q = query(collection(this.core.db, COLLS.SALES), where('ownerId', '==', this.core.currentOwnerId), limit(500));
                const snap = await getDocs(q);
                totalTransactions = snap.size;
                totalRevenue = snap.docs.reduce((sum, doc) => sum + (doc.data().totalAmount || 0), 0);
            } catch (e) {
                console.warn("Failed to fetch system stats from cloud", e);
            }
        }

        const lowStockAlerts = (this.core.cache.inventory || []).filter((item: any) => item.currentStock <= item.minStock).length;
        const totalMessages = this.core.cache.messages ? this.core.cache.messages.length : 0;
        const dbSize = new Blob([JSON.stringify(this.core.cache)]).size;
        const dbSizeMb = (dbSize / 1024 / 1024).toFixed(2) + ' MB';

        return {
            totalUsers: (this.core.cache.users || []).length,
            activeBusinesses: (this.core.cache.businesses || []).length,
            totalTransactions,
            totalRevenue,
            lowStockAlerts,
            totalMessages,
            databaseSize: dbSizeMb,
            systemVersion: '2.1.0'
        };
    }
}
