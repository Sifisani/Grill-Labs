/**
 * Pure catalog logic (no database): searching, planning which starter items to add, and pack progress.
 * Kept separate so it is easy to test.
 */
import { CatalogItem, LexiconItem } from './types';
import { STARTER_ITEMS, STARTER_PACKS, STARTER_CATALOG_VERSION, StarterItem, StarterPackId } from '../shared/starterCatalog';

const norm = (s: string) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

/** The starter list in the same shape as a business catalog (used for suggestions before packs are added). */
export function starterAsCatalogItems(): CatalogItem[] {
    return STARTER_ITEMS.map(i => ({
        id: `starter:${i.key}`, ownerId: '', name: i.name, category: i.category, subcategory: i.subcategory,
        defaultUnit: i.unit, aliases: i.aliases, variants: i.variants, starterKey: i.key, isActive: true
    }));
}

interface Scored { score: number; suggestion: LexiconItem; }

/**
 * Finds catalog items for what someone is typing. Matches the name, other names (aliases), variants and the
 * category, accent-insensitive, best matches first. A match on a variant (e.g. "boneless") offers that variant
 * ready-made as "Brisket (Boneless)".
 */
export function searchCatalog(items: CatalogItem[], query: string, limit = 8): LexiconItem[] {
    const q = norm(query);
    if (!q) return [];
    const scored: Scored[] = [];

    for (const item of items) {
        if (item.isActive === false) continue;
        const name = norm(item.name);
        const aliases = (item.aliases || []).map(norm);
        const variants = (item.variants || []);
        let score = 0;
        if (name === q) score = 100;
        else if (name.startsWith(q)) score = 90;
        else if (name.split(/[\s/&-]+/).some(w => w.startsWith(q))) score = 75;
        else if (name.includes(q)) score = 60;
        else if (aliases.some(a => a === q || a.startsWith(q))) score = 55;
        else if (aliases.some(a => a.includes(q))) score = 45;
        else if (norm(item.category).includes(q) || norm(item.subcategory || '').includes(q)) score = 20;

        const base: LexiconItem = {
            name: item.name, category: item.category, unit: item.defaultUnit,
            tags: [...(item.aliases || []), ...(item.subcategory ? [item.subcategory] : [])], catalogItemId: item.id
        };

        const matchedVariants = variants.filter(v => norm(v).includes(q));
        if (score > 0) {
            scored.push({ score, suggestion: base });
            // the item itself matched: also offer each variant right under it
            variants.forEach(v => scored.push({ score: score - 1, suggestion: { ...base, name: `${item.name} (${v})` } }));
        } else if (matchedVariants.length > 0) {
            matchedVariants.forEach(v => scored.push({ score: 30, suggestion: { ...base, name: `${item.name} (${v})` } }));
        }
    }

    const seen = new Set<string>();
    return scored
        .sort((a, b) => b.score - a.score || a.suggestion.name.localeCompare(b.suggestion.name))
        .map(s => s.suggestion)
        .filter(s => { const k = norm(s.name); if (seen.has(k)) return false; seen.add(k); return true; })
        .slice(0, limit);
}

/**
 * Which starter items would "add these packs" create? Skips anything the business already has: the same starter
 * item (even if the owner hid it), or an item with the same name (so nothing is duplicated).
 */
export function planStarterInstall(existing: CatalogItem[], packIds: StarterPackId[]): StarterItem[] {
    const haveKeys = new Set(existing.map(e => e.starterKey).filter(Boolean) as string[]);
    const haveNames = new Set(existing.map(e => `${norm(e.category)}|${norm(e.name)}`));
    return STARTER_ITEMS.filter(i =>
        packIds.includes(i.pack) &&
        !haveKeys.has(i.key) &&
        !haveNames.has(`${norm(i.category)}|${norm(i.name)}`)
    );
}

export interface PackStatus { id: StarterPackId; label: string; description: string; total: number; added: number; missing: number; }

/** For each starter pack: how many of its items the business already has. */
export function starterPackStatus(existing: CatalogItem[]): PackStatus[] {
    return STARTER_PACKS.map(p => {
        const total = STARTER_ITEMS.filter(i => i.pack === p.id).length;
        const missing = planStarterInstall(existing, [p.id]).length;
        return { id: p.id, label: p.label, description: p.description, total, added: total - missing, missing };
    });
}

/** The document saved for a starter item in a business catalog. */
export function starterToCatalogDoc(item: StarterItem, ownerId: string, now: string): CatalogItem {
    return {
        id: `starter-${ownerId}-${item.key}`, ownerId, name: item.name, category: item.category,
        subcategory: item.subcategory, defaultUnit: item.unit, aliases: item.aliases, variants: item.variants,
        starterKey: item.key, starterVersion: STARTER_CATALOG_VERSION, isActive: true, createdAt: now
    };
}
