import { DatabaseCore } from './core';
import { COLLS } from './config';
import { Sale, User } from '../../types';
import { doc, getDocs, runTransaction, query, collection, where } from 'firebase/firestore';

export class SalesService {
    constructor(private core: DatabaseCore) {}

    public async getSalesForMonth(bid: string, year: number, month: number): Promise<Sale[]> {
        if (this.core.useCloud && this.core.db) {
            const start = new Date(year, month, 1);
            const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
            const q = query(
                collection(this.core.db, COLLS.SALES), 
                where('ownerId', '==', this.core.currentOwnerId)
            );
            const snap = await getDocs(q);
            let sales = snap.docs.map(d => ({ id: d.id, ...d.data() } as Sale));
            return sales.filter(s => s.butcheryId === bid && new Date(s.timestamp) >= start && new Date(s.timestamp) <= end)
                        .sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        }
        return [];
    }

    public async getSalesHistory(bid: string, startDate: string): Promise<Sale[]> {
        if (this.core.useCloud && this.core.db) {
            const q = query(collection(this.core.db, COLLS.SALES), where('ownerId', '==', this.core.currentOwnerId));
            const snap = await getDocs(q);
            let sales = snap.docs.map(d => ({ id: d.id, ...d.data() } as Sale));
            return sales.filter(s => s.butcheryId === bid && new Date(s.timestamp) >= new Date(startDate))
                        .sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        }
        return [];
    }

    public async createSale(data: any): Promise<Sale> {
        await this.core.ensureReady();
        if (this.core.useCloud && this.core.db) {
            try {
               return await runTransaction(this.core.db, async (transaction) => {
                   for (const item of data.items) {
                       const itemRef = doc(this.core.db!, COLLS.INVENTORY, item.inventoryItemId);
                       const itemDoc = await transaction.get(itemRef);
                       if (!itemDoc.exists()) throw new Error(`Item ${item.name} not found in cloud.`);
                       const currentStock = itemDoc.data().currentStock;
                       if (currentStock < item.quantity) {
                           throw new Error(`Insufficient stock for ${item.name}. Available: ${currentStock}`);
                       }
                       transaction.update(itemRef, { currentStock: currentStock - item.quantity });
                   }
                   const saleId = this.core.generateSortableId('sale');
                   const saleRef = doc(this.core.db!, COLLS.SALES, saleId);
                   const finalSale = { ...data, id: saleId, timestamp: new Date().toISOString(), status: 'completed' };
                   transaction.set(saleRef, finalSale);
                   
                   const actId = this.core.generateSortableId('act');
                   const actRef = doc(this.core.db!, COLLS.ACTIVITY, actId);
                   transaction.set(actRef, {
                      id: actId,
                      butcheryId: data.butcheryId,
                      type: 'sale',
                      message: `Sale processed: R${data.totalAmount.toFixed(2)}`,
                      userName: data.cashierName,
                      userRole: data.cashierRole,
                      timestamp: new Date().toISOString(),
                      ownerId: data.ownerId 
                   });
                   return finalSale;
               });
            } catch (e: any) {
                console.error("Transaction Failed:", e);
                if (e.message && (e.message.includes("Insufficient stock") || e.message.includes("not found"))) { throw e; }
                console.warn("Cloud transaction failed. Falling back to local processing.", e.message);
            }
        }

        const sale = await this.core.write(COLLS.SALES, { ...data, timestamp: new Date().toISOString(), status: 'completed' });
        for (const item of data.items) {
            const invItem = this.core.cache.inventory.find((i: any) => i.id === item.inventoryItemId);
            if (invItem) {
                await this.core.update(COLLS.INVENTORY, invItem.id, { currentStock: Math.max(0, invItem.currentStock - item.quantity) });
            }
        }
        return sale as Sale;
    }

    public async voidSale(sale: Sale, reason: string, user: User) {
        await this.core.ensureReady();
        
        if (sale.status === 'voided') throw new Error("Sale is already voided");

        const voidData = {
            status: 'voided',
            voidDetails: {
                reason,
                voidedBy: user.id,
                voidedByName: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email,
                timestamp: new Date().toISOString()
            }
        };

        if (this.core.useCloud && this.core.db) {
            try {
                await runTransaction(this.core.db, async (transaction) => {
                    const saleRef = doc(this.core.db!, COLLS.SALES, sale.id);
                    const saleDoc = await transaction.get(saleRef);
                    if (!saleDoc.exists()) throw new Error("Sale not found in cloud");
                    if (saleDoc.data().status === 'voided') throw new Error("Sale already voided in cloud");

                    const itemReads = [];
                    for (const item of sale.items) {
                        const itemRef = doc(this.core.db!, COLLS.INVENTORY, item.inventoryItemId);
                        itemReads.push({ ref: itemRef, qty: item.quantity, snapshot: await transaction.get(itemRef) });
                    }

                    transaction.update(saleRef, voidData);

                    for (const read of itemReads) {
                        if (read.snapshot.exists()) {
                            const currentStock = read.snapshot.data().currentStock || 0;
                            transaction.update(read.ref, { 
                                currentStock: currentStock + read.qty,
                                lastUpdatedAt: new Date().toISOString(),
                                lastUpdatedBy: user.id
                            });
                        }
                    }

                    const actId = this.core.generateSortableId('act');
                    const actRef = doc(this.core.db!, COLLS.ACTIVITY, actId);
                    transaction.set(actRef, {
                        id: actId,
                        butcheryId: sale.butcheryId,
                        type: 'admin',
                        message: `Sale #${sale.id.slice(-4)} VOIDED: ${reason}`,
                        userName: voidData.voidDetails.voidedByName,
                        userRole: user.role,
                        timestamp: new Date().toISOString(),
                        ownerId: user.ownerId || user.id,
                        metadata: { saleId: sale.id, originalAmount: sale.totalAmount }
                    });
                });
            } catch (e: any) {
                console.error("Void Transaction Failed:", e);
                throw e; 
            }
        } else {
            (this.core as any).addToSyncQueue({ type: 'UPDATE', coll: COLLS.SALES, docId: sale.id, data: voidData });
        }

        sale.items.forEach((item: any) => {
            const invItem = this.core.cache.inventory.find((i: any) => i.id === item.inventoryItemId);
            if (invItem) {
                this.core.update(COLLS.INVENTORY, invItem.id, { currentStock: invItem.currentStock + item.quantity });
            }
        });

        const idx = this.core.cache.sales.findIndex((s: any) => s.id === sale.id);
        if (idx !== -1) {
            this.core.cache.sales[idx] = { ...this.core.cache.sales[idx], ...voidData };
            this.core.notify();
        }
    }
}
