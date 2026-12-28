/**
 * Period-over-period comparison for Sales History (revenue, profit, margin, average basket).
 * Pure functions, no database. A trend is only shown when the comparison period is fully inside the sales the app
 * has loaded; otherwise no number is shown rather than a made-up one.
 */

export type Period = 'today' | 'week' | 'month';

/** How many days of sales the app loads. Must match the loading window in infra/db/core.ts. */
export const SALES_WINDOW_DAYS = 35;

const DAY = 24 * 60 * 60 * 1000;

/** When a period starts: midnight today, midnight 7 days ago, or midnight one calendar month ago. */
export function periodStart(period: Period, now: Date): Date {
    const start = new Date(now);
    if (period === 'week') start.setDate(now.getDate() - 7);
    else if (period === 'month') start.setMonth(now.getMonth() - 1);
    start.setHours(0, 0, 0, 0);
    return start;
}

export interface ComparisonWindow {
    prevStart: Date;
    prevEnd: Date; // exclusive
    label: string;
}

/**
 * The period to compare against, or null when it is not available.
 *  - Today is compared with the same time yesterday (so a morning is not compared with a whole day).
 *  - Week and month are compared with the period of the same length just before.
 */
export function comparisonWindow(period: Period, now: Date): ComparisonWindow | null {
    const start = periodStart(period, now);
    let win: ComparisonWindow;
    if (period === 'today') {
        win = { prevStart: new Date(start.getTime() - DAY), prevEnd: new Date(now.getTime() - DAY), label: 'vs same time yesterday' };
    } else {
        const length = now.getTime() - start.getTime();
        win = { prevStart: new Date(start.getTime() - length), prevEnd: start, label: 'vs previous period' };
    }
    const earliestLoaded = now.getTime() - SALES_WINDOW_DAYS * DAY;
    return win.prevStart.getTime() >= earliestLoaded ? win : null;
}

export interface PeriodTotals { revenue: number; profit: number; margin: number; salesCount: number; avgBasket: number; }

/** Totals for a set of sales. Voided sales are not revenue. */
export function periodTotals(sales: any[]): PeriodTotals {
    let revenue = 0, profit = 0, salesCount = 0;
    for (const s of sales || []) {
        if (s.status === 'voided') continue;
        salesCount++;
        revenue += Number(s.totalAmount) || 0;
        for (const it of s.items || []) {
            profit += ((Number(it.priceAtSale) || 0) - (Number(it.costPrice) || 0)) * (Number(it.quantity) || 0);
        }
    }
    return { revenue, profit, margin: revenue > 0 ? (profit / revenue) * 100 : 0, salesCount, avgBasket: salesCount > 0 ? revenue / salesCount : 0 };
}

/** Percentage change, or null when there is nothing to compare with (previous was zero). */
export function percentChange(current: number, previous: number): number | null {
    if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
    return ((current - previous) / Math.abs(previous)) * 100;
}

const signed = (n: number, unit: string, digits: number) => {
    const rounded = Number(n.toFixed(digits));
    return `${rounded > 0 ? '+' : ''}${rounded}${unit}`;
};

/** "+12% vs previous period", or undefined when no honest comparison exists. */
export function trendText(pct: number | null, label: string): string | undefined {
    return pct === null ? undefined : `${signed(pct, '%', 0)} ${label}`;
}

/** For margins: the change in percentage points, e.g. "+1.2 pts vs previous period". */
export function pointsText(current: number, previous: number, label: string, hasPrevious: boolean): string | undefined {
    return hasPrevious ? `${signed(current - previous, ' pts', 1)} ${label}` : undefined;
}
