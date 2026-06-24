
import { db } from '@infra/db';
import { LexiconItem, MasterCatalogItem } from '@core/domain/types';
// Fix: Import catalogDiagnostics to enable search logging
import { catalogDiagnostics } from '@core/shared/diagnostics';

class CatalogService {
    // High-quality Icon Mappings (Layer 5)
    private CATEGORY_ICONS: Record<string, string> = {
        'Beef': 'fa-drumstick-bite',
        'Pork': 'fa-bacon',
        'Chicken': 'fa-egg',
        'Lamb': 'fa-bone',
        'Sausage': 'fa-hotdog',
        'Drinks': 'fa-wine-bottle',
        'Grocery': 'fa-shopping-basket',
        'Other': 'fa-box'
    };

    private CATEGORY_COLORS: Record<string, string> = {
        'Beef': 'text-red-600 bg-red-50',
        'Pork': 'text-pink-600 bg-pink-50',
        'Chicken': 'text-amber-600 bg-amber-50',
        'Lamb': 'text-purple-600 bg-purple-50',
        'Sausage': 'text-orange-600 bg-orange-50',
        'Drinks': 'text-blue-600 bg-blue-50',
        'Grocery': 'text-emerald-600 bg-emerald-50',
        'Other': 'text-slate-600 bg-slate-50'
    };

    // CTO: Static images to reduce DB load
    private MEAT_IMAGE = "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?auto=format&fit=crop&w=800&q=80";
    private GROCERY_IMAGE = "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80";

    public getStaticImage(category: string): string {
        const meatTypes = ['Beef', 'Pork', 'Chicken', 'Lamb', 'Sausage'];
        return meatTypes.includes(category) ? this.MEAT_IMAGE : this.GROCERY_IMAGE;
    }

    public getIcon(category: string): string {
        return this.CATEGORY_ICONS[category] || this.CATEGORY_ICONS['Other'];
    }

    public getColorClasses(category: string): string {
        return this.CATEGORY_COLORS[category] || this.CATEGORY_COLORS['Other'];
    }

    private FALLBACK_LEXICON: any[] = [
        { name: 'Beef Brisket', category: 'Beef', defaultUnit: 'kg', tags: ['brisket', 'roast', 'slow cook'] },
        { name: 'T-Bone Steak', category: 'Beef', defaultUnit: 'kg', tags: ['steak', 'grill', 't-bone'] },
        { name: 'Pork Chops', category: 'Pork', defaultUnit: 'kg', tags: ['chops', 'grill', 'pan fry'] },
        { name: 'Chicken Breast', category: 'Chicken', defaultUnit: 'kg', tags: ['breast', 'lean', 'fillet'] },
        { name: 'Lamb Chops', category: 'Lamb', defaultUnit: 'kg', tags: ['chops', 'grill'] },
        { name: 'Boerewors', category: 'Sausage', defaultUnit: 'kg', tags: ['sausage', 'braai'] },
        { name: 'Coca-Cola 2L', category: 'Drinks', defaultUnit: 'unit', tags: ['coke', 'soda', 'cold drink'] }
    ];

    public suggest(query: string): LexiconItem[] {
        if (!query || query.length < 1) return [];
        const q = query.toLowerCase();
        
        // Use Master Catalog from DB, fallback to hardcoded if empty
        let masterCatalog = db.getMasterCatalog();
        if (!masterCatalog || masterCatalog.length === 0) {
            masterCatalog = this.FALLBACK_LEXICON as any;
        }
        
        const results = masterCatalog.filter(item => {
            const nameMatch = item.name ? item.name.toLowerCase().includes(q) : false;
            const tagMatch = item.tags ? item.tags.some(t => t.toLowerCase().includes(q)) : false;
            const catMatch = item.category ? item.category.toLowerCase().includes(q) : false;
            return nameMatch || tagMatch || catMatch;
        }).map(item => ({
            name: item.name || 'Unknown',
            category: item.category || 'Other',
            unit: item.defaultUnit || 'kg',
            tags: item.tags || []
        })).slice(0, 5);

        // Fix: Add logging for diagnostic visibility
        if (results.length > 0 && results[0].name) {
            catalogDiagnostics.logSearch({
                query,
                status: results[0].name.toLowerCase() === q ? 'high_confidence' : 'ambiguous',
                confidenceScore: results[0].name.toLowerCase() === q ? 100 : 75,
                selectedName: results[0].name,
                alternatives: results.slice(1).map(r => ({ name: r.name, score: 60 }))
            });
        }
        
        return results;
    }

    public getTypes(): string[] {
        return Object.keys(this.CATEGORY_ICONS);
    }
}

export const catalogService = new CatalogService();
