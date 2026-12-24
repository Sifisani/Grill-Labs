import { describe, it, expect, vi, beforeEach } from 'vitest';

let businessCatalog: any[] = [];
vi.mock('@infra/db', () => ({ db: { getCatalog: vi.fn(() => businessCatalog), getMasterCatalog: vi.fn(() => []) } }));

import { catalogService } from './catalogService';

describe('item-name suggestions in the Inventory form', () => {
  beforeEach(() => { businessCatalog = []; });

  it('use the built-in starter list before any packs have been added', () => {
    const r = catalogService.suggest('tbone'.replace('tbone', 't-bone'));
    expect(r[0].name).toBe('T-Bone Steak');
    expect(r[0].category).toBe('Beef');
    expect(r[0].unit).toBe('kg');
  });

  it("use the business's OWN catalog once it has items - including renamed ones", () => {
    businessCatalog = [{ id: 'c1', ownerId: 'o', name: 'House Rump', category: 'Beef', defaultUnit: 'kg', isActive: true }];
    const r = catalogService.suggest('rump');
    expect(r.map(x => x.name)).toEqual(['House Rump']);
    expect(r[0].catalogItemId).toBe('c1');
  });

  it('offer groceries sold per unit, and variants as ready-made names', () => {
    const grocery = catalogService.suggest('charcoal');
    expect(grocery[0].unit).toBe('unit');
    expect(grocery[0].category).toBe('Grocery');
    expect(catalogService.suggest('charcoal').map(x => x.name)).toContain('Charcoal (5 kg)');
  });

  it('find things by the local name', () => {
    expect(catalogService.suggest('amanqina')[0].name).toBe('Cow Heels / Trotters');
  });
});
