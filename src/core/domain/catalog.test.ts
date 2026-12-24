import { describe, it, expect } from 'vitest';
import { searchCatalog, planStarterInstall, starterPackStatus, starterAsCatalogItems, starterToCatalogDoc } from './catalog';
import { STARTER_ITEMS } from '../shared/starterCatalog';
import { CatalogItem } from './types';

const mk = (over: Partial<CatalogItem>): CatalogItem => ({ id: 'x', ownerId: 'o', name: 'Item', category: 'Beef', defaultUnit: 'kg', isActive: true, ...over });
const starter = starterAsCatalogItems();

describe('searchCatalog', () => {
  it('finds by name, best match first', () => {
    const r = searchCatalog(starter, 'rump');
    expect(r[0].name).toMatch(/Rump Steak/);
    expect(r.map(x => x.name)).toContain('Rump Steak');
  });
  it('finds by another name (alias)', () => {
    expect(searchCatalog(starter, 'tenderloin')[0].name).toBe('Fillet Steak');
    expect(searchCatalog(starter, 'amanqina')[0].name).toBe('Cow Heels / Trotters');
    expect(searchCatalog(starter, 'pootjies')[0].name).toBe('Sheep Trotters');
  });
  it('finds a whole group, e.g. matumbu returns offal', () => {
    const names = searchCatalog(starter, 'matumbu', 20).map(x => x.name);
    expect(names).toContain('Beef Tripe');
    expect(names).toContain('Lamb Liver');
  });
  it('offers variants ready-made under the item, and finds them by variant', () => {
    const names = searchCatalog(starter, 'brisket').map(x => x.name);
    expect(names).toContain('Brisket');
    expect(names).toContain('Brisket (Boneless)');
    expect(searchCatalog(starter, 'sekelbos')[0].name).toBe('Firewood (Sekelbos)');
  });
  it('carries category and unit, and ignores accents and capitals', () => {
    const r = searchCatalog(starter, 'DROEWORS')[0];
    expect(r.name).toBe('Droëwors');
    expect(r.category).toBe('Sausage');
    expect(r.unit).toBe('kg');
  });
  it('skips hidden items, empty searches, and respects the limit', () => {
    expect(searchCatalog([mk({ name: 'Hidden Cut', isActive: false })], 'hidden')).toEqual([]);
    expect(searchCatalog(starter, '')).toEqual([]);
    expect(searchCatalog(starter, 'beef', 3)).toHaveLength(3);
  });
  it('remembers which catalog item a suggestion came from', () => {
    expect(searchCatalog([mk({ id: 'cat-1', name: 'Rump' })], 'rump')[0].catalogItemId).toBe('cat-1');
  });
});

describe('planStarterInstall', () => {
  it('plans every item of the chosen packs for an empty catalog', () => {
    expect(planStarterInstall([], ['beef']).length).toBe(STARTER_ITEMS.filter(i => i.pack === 'beef').length);
    expect(planStarterInstall([], ['beef', 'pork']).length).toBe(STARTER_ITEMS.filter(i => ['beef', 'pork'].includes(i.pack)).length);
  });
  it('never adds an item the business already has (same starter item)', () => {
    const have = [mk({ starterKey: 'beef-t-bone-steak', name: 'My renamed T-Bone' })];
    expect(planStarterInstall(have, ['beef']).some(i => i.key === 'beef-t-bone-steak')).toBe(false);
  });
  it('never adds a duplicate by name, and never brings back a hidden starter item', () => {
    const have = [mk({ name: 'rump steak' }), mk({ starterKey: 'beef-silverside', name: 'Silverside', isActive: false })];
    const plan = planStarterInstall(have, ['beef']).map(i => i.key);
    expect(plan).not.toContain('beef-rump-steak');
    expect(plan).not.toContain('beef-silverside');
  });
  it('plans nothing when everything is already there', () => {
    const all = STARTER_ITEMS.filter(i => i.pack === 'lamb').map(i => mk({ starterKey: i.key, name: i.name, category: i.category }));
    expect(planStarterInstall(all, ['lamb'])).toEqual([]);
  });
});

describe('starterPackStatus', () => {
  it('reports progress per pack', () => {
    const beefTotal = STARTER_ITEMS.filter(i => i.pack === 'beef').length;
    const have = [mk({ starterKey: 'beef-t-bone-steak' }), mk({ starterKey: 'beef-silverside' })];
    const beef = starterPackStatus(have).find(p => p.id === 'beef')!;
    expect(beef.total).toBe(beefTotal);
    expect(beef.added).toBe(2);
    expect(beef.missing).toBe(beefTotal - 2);
    expect(starterPackStatus([]).every(p => p.added === 0 && p.missing === p.total)).toBe(true);
  });
});

describe('starterToCatalogDoc', () => {
  it('copies an item into a business with a stable id and no prices', () => {
    const doc = starterToCatalogDoc(STARTER_ITEMS[0], 'owner-9', '2026-12-24T00:00:00.000Z');
    expect(doc.id).toBe('starter-owner-9-beef-t-bone-steak');
    expect(doc.ownerId).toBe('owner-9');
    expect(doc.isActive).toBe(true);
    expect(doc.starterKey).toBe('beef-t-bone-steak');
    expect(Object.keys(doc)).not.toContain('sellingPrice');
  });
});
