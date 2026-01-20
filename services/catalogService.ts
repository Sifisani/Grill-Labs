
import { db } from './db';
import { MasterCatalogItem } from '../types';
import { catalogDiagnostics } from './diagnostics';

// High-quality Generic Fallbacks (Layer 5)
const PLACEHOLDERS: Record<string, string> = {
    'Beef': 'https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&q=80&w=400',
    'Pork': 'https://images.unsplash.com/photo-1602491950780-1c50110fed71?auto=format&fit=crop&q=80&w=400',
    'Chicken': 'https://images.unsplash.com/photo-1606728035253-49e8a23146de?auto=format&fit=crop&q=80&w=400',
    'Mutton': 'https://images.unsplash.com/photo-1602491673980-73aa38de027a?auto=format&fit=crop&q=80&w=400',
    'Sausages': 'https://images.unsplash.com/photo-1614708709506-6502264e1011?auto=format&fit=crop&q=80&w=400',
    'Drinks': 'https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&fit=crop&q=80&w=400',
    'Other': 'https://images.unsplash.com/photo-1603048588665-791ca8aea617?auto=format&fit=crop&q=80&w=400'
};

class MasterCatalogService {
    
    public getPlaceholder(type: string): string {
        return PLACEHOLDERS[type] || PLACEHOLDERS['Other'];
    }

    public searchCurated(query: string): { 
        topMatch: MasterCatalogItem | null, 
        candidates: MasterCatalogItem[],
        confidence: number 
    } {
        const curatedList = db.getMasterCatalog();
        const results = curatedList.map(item => {
            const score = catalogDiagnostics.calculateScore(query, item.name, item.type, item.tags);
            return { ...item, score };
        })
        .filter(i => i.score >= 40)
        .sort((a, b) => b.score - a.score);

        const top = results[0] || null;
        
        return {
            topMatch: top && top.score >= 85 ? top : null,
            candidates: results.slice(0, 3),
            confidence: top ? top.score : 0
        };
    }

    public getTypes(): string[] {
        return Object.keys(PLACEHOLDERS);
    }
}

export const catalogService = new MasterCatalogService();
