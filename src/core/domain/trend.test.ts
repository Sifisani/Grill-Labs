import { describe, it, expect } from 'vitest';
import { periodStart, comparisonWindow, periodTotals, percentChange, trendText, pointsText } from './trend';

const now = new Date(2026, 11, 24, 15, 30, 0); // 24 Dec 2026, 15:30 local

describe('periodStart', () => {
  it('is midnight today / 7 days ago / one month ago', () => {
    expect(periodStart('today', now).getTime()).toBe(new Date(2026, 11, 24).getTime());
    expect(periodStart('week', now).getTime()).toBe(new Date(2026, 11, 17).getTime());
    expect(periodStart('month', now).getTime()).toBe(new Date(2026, 10, 24).getTime());
  });
});

describe('comparisonWindow', () => {
  it('compares today with the same time yesterday, not the whole of yesterday', () => {
    const w = comparisonWindow('today', now)!;
    expect(w.prevStart.getTime()).toBe(new Date(2026, 11, 23).getTime());
    expect(w.prevEnd.getTime()).toBe(new Date(2026, 11, 23, 15, 30).getTime());
    expect(w.label).toBe('vs same time yesterday');
  });
  it('compares the week with the period of equal length just before it', () => {
    const w = comparisonWindow('week', now)!;
    expect(w.prevEnd.getTime()).toBe(new Date(2026, 11, 17).getTime());
    const length = now.getTime() - new Date(2026, 11, 17).getTime();
    expect(w.prevStart.getTime()).toBe(new Date(2026, 11, 17).getTime() - length);
  });
  it('gives no comparison when it would reach back beyond the sales the app has loaded', () => {
    expect(comparisonWindow('month', now)).toBeNull();
  });
});

const sale = (total: number, qty: number, price: number, cost: number, status = 'completed') =>
  ({ status, totalAmount: total, items: [{ quantity: qty, priceAtSale: price, costPrice: cost }] });

describe('periodTotals', () => {
  it('adds up revenue, profit, margin, count and average basket', () => {
    const t = periodTotals([sale(200, 2, 100, 60), sale(100, 1, 100, 70)]);
    expect(t.revenue).toBe(300);
    expect(t.profit).toBe(80 + 30);
    expect(t.salesCount).toBe(2);
    expect(t.avgBasket).toBe(150);
    expect(t.margin).toBeCloseTo((110 / 300) * 100, 5);
  });
  it('leaves out voided sales everywhere, including the average basket count', () => {
    const t = periodTotals([sale(200, 2, 100, 60), sale(999, 9, 111, 1, 'voided')]);
    expect(t.revenue).toBe(200);
    expect(t.salesCount).toBe(1);
    expect(t.avgBasket).toBe(200);
  });
  it('copes with nothing', () => {
    expect(periodTotals([])).toEqual({ revenue: 0, profit: 0, margin: 0, salesCount: 0, avgBasket: 0 });
    expect(periodTotals(undefined as any).revenue).toBe(0);
  });
});

describe('trend text', () => {
  it('calculates change, and says nothing when the previous period was zero', () => {
    expect(percentChange(112, 100)).toBeCloseTo(12);
    expect(percentChange(90, 100)).toBeCloseTo(-10);
    expect(percentChange(50, 0)).toBeNull();
    expect(percentChange(NaN, 10)).toBeNull();
  });
  it('writes it plainly', () => {
    expect(trendText(12.4, 'vs previous period')).toBe('+12% vs previous period');
    expect(trendText(-3.2, 'vs previous period')).toBe('-3% vs previous period');
    expect(trendText(0, 'vs previous period')).toBe('0% vs previous period');
    expect(trendText(null, 'vs previous period')).toBeUndefined();
  });
  it('writes margin changes in percentage points', () => {
    expect(pointsText(31.5, 30.3, 'vs previous period', true)).toBe('+1.2 pts vs previous period');
    expect(pointsText(28, 30, 'vs previous period', true)).toBe('-2 pts vs previous period');
    expect(pointsText(30, 0, 'vs previous period', false)).toBeUndefined();
  });
});
