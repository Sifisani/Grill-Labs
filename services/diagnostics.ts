
import { db } from './db';

export interface CatalogLog {
    id: string;
    timestamp: string;
    query: string;
    selectedId: string;
    selectedName: string;
    confidenceScore: number;
    source: 'verified' | 'auto' | 'manual';
    alternatives: Array<{ name: string; score: number }>;
    status: 'high_confidence' | 'ambiguous' | 'low_confidence';
}

// Internal Database of Manually Verified SKU-Image pairs (Layer 1)
const VERIFIED_REGISTRY: Record<string, string> = {
    't-bone steak': 'cat-tbone',
    'ox liver': 'cat-liver',
    'coca cola 2l': 'cat-coke-2l',
    'boerewors': 'cat-wors',
    'pork chops': 'cat-pork',
    'beef ribs': 'cat-ribs'
};

class CatalogDiagnosticService {
    private logs: CatalogLog[] = [];
    private listeners: (() => void)[] = [];

    public logMatch(query: string, selected: any, candidates: any[], score: number, source: 'verified' | 'auto' | 'manual') {
        const log: CatalogLog = {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            query,
            selectedId: selected?.id || 'none',
            selectedName: selected?.name || 'Manual Entry',
            confidenceScore: score,
            source,
            alternatives: candidates.slice(0, 3).map(c => ({ name: c.name, score: c.score })),
            status: score >= 85 ? 'high_confidence' : score >= 40 ? 'ambiguous' : 'low_confidence'
        };

        this.logs.unshift(log);
        if (this.logs.length > 100) this.logs.pop();
        this.notify();
    }

    public getLogs() { return this.logs; }
    
    public subscribe(l: () => void) {
        this.listeners.push(l);
        return () => { this.listeners = this.listeners.filter(i => i !== l); };
    }

    private notify() { this.listeners.forEach(l => l()); }

    /**
     * LAYER 2: Semantic Similarity Checking
     * Weights words based on position and "Meat Significance"
     */
    public calculateScore(query: string, itemName: string, itemType: string, tags: string[] = []): number {
        const q = query.toLowerCase().trim();
        const n = itemName.toLowerCase();
        const t = itemType.toLowerCase();
        
        // Layer 1: Check Exact Verified Match
        if (VERIFIED_REGISTRY[q]) return 100;
        if (q === n) return 98; // Near exact
        
        let score = 0;
        const queryWords = q.split(' ').filter(w => w.length > 2);
        
        if (queryWords.length === 0) return 0;

        queryWords.forEach((word, index) => {
            let wordWeight = 0;
            
            // If word is in name
            if (n.includes(word)) wordWeight += 40;
            
            // If word is in category (Type)
            if (t.includes(word)) wordWeight += 20;
            
            // If word is in metadata tags (Semantic match)
            if (tags.some(tag => tag.toLowerCase().includes(word))) wordWeight += 30;

            // Priority boost for the first word (usually the animal/brand)
            if (index === 0) wordWeight *= 1.2;

            score += wordWeight;
        });

        // Normalize score relative to number of words
        const finalScore = Math.min(Math.round(score / Math.max(1, queryWords.length * 0.8)), 95);
        
        return finalScore;
    }

    public getVerifiedId(query: string): string | null {
        return VERIFIED_REGISTRY[query.toLowerCase().trim()] || null;
    }
}

export const catalogDiagnostics = new CatalogDiagnosticService();
