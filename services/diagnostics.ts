
/**
 * Diagnostic service for internal tracing.
 * Currently simplified for local lexicon matching.
 */

// Fix: Added CatalogLog interface and logging infrastructure for Messages page
export interface CatalogLog {
    id: string;
    query: string;
    status: 'high_confidence' | 'ambiguous' | 'low_confidence';
    confidenceScore: number;
    selectedName: string;
    alternatives: { name: string, score: number }[];
}

class CatalogDiagnosticService {
    private logs: CatalogLog[] = [];
    private listeners: (() => void)[] = [];

    // Fix: Added getLogs method
    public getLogs() { return this.logs; }

    // Fix: Added subscription mechanism
    public subscribe(l: () => void) {
        this.listeners.push(l);
        return () => { this.listeners = this.listeners.filter(i => i !== l); };
    }

    private notify() {
        this.listeners.forEach(l => l());
    }

    // Fix: Added logSearch method to capture diagnostic events
    public logSearch(log: Omit<CatalogLog, 'id'>) {
        this.logs.unshift({ id: Date.now().toString(), ...log });
        if (this.logs.length > 50) this.logs.pop();
        this.notify();
    }

    public calculateScore(query: string, itemName: string, itemType: string, tags: string[] = []): number {
        const q = query.toLowerCase().trim();
        const n = itemName.toLowerCase();
        
        if (q === n) return 100;
        
        let score = 0;
        const queryWords = q.split(' ').filter(w => w.length > 2);
        if (queryWords.length === 0) return 0;

        queryWords.forEach((word) => {
            if (n.includes(word)) score += 50;
            if (itemType.toLowerCase().includes(word)) score += 20;
            if (tags.some(tag => tag.toLowerCase().includes(word))) score += 30;
        });

        return Math.min(Math.round(score / Math.max(1, queryWords.length)), 95);
    }
}

export const catalogDiagnostics = new CatalogDiagnosticService();
