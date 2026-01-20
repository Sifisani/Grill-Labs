
import React, { useState, useEffect, useContext, useMemo, useRef } from 'react';
import { db } from '../services/db';
import { InventoryItem, InventoryLog, Butchery, Business, InventoryBatch } from '../types';
import { Toast } from '../components/Toast';
import { AuthContext } from '../services/AuthContext';
import { catalogDiagnostics } from '../services/diagnostics';

// Enhanced Master Product Catalog with Semantic Tags
const PRODUCT_CATALOG = [
  { id: 'cat-beef', name: 'Beef (General)', type: 'Beef', uom: 'kg', tags: ['red meat', 'carcass', 'steak'], img: 'https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-pork', name: 'Pork (General)', type: 'Pork', uom: 'kg', tags: ['white meat', 'pig', 'chops'], img: 'https://images.unsplash.com/photo-1602491950780-1c50110fed71?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-mutton', name: 'Mutton (General)', type: 'Mutton', uom: 'kg', tags: ['lamb', 'sheep', 'stew'], img: 'https://images.unsplash.com/photo-1602491673980-73aa38de027a?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-chicken', name: 'Chicken (General)', type: 'Chicken', uom: 'kg', tags: ['poultry', 'wings', 'thighs'], img: 'https://images.unsplash.com/photo-1606728035253-49e8a23146de?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-wors', name: 'Boerewors', type: 'Sausages', uom: 'kg', tags: ['braai', 'sausage', 'traditional'], img: 'https://images.unsplash.com/photo-1614708709506-6502264e1011?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-tbone', name: 'T-Bone Steak', type: 'Beef', uom: 'kg', tags: ['premium', 'steak', 'sirloin', 'fillet'], img: 'https://images.unsplash.com/photo-1603048588665-791ca8aea617?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-ribs', name: 'Beef Ribs', type: 'Beef', uom: 'kg', tags: ['bone-in', 'short ribs'], img: 'https://images.unsplash.com/photo-1544077960-604201fe74bc?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-oxtail', name: 'Oxtail', type: 'Offal', uom: 'kg', tags: ['stew', 'beef tail'], img: 'https://images.unsplash.com/photo-1516467508483-a7212febe31a?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-liver', name: 'Ox Liver', type: 'Offal', uom: 'kg', tags: ['beef liver', 'organ meat'], img: 'https://images.unsplash.com/photo-1628268909376-e8c44bb3153f?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-coke-2l', name: 'Coca Cola 2L', type: 'Drinks', uom: 'unit', tags: ['soda', 'beverage', 'soft drink'], img: 'https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-coke-330', name: 'Coca Cola 330ml', type: 'Drinks', uom: 'unit', tags: ['can', 'beverage'], img: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-charcoal', name: 'Hardwood Charcoal 5kg', type: 'Charcoal', uom: 'unit', tags: ['braai', 'briquettes', 'fuel'], img: 'https://images.unsplash.com/photo-1599666505327-7758b44a9985?auto=format&fit=crop&q=80&w=400' }
];

// High-quality placeholders for when no match is found (Layer 5)
const PLACEHOLDERS: Record<string, string> = {
    'Beef': 'https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&q=80&w=400',
    'Pork': 'https://images.unsplash.com/photo-1602491950780-1c50110fed71?auto=format&fit=crop&q=80&w=400',
    'Chicken': 'https://images.unsplash.com/photo-1606728035253-49e8a23146de?auto=format&fit=crop&q=80&w=400',
    'Mutton': 'https://images.unsplash.com/photo-1602491673980-73aa38de027a?auto=format&fit=crop&q=80&w=400',
    'Sausages': 'https://images.unsplash.com/photo-1614708709506-6502264e1011?auto=format&fit=crop&q=80&w=400',
    'Drinks': 'https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&fit=crop&q=80&w=400',
    'Other': 'https://images.unsplash.com/photo-1603048588665-791ca8aea617?auto=format&fit=crop&q=80&w=400'
};

interface InventoryProps {
  selectedButcheryId: string;
  initialFilters?: { lowStockOnly?: boolean };
  onFiltersClear?: () => void;
}

export const Inventory: React.FC<InventoryProps> = ({ selectedButcheryId, initialFilters, onFiltersClear }) => {
  const { user } = useContext(AuthContext);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReceiveStockOpen, setIsReceiveStockOpen] = useState(false);
  const [toast, setToast] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'meat' | 'grocery' | 'history'>('meat');
  const [searchQuery, setSearchQuery] = useState('');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [addItemCategory, setAddItemCategory] = useState<'meat' | 'grocery'>('meat');
  
  // Advanced Catalog Matching States
  const [skuSearch, setSkuSearch] = useState('');
  const [selectedCatalogItem, setSelectedCatalogItem] = useState<any>(null);
  const [showAmbiguityPicker, setShowAmbiguityPicker] = useState(false);
  const [topCandidates, setTopCandidates] = useState<any[]>([]);

  useEffect(() => {
    const load = () => {
      setItems(db.getInventory(selectedButcheryId));
      if (activeTab === 'history') setLogs(db.getInventoryLogs(selectedButcheryId));
    };
    load();
    return db.subscribe(load);
  }, [selectedButcheryId, activeTab]);

  const totalStockValue = items.reduce((sum, item) => sum + (item.currentStockLevel * item.costPrice), 0);

  /**
   * LAYER 3 & 4: Ambiguity Resolution
   */
  const handleSkuBlur = () => {
      if (!skuSearch.trim()) return;

      const candidates = PRODUCT_CATALOG.map(item => ({
          ...item,
          score: catalogDiagnostics.calculateScore(skuSearch, item.name, item.type, item.tags)
      }))
      .filter(c => c.score >= 40)
      .sort((a, b) => b.score - a.score);

      const topMatch = candidates[0];

      if (topMatch && topMatch.score >= 85) {
          // Layer 3: High Confidence Auto-match
          setSelectedCatalogItem(topMatch);
          setShowAmbiguityPicker(false);
          catalogDiagnostics.logMatch(skuSearch, topMatch, candidates, topMatch.score, 'auto');
      } else if (candidates.length > 0) {
          // Layer 4: Ambiguous Match (40% - 84%)
          setTopCandidates(candidates.slice(0, 3));
          setShowAmbiguityPicker(true);
      } else {
          // Layer 5: Fallback to manual
          setSelectedCatalogItem(null);
          setShowAmbiguityPicker(false);
      }
  };

  const handleAddItem = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user || !selectedButcheryId || !skuSearch.trim()) return;

    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    const type = (formData.get('type') as string) || selectedCatalogItem?.type || 'Other';
    
    // Final Image Logic: Choice > Auto-match > Category Placeholder
    const finalImageUrl = selectedCatalogItem?.img || PLACEHOLDERS[type] || PLACEHOLDERS['Other'];

    try {
        const newItemData = {
            butcheryId: selectedButcheryId,
            name: skuSearch,
            type,
            currentStockLevel: Number(formData.get('stock')),
            pricePerUnit: Number(formData.get('price')),
            costPrice: Number(formData.get('cost')),
            minStockLevel: Number(formData.get('min')),
            unitOfMeasure: selectedCatalogItem ? selectedCatalogItem.uom : (addItemCategory === 'meat' ? 'kg' : 'unit'),
            imageUrl: finalImageUrl
        };

        await db.addInventoryItem(newItemData, user);
        
        // Log manual entry if no selection was made
        if (!selectedCatalogItem) {
            catalogDiagnostics.logMatch(skuSearch, null, [], 0, 'manual');
        }

        setIsModalOpen(false);
        setSkuSearch('');
        setSelectedCatalogItem(null);
        setToast({ msg: 'Item added successfully', type: 'success' });
    } catch (err: any) { setToast({ msg: 'System Error', type: 'error' }); } finally { setIsSubmitting(false); }
  };

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const isGrocery = item.unitOfMeasure === 'unit';
      const matchesTab = activeTab === 'meat' ? !isGrocery : isGrocery;
      const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesTab && matchesSearch;
    });
  }, [items, activeTab, searchQuery]);

  return (
    <div className="space-y-8 pb-10">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className="flex justify-between items-end gap-4 animate-slide-up">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Inventory Engine</h2>
          <p className="text-slate-500 font-medium">Real-time stock valuation & asset management</p>
        </div>
        <button onClick={() => { setIsModalOpen(true); setAddItemCategory(activeTab === 'history' ? 'meat' : activeTab); }} className="bg-primary-600 text-white px-6 py-2.5 rounded-xl font-black text-xs shadow-premium hover:bg-primary-700 transition-all flex items-center gap-2">
            <i className="fas fa-plus"></i> ADD NEW ENTRY
        </button>
      </div>

      <div className="bg-white p-4 rounded-[2rem] shadow-premium border border-slate-100 flex flex-col md:flex-row justify-between items-center gap-4">
         <div className="flex bg-slate-100 p-1.5 rounded-2xl w-full md:w-auto">
            <button onClick={() => setActiveTab('meat')} className={`flex-1 md:flex-none px-8 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'meat' ? 'bg-white text-primary-600 shadow-sm' : 'text-slate-500'}`}>Meat Cuts</button>
            <button onClick={() => setActiveTab('grocery')} className={`flex-1 md:flex-none px-8 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'grocery' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}>Groceries</button>
         </div>
         <div className="relative flex-1 md:w-72">
            <input type="text" placeholder="Search inventory..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-12 pr-6 py-3 bg-slate-50 border-none rounded-[1.25rem] focus:ring-2 focus:ring-primary-500 outline-none text-sm font-bold text-slate-800" />
            <i className="fas fa-search text-slate-300 absolute left-5 top-1/2 -translate-y-1/2"></i>
         </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredItems.map((item) => (
            <div key={item.id} className="bg-white rounded-[2.5rem] shadow-premium border border-slate-100 p-6 flex flex-col sm:flex-row gap-6 animate-slide-up">
                <div className="w-full sm:w-24 h-24 rounded-3xl bg-slate-50 overflow-hidden shrink-0 border border-slate-100">
                    <img src={item.imageUrl} className="w-full h-full object-cover" alt="" />
                </div>
                <div className="flex-1">
                    <p className="text-[9px] font-black text-primary-600 uppercase mb-1">{item.type}</p>
                    <h3 className="text-lg font-black text-slate-900 truncate">{item.name}</h3>
                    <div className="mt-3 flex justify-between items-end">
                        <div>
                            <p className="text-[8px] font-black text-slate-400 uppercase">Current Stock</p>
                            <p className="text-sm font-black text-slate-700">{item.currentStockLevel.toFixed(2)} {item.unitOfMeasure === 'unit' ? 'ea' : 'kg'}</p>
                        </div>
                        <div className="text-right">
                            <p className="text-[8px] font-black text-slate-400 uppercase">Asset Value</p>
                            <p className="text-sm font-black text-primary-600">R{(item.currentStockLevel * item.costPrice).toFixed(2)}</p>
                        </div>
                    </div>
                </div>
                <div className="flex flex-col gap-2 justify-center sm:w-28">
                    <button className="w-full bg-slate-900 text-white py-2.5 rounded-xl text-[10px] font-black uppercase">RESTOCK</button>
                    <button className="w-full border border-slate-200 text-slate-400 py-2.5 rounded-xl text-[10px] font-black uppercase">DETAILS</button>
                </div>
            </div>
        ))}
      </div>

      {/* Oracle Multi-Layer Validation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-6 animate-[fadeIn_0.2s]">
          <div className="bg-white rounded-[3rem] p-10 max-w-2xl w-full shadow-2xl animate-pop max-h-[90vh] flex flex-col relative overflow-visible">
            <div className="flex justify-between items-center mb-8">
              <h3 className="text-2xl font-black text-slate-900 flex items-center gap-3">
                  New Inventory Entry <i className="fas fa-microchip text-primary-500 text-sm"></i>
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-900 transition-colors"><i className="fas fa-times text-xl"></i></button>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-2 overflow-visible">
                <form onSubmit={handleAddItem} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 overflow-visible">
                      <div className="md:col-span-2 relative">
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">SKU Identification</label>
                          <div className="relative">
                            <input 
                                required 
                                onBlur={handleSkuBlur}
                                className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-black text-lg text-slate-800" 
                                placeholder="e.g. Wagyu T-Bone, 2L Coke..." 
                                value={skuSearch}
                                onChange={e => { setSkuSearch(e.target.value); setSelectedCatalogItem(null); setShowAmbiguityPicker(false); }}
                            />
                            {selectedCatalogItem && (
                                <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2 bg-green-100 text-green-700 px-3 py-1.5 rounded-full animate-pop">
                                    <i className="fas fa-check-circle text-xs"></i>
                                    <span className="text-[10px] font-black uppercase">Verified</span>
                                </div>
                            )}
                          </div>

                          {/* Layer 4: Disambiguation Prompt */}
                          {showAmbiguityPicker && (
                              <div className="absolute z-[110] left-0 right-0 top-full mt-4 bg-slate-900 p-6 rounded-[2rem] shadow-2xl border border-white/10 animate-pop">
                                  <p className="text-[10px] font-black text-primary-400 uppercase tracking-[0.2em] mb-4">Smart Catalog: Choose Best Match</p>
                                  <div className="grid grid-cols-3 gap-3">
                                      {topCandidates.map((c, i) => (
                                          <button 
                                            key={i} type="button" onClick={() => { setSelectedCatalogItem(c); setShowAmbiguityPicker(false); }}
                                            className="bg-slate-800 p-3 rounded-2xl hover:bg-primary-600 transition-all text-center group border border-white/5"
                                          >
                                              <div className="aspect-square rounded-xl overflow-hidden mb-2 shadow-inner"><img src={c.img} className="w-full h-full object-cover" alt="" /></div>
                                              <p className="text-[9px] font-bold text-white truncate">{c.name}</p>
                                              <p className="text-[8px] text-primary-400 group-hover:text-white font-black">{c.score}% Match</p>
                                          </button>
                                      ))}
                                      <button type="button" onClick={() => setShowAmbiguityPicker(false)} className="bg-slate-800 rounded-2xl flex flex-col items-center justify-center border border-dashed border-slate-600 text-slate-500 hover:text-white transition-colors">
                                          <i className="fas fa-ban mb-1"></i>
                                          <span className="text-[8px] font-black uppercase">None</span>
                                      </button>
                                  </div>
                              </div>
                          )}
                      </div>

                      {selectedCatalogItem && (
                          <div className="md:col-span-2 bg-primary-50 p-5 rounded-[2rem] flex items-center gap-6 border border-primary-100 animate-slide-up">
                               <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-premium bg-white shrink-0"><img src={selectedCatalogItem.img} className="w-full h-full object-cover" alt="" /></div>
                               <div className="flex-1">
                                   <div className="flex items-center gap-2 mb-1">
                                       <span className="text-[9px] font-black text-primary-600 uppercase tracking-widest">Oracle Validation Success</span>
                                       <i className="fas fa-shield-check text-primary-500 text-[10px]"></i>
                                   </div>
                                   <p className="text-base font-black text-slate-800">Auto-assigned to <span className="text-primary-600">{selectedCatalogItem.name}</span></p>
                               </div>
                               <button type="button" onClick={() => { setSelectedCatalogItem(null); setSkuSearch(''); }} className="w-10 h-10 rounded-full bg-white text-slate-400 hover:text-red-500 transition-colors shadow-sm"><i className="fas fa-undo"></i></button>
                          </div>
                      )}

                      {!selectedCatalogItem && !showAmbiguityPicker && (
                          <div className="md:col-span-2 bg-slate-50 p-5 rounded-[2rem] border border-slate-100 flex items-center gap-4 animate-slide-up">
                               <div className="w-12 h-12 rounded-xl bg-slate-200 flex items-center justify-center text-slate-400 shrink-0"><i className="fas fa-camera"></i></div>
                               <div>
                                   <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Manual Resolution Active</p>
                                   <p className="text-xs font-bold text-slate-600 leading-tight">No high-confidence matches. System will use a generic category placeholder for this entry.</p>
                               </div>
                          </div>
                      )}

                      <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Stock Category</label>
                          <select name="type" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold">
                                {Object.keys(PLACEHOLDERS).map(p => <option key={p} value={p}>{p}</option>)}
                          </select>
                      </div>

                      <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Initial Quantity</label><input name="stock" type="number" step="0.001" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold" /></div>
                      <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Selling Price (per Unit/kg)</label><input name="price" type="number" step="0.01" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-primary-600" /></div>
                      <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Unit Cost Price</label><input name="cost" type="number" step="0.01" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold" /></div>
                      <div className="md:col-span-2"><label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Low Stock Warning Trigger</label><input name="min" type="number" step="0.01" defaultValue="5.0" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold" /></div>
                  </div>
                  
                  <div className="pt-8 border-t border-slate-100 flex gap-4">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-5 font-black text-slate-400 uppercase text-xs hover:text-slate-900 transition-colors">Cancel</button>
                    <button type="submit" disabled={isSubmitting} className="flex-[2] bg-slate-950 text-white py-5 rounded-[1.5rem] font-black shadow-premium disabled:opacity-50 hover:bg-primary-600 transition-all uppercase tracking-widest text-xs">
                        {isSubmitting ? <i className="fas fa-spinner fa-spin mr-2"></i> : ''}
                        COMMIT TO LEDGER
                    </button>
                  </div>
                </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
