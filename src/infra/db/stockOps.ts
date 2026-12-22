import { COLLS } from './config';

/** Round a money amount to cents (avoids 0.1 + 0.2 = 0.30000000000000004 style drift). */
export const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

/** Round a stock quantity (kg etc.) to 4 decimals. */
export const round4 = (n: number): number => Math.round((Number(n) || 0) * 10000) / 10000;

/** One write inside an all-or-nothing commit. */
export type WriteOp =
    | { kind: 'set'; coll: string; id: string; data: Record<string, any> }
    | { kind: 'update'; coll: string; id: string; data: Record<string, any>; increments?: { field: string; by: number }[] }
    | { kind: 'increment'; coll: string; id: string; field: string; by: number };

export interface StockLine {
    inventoryItemId?: string;
    quantity: number | string;
}

interface BuildStockOpsParams {
    lines: StockLine[];
    inventory: { id: string; ownerId?: string }[];
    /** -1 = take stock out (sale, wastage). +1 = put stock back (void). */
    direction: 1 | -1;
    reason: string;
    timestamp: string;
    ownerId?: string;
    newId: (prefix: string) => string;
}

/**
 * Builds the stock-change writes for a set of sold/returned/wasted lines:
 * one relative increment per inventory item (so two cashiers selling at the same time
 * cannot overwrite each other) plus one inventory_logs entry per item.
 * Lines for the same item are combined. Unknown items and zero quantities are skipped.
 */
export function buildStockOps(p: BuildStockOpsParams): WriteOp[] {
    const totals = new Map<string, number>();
    for (const line of p.lines || []) {
        const id = line.inventoryItemId;
        const qty = Number(line.quantity) || 0;
        if (!id || qty <= 0) continue;
        totals.set(id, (totals.get(id) || 0) + qty);
    }

    const ops: WriteOp[] = [];
    totals.forEach((rawQty, itemId) => {
        const invItem = p.inventory.find(i => i.id === itemId);
        if (!invItem) return;
        const qty = round4(rawQty);
        const change = round4(p.direction * qty);
        ops.push({ kind: 'increment', coll: COLLS.INVENTORY, id: itemId, field: 'currentStock', by: change });

        const logId = p.newId('doc');
        ops.push({
            kind: 'set',
            coll: COLLS.INVENTORY_LOGS,
            id: logId,
            data: {
                id: logId,
                inventoryItemId: itemId,
                changeAmount: change,
                reason: p.reason,
                timestamp: p.timestamp,
                ownerId: p.ownerId || invItem.ownerId
            }
        });
    });
    return ops;
}
