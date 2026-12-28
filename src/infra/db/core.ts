import { FirebaseApp, initializeApp } from 'firebase/app';
import { Firestore, getFirestore, collection, doc, setDoc, updateDoc, deleteDoc, onSnapshot, query, where, or, limit, orderBy, documentId, writeBatch, increment, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { Auth, getAuth, onAuthStateChanged } from 'firebase/auth';
import { COLLS } from './config';
import { WriteOp, round4 } from './stockOps';
import { SALES_WINDOW_DAYS } from '@core/domain/trend';
import { firebaseConfig, isCloudConfigured } from '../firebase/cloudConfig';
import { User } from '@core/domain/types';

export class DatabaseCore {
    public cache: any = {
        users: [], businesses: [], butcheries: [], inventory: [], inventoryLogs: [],
        sales: [], activity: [], messages: [], masterCatalog: [], wastageLogs: [],
        syncQueue: [],
        catalogVersion: 1
    };

    public listeners: (() => void)[] = [];
    public cloudUnsubscribers: (() => void)[] = [];
    public profileUnsub: (() => void) | null = null;
    public masterCatalogUnsub: (() => void) | null = null;
    public currentOwnerId: string | null = null;
    public currentRole: string | null = null;
    public syncStatus: Record<string, boolean> = {};
    public useCloud = false; 
    public app: FirebaseApp | null = null;
    public db: Firestore | null = null;
    public auth: Auth | null = null;
    public currentUid: string | null = null;
    public isHybridLogin = false;
    
    public initPromise: Promise<void> | null = null;
    public isSynced = false;
    public isCloudActive = false;

    constructor() {
        if (typeof window !== 'undefined') {
            window.addEventListener('online', () => {
                console.log("Network restored. Processing Sync Queue...");
                this.processSyncQueue();
            });
        }
    }

    public async init() {
        if (this.initPromise) return this.initPromise;
        
        this.initPromise = (async () => {
            this.loadFromStorage(); 
            if (isCloudConfigured()) {
                try {
                    this.app = initializeApp(firebaseConfig);
                    try {
                        // Keeps pending writes and cached data on the device, so a sale made while offline
                        // survives a refresh and syncs when the connection returns.
                        this.db = initializeFirestore(this.app, {
                            localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
                        });
                    } catch (e) {
                        console.warn('Offline storage unavailable, using standard Firestore:', e);
                        this.db = getFirestore(this.app);
                    }
                    this.auth = getAuth(this.app);
                    this.useCloud = true;

                    onAuthStateChanged(this.auth, (user) => {
                        if (user) {
                            this.currentUid = user.uid;
                            this.isCloudActive = true;
                            this.isHybridLogin = false; 
                            this.syncProfileAndInfra(user.uid);
                            this.syncMasterCatalog(); 
                            this.processSyncQueue(); 
                            
                            setTimeout(() => this.syncLocalUsersToCloud(), 5000);
                        } else {
                            if (!this.isHybridLogin) {
                                this.currentUid = null;
                                this.isCloudActive = false;
                                this.isSynced = false;
                                this.currentOwnerId = null;
                                this.currentRole = null;
                                if (this.masterCatalogUnsub) {
                                    this.masterCatalogUnsub();
                                    this.masterCatalogUnsub = null;
                                }
                                this.clearCloudSync();
                                this.notify();
                            }
                        }
                    });
                } catch (e) {
                    console.error("[CTO Diagnostic] Cloud Handshake Failed. Defaulting to Local Persistence:", e);
                    this.useCloud = false;
                }
            }
        })();

        return this.initPromise;
    }

    public async ensureReady() {
        if (!this.useCloud) return;
        if (!this.initPromise) await this.init();
        try {
          await this.initPromise;
        } catch (e) {
          this.useCloud = false;
        }
    }

    /** Retired: user accounts are now created only by the secure server API (api/create-user). */
    public async syncLocalUsersToCloud() {
        return;
    }

    private async syncProfileAndInfra(uid: string) {
        if (!this.db) return;
        if (this.profileUnsub) this.profileUnsub();
        try {
            this.profileUnsub = onSnapshot(doc(this.db, COLLS.USERS, uid), (snap) => {
                if (snap.exists()) {
                    const uData = snap.data() as Omit<User, 'id'>;
                    this.updateLocalCache('users', { id: uid, ...uData });
                    
                    const newOwnerId = uData.ownerId || uid;
                    const newRole = uData.role;
                    
                    if (this.currentOwnerId !== newOwnerId || this.currentRole !== newRole) {
                        this.currentOwnerId = newOwnerId;
                        this.currentRole = newRole;
                        this.setupCloudTunnels(newOwnerId, newRole);
                    }
                }
            }, (err) => { console.warn("Profile Sync Interrupted:", err.message); });
        } catch (e) { console.error("Profile tunnel creation failed."); }
    }

    private async syncMasterCatalog() {
        if (!this.db) return;
        if (this.masterCatalogUnsub) this.masterCatalogUnsub();
        
        const q = query(collection(this.db, COLLS.MASTER_CATALOG), limit(500));
        this.masterCatalogUnsub = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            this.cache.masterCatalog = data;
            this.notify();
        }, (err) => { console.warn("Master Catalog Sync Warning:", err.message); });
    }

    private syncCollection(key: string, q: any) {
        if (!this.db || this.syncStatus[key]) return;
        this.syncStatus[key] = true;
        
        const unsub = onSnapshot(q, (snapshot: any) => {
            let data = snapshot.docs.map((doc: any) => {
                const d = doc.data();
                if (key === 'inventory') {
                    if ('currentStockLevel' in d && !('currentStock' in d)) d.currentStock = d.currentStockLevel;
                    if ('pricePerUnit' in d && !('sellingPrice' in d)) d.sellingPrice = d.pricePerUnit;
                    if ('unitOfMeasure' in d && !('unit' in d)) d.unit = d.unitOfMeasure;
                    if ('minStockLevel' in d && !('minStock' in d)) d.minStock = d.minStockLevel;
                    if ('maxStockLevel' in d && !('maxStock' in d)) d.maxStock = d.maxStockLevel;
                    if ('supplierInfo' in d && !('supplier' in d)) d.supplier = d.supplierInfo;
                    
                    d.currentStock = Number(d.currentStock) || 0;
                    d.sellingPrice = Number(d.sellingPrice) || 0;
                    d.costPrice = Number(d.costPrice) || 0;
                    d.minStock = Number(d.minStock) || 0;
                } else if (key === 'sales') {
                    d.totalAmount = Number(d.totalAmount) || 0;
                    d.amountTendered = Number(d.amountTendered) || d.totalAmount;
                    d.changeGiven = Number(d.changeGiven) || 0;
                    if (d.items) {
                        d.items = d.items.map((item: any) => ({ ...item, quantity: Number(item.quantity) || 0, priceAtSale: Number(item.priceAtSale) || Number(item.price) || 0 }));
                    }
                } else if (key === 'wastageLogs') {
                    d.quantity = Number(d.quantity) || 0;
                    d.costLoss = Number(d.costLoss) || 0;
                }
                return { id: doc.id, ...d };
            });
            
            if (['inventoryLogs', 'sales', 'activity', 'messages', 'wastageLogs'].includes(key)) {
                data.sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
            }
            
            if (key === 'users') {
                if (this.currentUid) {
                    const currentUser = this.cache.users.find((u: any) => u.id === this.currentUid);
                    if (currentUser && !data.find((u: any) => u.id === this.currentUid)) { data.push(currentUser); }
                }
                
                const pendingUsers = this.cache.syncQueue.filter((item: any) => item.type === 'CREATE' && item.coll === COLLS.USERS).map((item: any) => item.data);
                pendingUsers.forEach((pendingUser: any) => {
                    if (!data.find((u: any) => u.id === pendingUser.id)) { data.push(pendingUser); }
                });
            }

            this.cache[key] = data;
            this.isSynced = true;
            this.notify();
        }, (err: any) => { console.warn(`Tunnel Sync Warning [${key}]:`, err.message); });
        this.cloudUnsubscribers.push(unsub);
    }

    private async setupCloudTunnels(ownerId: string, role: string) {
        if (!this.db) return;
        this.clearCloudSync();
        const isDev = role === 'developer';
        const coreConfigs = [
            { coll: COLLS.BUSINESSES, key: 'businesses', q: query(collection(this.db, COLLS.BUSINESSES), where('ownerId', '==', ownerId)) },
            { coll: COLLS.BUTCHERIES, key: 'butcheries', q: query(collection(this.db, COLLS.BUTCHERIES), where('ownerId', '==', ownerId)) },
            { coll: COLLS.INVENTORY, key: 'inventory', q: query(collection(this.db, COLLS.INVENTORY), where('ownerId', '==', ownerId)) },
            { coll: COLLS.CATALOG_ITEMS, key: 'catalog', q: query(collection(this.db, COLLS.CATALOG_ITEMS), where('ownerId', '==', ownerId)) },
        ];

        // Only owners (and the developer) may list other users; for everyone else the rules would refuse the query.
        if (role === 'owner' || isDev) {
            coreConfigs.push({ coll: COLLS.USERS, key: 'users', q: query(collection(this.db, COLLS.USERS), where('ownerId', '==', ownerId)) });
        }

        let messageQuery = isDev ? query(collection(this.db, COLLS.MESSAGES), limit(200)) : query(collection(this.db, COLLS.MESSAGES), or(where('userId', '==', this.currentUid || ownerId), where('recipientGroup', '==', 'all')), limit(50));
        coreConfigs.push({ coll: COLLS.MESSAGES, key: 'messages', q: messageQuery });

        // Log-style collections. Their document IDs are "sortable" (inverse timestamp), so ordering
        // by document ID returns the newest first. Equality filter + orderBy(documentId()) needs no
        // composite index.
        const logConfigs = [
            { coll: COLLS.ACTIVITY, key: 'activity', max: 300 },
            { coll: COLLS.INVENTORY_LOGS, key: 'inventoryLogs', max: 300 },
            { coll: COLLS.WASTAGE_LOGS, key: 'wastageLogs', max: 300 },
        ];
        // Sales: everything from the last 35 days (covers month-to-date and "last 30 days"), not "the latest N".
        // Sale IDs are 9999999999999 - timestamp, so "newer than X" means "ID smaller than X's ID".
        const salesWindowStart = Date.now() - SALES_WINDOW_DAYS * 24 * 60 * 60 * 1000;
        const salesIdBound = `sale-${9999999999999 - salesWindowStart}-~`;
        coreConfigs.push({
            coll: COLLS.SALES, key: 'sales',
            q: query(collection(this.db!, COLLS.SALES), where('ownerId', '==', ownerId), where(documentId(), '<=', salesIdBound), orderBy(documentId()), limit(5000))
        });
        logConfigs.forEach(({ coll, key, max }) => {
            coreConfigs.push({
                coll, key,
                q: query(collection(this.db!, coll), where('ownerId', '==', ownerId), orderBy(documentId()), limit(max))
            });
        });

        coreConfigs.forEach(({ key, q }) => { this.syncCollection(key, q); });
    }

    /** Cache keys that differ from the Firestore collection name. */
    public cacheKeyFor(coll: string): string {
        const map: Record<string, string> = {
            [COLLS.INVENTORY_LOGS]: 'inventoryLogs',
            [COLLS.WASTAGE_LOGS]: 'wastageLogs',
            [COLLS.MASTER_CATALOG]: 'masterCatalog',
            [COLLS.CATALOG_ITEMS]: 'catalog'
        };
        return map[coll] || coll;
    }

    /**
     * Applies several writes as ONE all-or-nothing commit (cloud mode), so a sale and its stock
     * deductions either all happen or none do. Stock changes use relative increments.
     * If the connection is down the commit is kept on the device and syncs later; we stop
     * waiting after a few seconds so the cashier is not left with a frozen screen.
     * A real rejection (e.g. permission denied) is thrown to the caller.
     * In local mode the writes are applied one by one to the local cache.
     */
    public async commitOps(ops: WriteOp[]): Promise<void> {
        await this.ensureReady();
        const clean = (d: any) => JSON.parse(JSON.stringify(d));

        if (this.db && this.isCloudActive) {
            if (ops.length > 490) throw new Error('Too many items in a single transaction.');
            const batch = writeBatch(this.db);
            for (const op of ops) {
                const ref = doc(this.db, op.coll, op.id);
                if (op.kind === 'set') batch.set(ref, { ...clean(op.data), id: op.id });
                else if (op.kind === 'update') {
                    const payload: Record<string, any> = clean(op.data);
                    (op.increments || []).forEach(i => { payload[i.field] = increment(i.by); });
                    batch.update(ref, payload);
                }
                else batch.update(ref, { [op.field]: increment(op.by) });
            }
            const commit = batch.commit();
            commit.catch(e => console.error('Batch commit failed:', e));
            try {
                await Promise.race([commit, new Promise<void>(resolve => setTimeout(resolve, 6000))]);
            } catch (e: any) {
                if (this.isTransient(e)) { console.warn('Batch commit hit a network problem; the device keeps it pending.', e); return; }
                throw new Error(this.friendlyError(e));
            }
            return;
        }

        for (const op of ops) {
            if (op.kind === 'set') await this.write(op.coll, { ...op.data, id: op.id });
            else if (op.kind === 'update') {
                const payload: Record<string, any> = { ...op.data };
                const cur = this.cache[this.cacheKeyFor(op.coll)]?.find((i: any) => i.id === op.id);
                (op.increments || []).forEach(i => { payload[i.field] = round4((Number(cur?.[i.field]) || 0) + i.by); });
                await this.update(op.coll, op.id, payload);
            }
            else {
                const cur = this.cache[this.cacheKeyFor(op.coll)]?.find((i: any) => i.id === op.id);
                if (cur) await this.update(op.coll, op.id, { [op.field]: round4((Number(cur[op.field]) || 0) + op.by) });
            }
        }
    }

    public async delete(coll: string, id: string, cacheKey: string = this.cacheKeyFor(coll)) {
        await this.ensureReady();
        if (this.db && this.isCloudActive) {
            const outcome = await this.cloudWrite(`${coll}/${id}`, () => deleteDoc(doc(this.db!, coll, id)));
            if (outcome === 'retry') this.addToSyncQueue({ type: 'DELETE', coll, docId: id });
        } else {
            this.addToSyncQueue({ type: 'DELETE', coll, docId: id });
        }
        if (Array.isArray(this.cache[cacheKey])) {
            this.cache[cacheKey] = this.cache[cacheKey].filter((i: any) => i.id !== id);
        }
        this.notify();
    }

    public updateLocalCache(key: string, item: any) {
        const idx = this.cache[key].findIndex((u: any) => u.id === item.id);
        if (idx !== -1) this.cache[key][idx] = item;
        else this.cache[key].push(item);
        this.notify();
    }

    /** Firestore error codes that mean "the network is the problem", not "the server said no". */
    private static TRANSIENT_CODES = ['unavailable', 'deadline-exceeded', 'cancelled', 'aborted', 'internal', 'unknown', 'resource-exhausted'];

    private isTransient(e: any): boolean {
        return !e?.code || DatabaseCore.TRANSIENT_CODES.includes(e.code);
    }

    private friendlyError(e: any): string {
        switch (e?.code) {
            case 'permission-denied': return "You don't have permission to do that.";
            case 'unauthenticated': return 'Your session has expired. Please sign in again.';
            case 'invalid-argument': return 'Some of the information is not valid.';
            case 'not-found': return 'That record no longer exists.';
            case 'already-exists': return 'That record already exists.';
            default: return `Could not save (${e?.code || 'unknown error'}).`;
        }
    }

    private async cloudWrite(label: string, op: () => Promise<any>): Promise<'ok' | 'pending' | 'retry'> {
        const write = op();
        write.catch(e => { if (!this.isTransient(e)) console.error(`Cloud write was refused after waiting [${label}]:`, e); });
        try {
            return await Promise.race([
                write.then(() => 'ok' as const),
                new Promise<'pending'>(resolve => setTimeout(() => resolve('pending'), 6000))
            ]);
        } catch (e: any) {
            if (this.isTransient(e)) {
                console.warn(`Cloud write [${label}] hit a network problem, queuing:`, e);
                return 'retry';
            }
            console.error(`Cloud write refused [${label}]:`, e);
            throw new Error(this.friendlyError(e));
        }
    }

    public generateSortableId(prefix: string = 'doc'): string {
        const inverseTimestamp = 9999999999999 - Date.now();
        const random = Math.random().toString(36).substr(2, 9);
        return `${prefix}-${inverseTimestamp}-${random}`;
    }

    public async write(coll: string, data: any) {
        await this.ensureReady();
        const docId = data.id || this.generateSortableId(coll === COLLS.SALES ? 'sale' : 'doc');
        const finalData = { ...data, id: docId };

        if (this.db && this.isCloudActive) {
          const outcome = await this.cloudWrite(`${coll}/${docId}`, () => setDoc(doc(this.db!, coll, docId), finalData));
          if (outcome !== 'retry') return finalData;
          this.addToSyncQueue({ type: 'CREATE', coll, data: finalData, docId });
        } else {
            this.addToSyncQueue({ type: 'CREATE', coll, data: finalData, docId });
        }

        const cacheKey = this.cacheKeyFor(coll);
        if (!this.cache[cacheKey]) this.cache[cacheKey] = [];
        this.cache[cacheKey].push(finalData);
        this.notify();
        return finalData;
    }

    public async update(coll: string, id: string, data: any) {
        await this.ensureReady();
        if (this.db && this.isCloudActive) {
            const outcome = await this.cloudWrite(`${coll}/${id}`, () => updateDoc(doc(this.db!, coll, id), data));
            if (outcome === 'retry') this.addToSyncQueue({ type: 'UPDATE', coll, docId: id, data });
        } else {
            this.addToSyncQueue({ type: 'UPDATE', coll, docId: id, data });
        }

        const cacheKey = this.cacheKeyFor(coll);
        const idx = this.cache[cacheKey]?.findIndex((i:any)=>i.id===id);
        if (idx !== undefined && idx !== -1) {
            this.cache[cacheKey][idx] = { ...this.cache[cacheKey][idx], ...data };
            this.notify();
        }
    }

    private addToSyncQueue(action: { type: 'CREATE' | 'UPDATE' | 'DELETE', coll: string, docId: string, data?: any }) {
        if (!this.cache.syncQueue) this.cache.syncQueue = [];
        this.cache.syncQueue.push({ ...action, timestamp: Date.now() });
        this.saveToStorage();
    }

    public async processSyncQueue() {
        if (!this.db || !this.cache.syncQueue || this.cache.syncQueue.length === 0) return;
        console.log(`[Sync] Processing ${this.cache.syncQueue.length} offline actions...`);
        const queue = [...this.cache.syncQueue];
        const remaining = [];

        for (const item of queue) {
            try {
                if (item.type === 'CREATE') await setDoc(doc(this.db, item.coll, item.docId), item.data);
                else if (item.type === 'UPDATE') await updateDoc(doc(this.db, item.coll, item.docId), item.data);
                else if (item.type === 'DELETE') await deleteDoc(doc(this.db, item.coll, item.docId));
            } catch (e: any) {
                console.error(`[Sync] Failed to process item ${item.coll}/${item.docId}:`, e.message);
                remaining.push(item);
            }
        }

        this.cache.syncQueue = remaining;
        this.saveToStorage();
    }

    public subscribe(l: () => void) { this.listeners.push(l); return () => { this.listeners = this.listeners.filter(i => i !== l); }; }
    public notify() { this.listeners.forEach(l => l()); this.saveToStorage(); }
    
    public saveToStorage() { 
        const payload = {
            version: '2.1.0',
            data: {
                ...this.cache,
                sales: [], activity: [], inventoryLogs: [], wastageLogs: []
            }
        };
        localStorage.setItem('grill_db_v2', JSON.stringify(payload)); 
    }
    
    public loadFromStorage() { 
        const d = localStorage.getItem('grill_db_v2'); 
        if (d) {
            try {
               const parsed = JSON.parse(d);
               if (parsed.version === '2.1.0') {
                   this.cache = parsed.data;
               } else { console.warn("Local storage version mismatch. Starting fresh."); }
            } catch(e) { console.warn("Failed to parse local storage", e); }
        }
        if (!this.cache.syncQueue) this.cache.syncQueue = [];
        if (!this.cache.wastageLogs) this.cache.wastageLogs = [];
        if (!this.cache.masterCatalog) this.cache.masterCatalog = [];
        if (!this.cache.businesses) this.cache.businesses = [];
        if (!this.cache.butcheries) this.cache.butcheries = [];
        if (!this.cache.users) this.cache.users = [];
        if (!this.cache.inventory) this.cache.inventory = [];
        this.isSynced = true;
        this.notify();
    }

    public clearCloudSync() {
        this.cloudUnsubscribers.forEach(u => u());
        this.cloudUnsubscribers = [];
        this.syncStatus = {};
    }

    // Helper fetchers for Core self-reference
    public getCurrentUser(): User | null { return this.cache.users.find((u: any) => u.id === this.currentUid) || null; }
    public getUsers(ownerId?: string): User[] { return (this.cache.users || []).filter((u: any) => !ownerId || u.ownerId === ownerId || u.id === ownerId); }
}
