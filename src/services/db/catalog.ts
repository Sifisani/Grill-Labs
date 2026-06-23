import { DatabaseCore } from './core';
import { COLLS } from './config';
import { MasterCatalogItem } from '../../types';
import { doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

export class CatalogService {
    constructor(private core: DatabaseCore) {}

    public getMasterCatalog(): MasterCatalogItem[] { return this.core.cache.masterCatalog || []; }
    public getCatalogVersion(): number { return this.core.cache.catalogVersion || 1; }

    public async uploadCatalogImage(file: File, onProgress: (p: number) => void): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => { onProgress(100); resolve(reader.result as string); };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    public async addToMasterCatalog(item: any) {
        if (!this.core.cache.masterCatalog) this.core.cache.masterCatalog = [];
        const id = this.core.generateSortableId('cat');
        const newItem = { id, ...item };
        this.core.cache.masterCatalog.push(newItem);
        this.core.cache.catalogVersion = (this.core.cache.catalogVersion || 1) + 1;
        if (this.core.useCloud && this.core.db) { await setDoc(doc(this.core.db, COLLS.MASTER_CATALOG, id), newItem); }
        this.core.notify();
        return newItem;
    }

    public async updateMasterCatalogItem(id: string, data: Partial<MasterCatalogItem>) {
        if (!this.core.cache.masterCatalog) this.core.cache.masterCatalog = [];
        const idx = this.core.cache.masterCatalog.findIndex((i: any) => i.id === id);
        if (idx !== -1) {
            this.core.cache.masterCatalog[idx] = { ...this.core.cache.masterCatalog[idx], ...data };
            this.core.cache.catalogVersion = (this.core.cache.catalogVersion || 1) + 1;
            if (this.core.useCloud && this.core.db) { await updateDoc(doc(this.core.db, COLLS.MASTER_CATALOG, id), data); }
            this.core.notify();
        }
    }

    public async deleteFromMasterCatalog(id: string) {
        if (!this.core.cache.masterCatalog) this.core.cache.masterCatalog = [];
        const idx = this.core.cache.masterCatalog.findIndex((i: any) => i.id === id);
        if (idx !== -1) {
            this.core.cache.masterCatalog.splice(idx, 1);
            this.core.cache.catalogVersion = (this.core.cache.catalogVersion || 1) + 1;
            if (this.core.useCloud && this.core.db) { await deleteDoc(doc(this.core.db, COLLS.MASTER_CATALOG, id)); }
            this.core.notify();
        }
    }

    public async migrateInventorySchema() {
        if (!this.core.cache.inventory) return;
        
        let migratedCount = 0;
        for (const item of this.core.cache.inventory) {
            let needsUpdate = false;
            const updatedItem: any = { ...item };

            if ('currentStockLevel' in updatedItem) { updatedItem.currentStock = updatedItem.currentStockLevel; delete updatedItem.currentStockLevel; needsUpdate = true; }
            if ('minStockLevel' in updatedItem) { updatedItem.minStock = updatedItem.minStockLevel; delete updatedItem.minStockLevel; needsUpdate = true; }
            if ('maxStockLevel' in updatedItem) { updatedItem.maxStock = updatedItem.maxStockLevel; delete updatedItem.maxStockLevel; needsUpdate = true; }
            if ('unitOfMeasure' in updatedItem) { updatedItem.unit = updatedItem.unitOfMeasure; delete updatedItem.unitOfMeasure; needsUpdate = true; }
            if ('uom' in updatedItem) { updatedItem.unit = updatedItem.uom; delete updatedItem.uom; needsUpdate = true; }
            if ('pricePerUnit' in updatedItem) { updatedItem.sellingPrice = updatedItem.pricePerUnit; delete updatedItem.pricePerUnit; needsUpdate = true; }
            if ('type' in updatedItem) { updatedItem.category = updatedItem.type; delete updatedItem.type; needsUpdate = true; }

            if (needsUpdate) {
                const idx = this.core.cache.inventory.findIndex((i: any) => i.id === item.id);
                if (idx !== -1) {
                    this.core.cache.inventory[idx] = updatedItem;
                    if (this.core.useCloud && this.core.db) {
                        await setDoc(doc(this.core.db, COLLS.INVENTORY, item.id), updatedItem);
                    }
                    migratedCount++;
                }
            }
        }

        if (migratedCount > 0) {
            this.core.saveToStorage();
            this.core.notify();
            console.log(`Migrated ${migratedCount} inventory items to new schema.`);
        }
    }
}
