import { describe, it, expect } from 'vitest';
import { STARTER_ITEMS, STARTER_PACKS, STARTER_CATALOG_VERSION } from './starterCatalog';

const norm = (s: string) => s.toLowerCase();

describe('starter catalog data', () => {
  it('has the six packs from the butchery list, each with items', () => {
    expect(STARTER_PACKS.map(p => p.id)).toEqual(['beef', 'lamb', 'pork', 'chicken', 'sausages', 'grocery']);
    STARTER_PACKS.forEach(p => expect(STARTER_ITEMS.filter(i => i.pack === p.id).length).toBeGreaterThan(10));
    expect(STARTER_CATALOG_VERSION).toBe(1);
  });

  it('every item is complete and valid', () => {
    const categories = ['Beef', 'Lamb', 'Pork', 'Chicken', 'Sausage', 'Grocery', 'Drinks'];
    STARTER_ITEMS.forEach(i => {
      expect(i.key.length).toBeGreaterThan(3);
      expect(i.name.trim().length).toBeGreaterThan(1);
      expect(categories).toContain(i.category);
      expect(i.subcategory.length).toBeGreaterThan(0);
      expect(['kg', 'unit', 'pack']).toContain(i.unit);
      expect(Array.isArray(i.aliases)).toBe(true);
      expect(Array.isArray(i.variants)).toBe(true);
    });
  });

  it('keys are unique (they are the permanent identity of each item)', () => {
    const keys = STARTER_ITEMS.map(i => i.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('has no duplicate names within a category', () => {
    const seen = new Set<string>();
    STARTER_ITEMS.forEach(i => {
      const k = `${i.category}|${norm(i.name)}`;
      expect(seen.has(k)).toBe(false);
      seen.add(k);
    });
  });

  it('keeps the local names and options from the butchery list', () => {
    const find = (name: string) => STARTER_ITEMS.find(i => i.name === name)!;
    expect(find('Cow Heels / Trotters').aliases).toContain('Amanqina');
    expect(find('Sheep Trotters').aliases).toContain('Pootjies');
    expect(find('Sheep Heads / Smileys').unit).toBe('unit');
    expect(find('Chicken Feet').aliases).toContain('Walkie Talkies');
    expect(find('Brisket').variants).toEqual(['On the bone', 'Boneless']);
    expect(find('Charcoal').variants).toEqual(['3 kg', '5 kg', '10 kg']);
    expect(find('Maize Meal').variants).toEqual(['1 kg', '2.5 kg', '5 kg', '10 kg']);
    expect(find('Droëwors').aliases).toContain('Drywors');
  });

  it('puts meat on weight, groceries per unit, packs where the list said so, and drinks in Drinks', () => {
    expect(STARTER_ITEMS.find(i => i.name === 'T-Bone Steak')!.unit).toBe('kg');
    expect(STARTER_ITEMS.find(i => i.name === 'Beef Burger Patties')!.unit).toBe('pack');
    expect(STARTER_ITEMS.find(i => i.name === 'Streaky Bacon')!.unit).toBe('pack');
    expect(STARTER_ITEMS.find(i => i.name === 'Braai Tongs')!.unit).toBe('unit');
    expect(STARTER_ITEMS.find(i => i.name === 'Soft Drinks')!.category).toBe('Drinks');
    expect(STARTER_ITEMS.find(i => i.name === 'Maize Meal')!.category).toBe('Grocery');
  });

  it('marks offal for all red-meat animals so "matumbu" finds it', () => {
    const offal = STARTER_ITEMS.filter(i => i.subcategory === 'Offal');
    expect(offal.length).toBeGreaterThanOrEqual(12);
    offal.forEach(i => expect(i.aliases.some(a => norm(a) === 'matumbu')).toBe(true));
  });
});
