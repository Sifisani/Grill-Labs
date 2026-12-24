/**
 * Pure helpers for the activity audit: what category an event belongs to, how sales and voids appear in the
 * feed, and who counts as "online". No database access here, so it is easy to test.
 */

export type AuditCategory = 'sales' | 'inventory' | 'wastage' | 'team';

export const AUDIT_CATEGORIES: { id: AuditCategory; label: string }[] = [
    { id: 'sales', label: 'Sales & Voids' },
    { id: 'inventory', label: 'Stock & Items' },
    { id: 'wastage', label: 'Wastage' },
    { id: 'team', label: 'Team & Logins' },
];

/** Maps an event type (e.g. INVENTORY_ADD, SALE_VOID, LOGIN) to its category. Unknown types return 'other'. */
export function categoryOf(type?: string): AuditCategory | 'other' {
    const t = (type || '').toUpperCase();
    if (t === 'SALE' || t.startsWith('SALE_')) return 'sales';
    if (t.startsWith('INVENTORY') || t.startsWith('STOCK') || t.startsWith('CATALOG')) return 'inventory';
    if (t.startsWith('WASTAGE')) return 'wastage';
    if (t.startsWith('USER') || t === 'LOGIN' || t === 'ADMIN') return 'team';
    return 'other';
}

export interface AuditEntry {
    id: string;
    butcheryId: string;
    type: string;
    message: string;
    userName?: string;
    userRole?: string;
    timestamp: string;
}

const money = (n: number) => `R${(Number(n) || 0).toFixed(2)}`;

/**
 * The audit feed for one branch: the logged events (stock, wastage, logins, team changes) PLUS every sale and
 * every void, read straight from the sales records so nothing is written twice. Newest first.
 * Events logged for the whole business (butcheryId 'all', e.g. logins and team changes) appear in every branch.
 */
export function buildAuditFeed(activities: any[], sales: any[], butcheryId: string, limit = 100): AuditEntry[] {
    const feed: AuditEntry[] = [];

    for (const a of activities || []) {
        if (a.butcheryId !== butcheryId && a.butcheryId !== 'all') continue;
        feed.push({
            id: a.id, butcheryId: a.butcheryId, type: a.type || 'system', message: a.message || '',
            userName: a.userName, userRole: a.userRole, timestamp: a.timestamp
        });
    }

    for (const s of sales || []) {
        if (s.butcheryId !== butcheryId) continue;
        const count = (s.items || []).length;
        feed.push({
            id: `sale-${s.id}`, butcheryId, type: 'SALE',
            message: `Sale ${money(s.totalAmount)} - ${count} item${count === 1 ? '' : 's'} (${s.paymentMethod || 'cash'})`,
            userName: s.cashierName, userRole: s.cashierRole, timestamp: s.timestamp
        });
        if (s.status === 'voided') {
            const v = s.voidDetails || {};
            feed.push({
                id: `void-${s.id}`, butcheryId, type: 'SALE_VOID',
                message: `Voided sale ${money(s.totalAmount)}${v.reason || s.voidReason ? ` - ${v.reason || s.voidReason}` : ''}`,
                userName: v.voidedByName, timestamp: v.timestamp || s.timestamp
            });
        }
    }

    return feed
        .sort((x, y) => new Date(y.timestamp).getTime() - new Date(x.timestamp).getTime())
        .slice(0, limit);
}

/** A person counts as online if their app checked in within the last 3 minutes (it checks in every minute). */
export function isOnline(lastSeenAt?: string, now: number = Date.now()): boolean {
    if (!lastSeenAt) return false;
    const t = new Date(lastSeenAt).getTime();
    return Number.isFinite(t) && now - t <= 3 * 60 * 1000;
}
