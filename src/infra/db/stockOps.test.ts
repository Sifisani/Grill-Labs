import { describe, it, expect } from 'vitest';
import { buildStockOps, round2, round4 } from './stockOps';

const inventory = [
  { id: 'a', ownerId: 'owner-1' },
  { id: 'b', ownerId: 'owner-1' },
];
let n = 0;
const base = {
  inventory,
  timestamp: '2026-01-01T00:00:00.000Z',
  ownerId: 'owner-1',
  newId: (p: string) => `${p}-${++n}`,
};

describe('round2 / round4', () => {
  it('removes floating point drift', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
    expect(round2(19.999)).toBe(20);
    expect(round4(0.1 + 0.2)).toBe(0.3);
  });
  it('treats bad input as zero', () => {
    expect(round2(NaN)).toBe(0);
    expect(round2(undefined as any)).toBe(0);
  });
});

describe('buildStockOps', () => {
  it('takes stock out for a sale with a relative decrement and a log', () => {
    const ops = buildStockOps({ ...base, direction: -1, reason: 'Sale s1', lines: [{ inventoryItemId: 'a', quantity: 1.5 }] });
    expect(ops).toHaveLength(2);
    expect(ops[0]).toMatchObject({ kind: 'increment', coll: 'inventory', id: 'a', field: 'currentStock', by: -1.5 });
    expect(ops[1]).toMatchObject({ kind: 'set', coll: 'inventory_logs' });
    expect((ops[1] as any).data).toMatchObject({ inventoryItemId: 'a', changeAmount: -1.5, ownerId: 'owner-1', reason: 'Sale s1' });
  });

  it('puts stock back for a void (positive increment)', () => {
    const ops = buildStockOps({ ...base, direction: 1, reason: 'Void', lines: [{ inventoryItemId: 'a', quantity: 2 }] });
    expect(ops[0]).toMatchObject({ kind: 'increment', by: 2 });
    expect((ops[1] as any).data.changeAmount).toBe(2);
  });

  it('combines duplicate lines for the same item', () => {
    const ops = buildStockOps({ ...base, direction: -1, reason: 'x', lines: [
      { inventoryItemId: 'a', quantity: 1 }, { inventoryItemId: 'a', quantity: 2 },
    ] });
    const incs = ops.filter(o => o.kind === 'increment');
    expect(incs).toHaveLength(1);
    expect(incs[0]).toMatchObject({ by: -3 });
  });

  it('skips unknown items, missing ids and zero or negative quantities', () => {
    const ops = buildStockOps({ ...base, direction: -1, reason: 'x', lines: [
      { inventoryItemId: 'zzz', quantity: 1 },
      { quantity: 1 },
      { inventoryItemId: 'a', quantity: 0 },
      { inventoryItemId: 'b', quantity: -4 },
    ] });
    expect(ops).toHaveLength(0);
  });

  it('does not let float drift into the stored change', () => {
    const ops = buildStockOps({ ...base, direction: -1, reason: 'x', lines: [
      { inventoryItemId: 'a', quantity: 0.1 }, { inventoryItemId: 'a', quantity: 0.2 },
    ] });
    expect(ops[0]).toMatchObject({ by: -0.3 });
  });
});
