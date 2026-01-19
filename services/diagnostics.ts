
import { db } from './db';

export interface CatalogLog {
    id: string;
    timestamp: string;
    query: string;
    selectedId: string;
    selectedName: string;
    confidenceScore: number;
    source: 'preset' | 'custom';
    alternatives: Array<{ name: string; score: number }>;
    status: 'high_confidence' | 'ambiguous' | 'low_confidence';
}

class CatalogDiagnosticService {
    private logs: CatalogLog[] = [];
    private listeners: (() => void)[] = [];

    public logMatch(query: string, selected: any, candidates: any[], score: number) {
        const log: CatalogLog = {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            query,
            selectedId: selected?.id || 'none',
            selectedName: selected?.name || 'Manual Entry',
            confidenceScore: score,
            source: selected ? 'preset' : 'custom',
            alternatives: candidates.slice(0, 3).map(c => ({ name: c.name, score: c.score })),
            status: score > 80 ? 'high_confidence' : score > 40 ? 'ambiguous' : 'low_confidence'
        };

        this.logs.unshift(log);
        if (this.logs.length > 100) this.logs.pop();
        
        // Also write to System Activity for persistence if it's a low confidence match
        if (score < 50 && score > 0) {
            console.warn(`[CTO Diagnostic] Ambiguous Catalog Match: "${query}" scored ${score}%`);
        }
        
        this.notify();
    }

    public getLogs() { return this.logs; }
    
    public subscribe(l: () => void) {
        this.listeners.push(l);
        return () => { this.listeners = this.listeners.filter(i => i !== l); };
    }

    private notify() { this.listeners.forEach(l => l()); }

    // Logic to calculate confidence
    public calculateScore(query: string, itemName: string, itemType: string): number {
        const q = query.toLowerCase().trim();
        const n = itemName.toLowerCase();
        const t = itemType.toLowerCase();
        
        if (q === n) return 100; // Exact match
        
        let score = 0;
        const words = q.split(' ').filter(w => w.length > 2); // Ignore "kg", "the", etc.
        
        words.forEach(word => {
            if (n.includes(word)) score += 40;
            if (t.includes(word)) score += 20;
        });

        return Math.min(score, 95); // Capped unless exact
    }
}

export const catalogDiagnostics = new CatalogDiagnosticService();
