
import React, { useState, useEffect, useContext, useMemo, useRef } from 'react';
import { db } from '../services/db';
import { InventoryItem, InventoryLog, Butchery, Business, InventoryBatch } from '../types';
import { Toast } from '../components/Toast';
import { AuthContext } from '../services/AuthContext';
import { catalogDiagnostics } from '../services/diagnostics';

// CTO: Master Product Catalog - Optimized for Local Butchery Preferences (Types vs Cuts)
const PRODUCT_CATALOG = [
  // --- MEAT TYPES (For owners who list by category) ---
  { id: 'cat-beef', name: 'Beef (General)', type: 'Beef', uom: 'kg', img: 'https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-pork', name: 'Pork (General)', type: 'Pork', uom: 'kg', img: 'https://images.unsplash.com/photo-1602491950780-1c50110fed71?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-mutton', name: 'Mutton (General)', type: 'Mutton', uom: 'kg', img: 'https://images.unsplash.com/photo-1602491673980-73aa38de027a?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-chicken', name: 'Chicken (General)', type: 'Chicken', uom: 'kg', img: 'https://images.unsplash.com/photo-1606728035253-49e8a23146de?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-wors', name: 'Boerewors (General)', type: 'Sausages', uom: 'kg', img: 'https://images.unsplash.com/photo-1614708709506-6502264e1011?auto=format&fit=crop&q=80&w=400' },

  // --- SPECIFIC MEAT CUTS (BEEF) ---
  { id: 'cat-tbone', name: 'T-Bone Steak', type: 'Beef', uom: 'kg', img: 'https://images.unsplash.com/photo-1603048588665-791ca8aea617?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-ribs', name: 'Beef Ribs', type: 'Beef', uom: 'kg', img: 'https://images.unsplash.com/photo-1544077960-604201fe74bc?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-oxtail', name: 'Oxtail', type: 'Offal', uom: 'kg', img: 'https://images.unsplash.com/photo-1516467508483-a7212febe31a?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-liver', name: 'Ox Liver', type: 'Offal', uom: 'kg', img: 'https://images.unsplash.com/photo-1628268909376-e8c44bb3153f?auto=format&fit=crop&q=80&w=400' },
  
  // --- GROCERIES & DRINKS ---
  { id: 'cat-coke-2l', name: 'Coca Cola 2L', type: 'Drinks', uom: 'unit', img: 'https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-coke-330', name: 'Coca Cola 330ml', type: 'Drinks', uom: 'unit', img: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&q=80&w=400' },
  { id: 'cat-charcoal', name: 'Hardwood Charcoal 5kg', type: 'Charcoal', uom: 'unit', img: 'https://images.unsplash.com/photo-1599666505327-7758b44a9985?auto=format&fit=crop&q=80&w=400' }
];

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
  const [editMax, setEditMax] = useState<string>('');
  const [editPrice, setEditPrice] = useState<string>('');
  const [editCost, setEditCost] = useState<string>(''); 
  const [receivingItem, setReceivingItem] = useState<InventoryItem | null>(null);
  const [receiveQty, setReceiveQty] = useState('');
  const [receiveCost, setReceiveCost] = useState('');
  const [receiveSupplier, setReceiveSupplier] = useState(''); 
  const [costingMethod, setCostingMethod] = useState<'AVCO' | 'FIFO'>('AVCO');
  const [viewingBatchesItem, setViewingBatchesItem] = useState<InventoryItem | null>(null);
  const [addItemCategory, setAddItemCategory] = useState<'meat' | 'grocery'>('meat');
  
  // Smart Catalog States
  const [skuSearch, setSkuSearch] = useState('');
  const [selectedCatalogItem, setSelectedCatalogItem] = useState<any>(null);
  const [showCatalogDropdown, setShowCatalogDropdown] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialFilters?.lowStockOnly) setShowLowStockOnly(true);
  }, [initialFilters]);

  useEffect(() => {
    const load = () => {
      setItems(db.getInventory(selectedButcheryId));
      if (activeTab === 'history') setLogs(db.getInventoryLogs(selectedButcheryId));
      const butchery = db.getButcheryById(selectedButcheryId);
      const business = db.getBusinessById(butchery?.businessId || '');
      setCostingMethod(business?.costingMethod || 'AVCO');
    };
    load();
    return db.subscribe(load);
  }, [selectedButcheryId, activeTab]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowCatalogDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const isGrocery = item.unitOfMeasure === 'unit';
      const matchesTab = activeTab === 'meat' ? !isGrocery : isGrocery;
      const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || item.type.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesLowStock = showLowStockOnly ? item.currentStockLevel <= item.minStockLevel : true;
      return matchesTab && matchesSearch && matchesLowStock;
    });
  }, [items, activeTab, searchQuery, showLowStockOnly]);

  const totalStockValue = items.reduce((sum, item) => sum + (item.currentStockLevel * item.costPrice), 0);

  // CTO: Upgraded Scoring Catalog Logic
  const catalogSuggestions = useMemo(() => {
      if (!skuSearch.trim()) return [];
      
      const suggestions = PRODUCT_CATALOG.map(item => ({
          ...item,
          score: catalogDiagnostics.calculateScore(skuSearch, item.name, item.type)
      }))
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score);

      return suggestions.slice(0, 6);
  }, [skuSearch]);

  const selectCatalogItem = (item: any) => {
      setSelectedCatalogItem(item);
      setSkuSearch(item.name);
      setShowCatalogDropdown(false);
      
      // Log Diagnostic for Pattern Analysis
      catalogDiagnostics.logMatch(skuSearch, item, catalogSuggestions, item.score);
  };

  const handleDownloadPDF = () => { /* PDF logic as before */ };
  const handleDownloadCSV = () => { /* CSV logic as before */ };

  const openReceiveStock = (item: InventoryItem) => {
      setReceivingItem(item);
      setReceiveQty('');
      setReceiveCost(item.costPrice.toString()); 
      setReceiveSupplier(item.supplierInfo || '');
      setIsReceiveStockOpen(true);
  };

  const confirmReceiveStock = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!receivingItem || !user) return;
      const qty = parseFloat(receiveQty);
      const cost = parseFloat(receiveCost);
      if (isNaN(qty) || qty <= 0) { setToast({ msg: 'Invalid quantity', type: 'error' }); return; }
      try {
        await db.receiveStock(receivingItem.id, qty, cost, user, receiveSupplier);
        setIsReceiveStockOpen(false);
        setToast({ msg: 'Stock received', type: 'success' });
      } catch (err: any) { setToast({ msg: 'Failed', type: 'error' }); }
  };

  const startEdit = (item: InventoryItem) => {
    setEditingId(item.id);
    setEditMax((item.maxStockLevel || (item.minStockLevel * 4)).toString());
    setEditPrice(item.pricePerUnit.toString());
    setEditCost(item.costPrice.toString());
  };

  const saveEdit = async (id: string) => {
    if (!user) return; 
    try {
        await db.updateInventoryItem(id, { maxStockLevel: Number(editMax), pricePerUnit: Number(editPrice), costPrice: Number(editCost) }, user); 
        setEditingId(null);
        setToast({ msg: 'Updated', type: 'success' });
    } catch (err: any) { setToast({ msg: 'Failed', type: 'error' }); }
  };

  const handleAddItem = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user || !selectedButcheryId || !skuSearch.trim()) return;

    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    const catalogItem = selectedCatalogItem || PRODUCT_CATALOG.find(i => i.name === skuSearch);
    
    // Log if custom entry (no catalog selection)
    if (!selectedCatalogItem) {
        catalogDiagnostics.logMatch(skuSearch, null, catalogSuggestions, 0);
    }

    try {
        const newItemData = {
            butcheryId: selectedButcheryId,
            name: skuSearch,
            type: catalogItem ? catalogItem.type : (formData.get('type') as string),
            currentStockLevel: Number(formData.get('stock')),
            pricePerUnit: Number(formData.get('price')),
            costPrice: Number(formData.get('cost')),
            minStockLevel: Number(formData.get('min')),
            maxStockLevel: formData.get('max') ? Number(formData.get('max')) : undefined,
            supplierInfo: (formData.get('supplier') as string) || 'N/A',
            unitOfMeasure: catalogItem ? catalogItem.uom : (addItemCategory === 'meat' ? 'kg' : 'unit'),
            imageUrl: catalogItem ? catalogItem.img : undefined 
        };

        await db.addInventoryItem(newItemData, user);
        setIsModalOpen(false);
        setSkuSearch('');
        setSelectedCatalogItem(null);
        setToast({ msg: 'Item added', type: 'success' });
    } catch (err: any) { setToast({ msg: 'System Error', type: 'error' }); } finally { setIsSubmitting(false); }
  };

  const canEdit = user?.role === 'owner' || user?.permissions?.includes('inventory_manage');
  const BUTCHERY_CUTS = ['Beef', 'Chicken', 'Pork', 'Mutton', 'Sausages', 'Offal', 'Other'];
  const GROCERY_TYPES = ['Drinks', 'Snacks', 'Spices', 'Sauces', 'Packaging', 'Charcoal', 'Dairy', 'Other'];

  return (
    <div className="space-y-8 pb-10">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className="flex flex-col md:flex-row justify-between items-end gap-4 animate-slide-up">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Inventory Engine</h2>
          <p className="text-slate-500 font-medium">Real-time stock valuation & asset management</p>
        </div>
        <div className="flex flex-wrap gap-3">
            <button onClick={handleDownloadCSV} className="bg-white border border-slate-200 text-slate-600 px-5 py-2.5 rounded-xl font-black text-xs shadow-sm hover:bg-slate-50 transition-all flex items-center gap-2">
                <i className="fas fa-file-csv"></i> EXPORT CSV
            </button>
            <button onClick={handleDownloadPDF} className="bg-slate-900 text-white px-5 py-2.5 rounded-xl font-black text-xs shadow-premium hover:bg-slate-800 transition-all flex items-center gap-2">
                <i className="fas fa-file-pdf text-red-400"></i> VALUATION PDF
            </button>
            {canEdit && (
                <button onClick={() => { setIsModalOpen(true); setAddItemCategory(activeTab === 'history' ? 'meat' : activeTab); }} className="bg-primary-600 text-white px-6 py-2.5 rounded-xl font-black text-xs shadow-premium hover:bg-primary-700 transition-all flex items-center gap-2">
                    <i className="fas fa-plus"></i> ADD NEW ITEM
                </button>
            )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
         <div className="bg-white p-6 rounded-[2rem] shadow-premium border border-slate-100"><p className="text-[10px] font-black text-slate-400 uppercase mb-1">Total Valuation</p><p className="text-3xl font-black text-slate-900">R{totalStockValue.toLocaleString()}</p></div>
         <div className="bg-white p-6 rounded-[2rem] shadow-premium border border-slate-100"><p className="text-[10px] font-black text-slate-400 uppercase mb-1">Stock Health</p><p className="text-3xl font-black text-slate-900">{items.filter(i => i.currentStockLevel > i.minStockLevel).length} / {items.length}</p></div>
         <div className="bg-white p-6 rounded-[2rem] shadow-premium border border-slate-100"><p className="text-[10px] font-black text-slate-400 uppercase mb-1">Critical Alerts</p><p className="text-3xl font-black text-red-500">{items.filter(i => i.currentStockLevel <= i.minStockLevel).length}</p></div>
      </div>

      <div className="bg-white p-4 rounded-[2rem] shadow-premium border border-slate-100 flex flex-col md:flex-row justify-between items-center gap-4">
         <div className="flex bg-slate-100 p-1.5 rounded-2xl w-full md:w-auto">
            <button onClick={() => setActiveTab('meat')} className={`flex-1 md:flex-none px-8 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'meat' ? 'bg-white text-primary-600 shadow-sm' : 'text-slate-500'}`}>Meat Cuts</button>
            <button onClick={() => setActiveTab('grocery')} className={`flex-1 md:flex-none px-8 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'grocery' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}>Groceries</button>
            <button onClick={() => setActiveTab('history')} className={`flex-1 md:flex-none px-8 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'history' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>History</button>
         </div>
         <div className="flex items-center gap-4 w-full md:w-auto">
             <div className="relative flex-1 md:w-72">
                <input type="text" placeholder="Search SKU or type..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-12 pr-6 py-3 bg-slate-50 border-none rounded-[1.25rem] focus:ring-2 focus:ring-primary-500 outline-none text-sm font-bold text-slate-800" />
                <i className="fas fa-search text-slate-300 absolute left-5 top-1/2 -translate-y-1/2"></i>
             </div>
         </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredItems.map((item) => (
            <div key={item.id} className="bg-white rounded-[2.5rem] shadow-premium border border-slate-100 p-6 flex flex-col sm:flex-row gap-6 animate-slide-up">
                <div className="w-full sm:w-24 h-24 rounded-3xl bg-slate-50 overflow-hidden shrink-0">
                    <img src={item.imageUrl || 'https://images.unsplash.com/photo-1603048588665-791ca8aea617?auto=format&fit=crop&q=80&w=400'} className="w-full h-full object-cover" alt="" />
                </div>
                <div className="flex-1">
                    <p className="text-[9px] font-black text-primary-600 uppercase mb-1">{item.type}</p>
                    <h3 className="text-lg font-black text-slate-900 truncate">{item.name}</h3>
                    <div className="mt-3 flex justify-between items-end">
                        <div>
                            <p className="text-[8px] font-black text-slate-400 uppercase">Physical Stock</p>
                            <p className="text-sm font-black text-slate-700">{item.currentStockLevel.toFixed(2)} {item.unitOfMeasure === 'unit' ? 'ea' : 'kg'}</p>
                        </div>
                        <div className="text-right">
                            <p className="text-[8px] font-black text-slate-400 uppercase">Selling Price</p>
                            <p className="text-sm font-black text-primary-600">R{item.pricePerUnit.toFixed(2)}</p>
                        </div>
                    </div>
                </div>
                <div className="flex flex-col gap-2 justify-center sm:w-32">
                    <button onClick={() => openReceiveStock(item)} className="w-full bg-primary-600 text-white py-2.5 rounded-xl text-[10px] font-black uppercase shadow-premium">RECEIVE</button>
                    {canEdit && <button onClick={() => startEdit(item)} className="w-full border border-slate-200 text-slate-400 py-2.5 rounded-xl text-[10px] font-black uppercase">EDIT</button>}
                </div>
            </div>
        ))}
      </div>

      {/* Receive Stock Modal (Condensed for prompt) */}
      {isReceiveStockOpen && receivingItem && (
          <div className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-md flex items-center justify-center p-6"><div className="bg-white rounded-[3rem] p-10 max-w-md w-full animate-pop"><h3 className="text-2xl font-black mb-6">Restock Cut</h3><form onSubmit={confirmReceiveStock} className="space-y-6"><input type="number" step="0.001" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold" placeholder="Quantity" value={receiveQty} onChange={e => setReceiveQty(e.target.value)} /><button type="submit" className="w-full bg-primary-600 text-white py-5 rounded-[1.5rem] font-black">CONFIRM</button></form></div></div>
      )}

      {/* Add Inventory Modal (Updated for Intelligence) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-md flex items-center justify-center p-6 animate-[fadeIn_0.2s]">
          <div className="bg-white rounded-[3rem] p-10 max-w-2xl w-full shadow-2xl animate-pop max-h-[90vh] flex flex-col relative overflow-visible">
            <div className="flex justify-between items-center mb-8">
              <h3 className="text-2xl font-black text-slate-900">New Inventory Entry</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-900"><i className="fas fa-times text-xl"></i></button>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-2 overflow-visible">
                <form onSubmit={handleAddItem} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 overflow-visible">
                      <div className="md:col-span-2 relative" ref={dropdownRef}>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">SKU Description (Smart Match)</label>
                          <div className="relative">
                            <input 
                                required 
                                className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" 
                                placeholder="e.g. T-Bone Steak, Ox Liver..." 
                                value={skuSearch}
                                onChange={e => { setSkuSearch(e.target.value); setShowCatalogDropdown(true); }}
                                onFocus={() => setShowCatalogDropdown(true)}
                            />
                          </div>

                          {/* Catalog Dropdown with Confidence Indicators */}
                          {showCatalogDropdown && catalogSuggestions.length > 0 && (
                              <div className="absolute z-[110] left-0 right-0 top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden animate-pop">
                                  {catalogSuggestions.map((s, idx) => (
                                      <button 
                                        key={idx} type="button" onClick={() => selectCatalogItem(s)}
                                        className="w-full flex items-center gap-4 p-4 hover:bg-slate-50 transition-colors text-left border-b border-slate-50 last:border-0"
                                      >
                                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 shrink-0"><img src={s.img} className="w-full h-full object-cover" alt="" /></div>
                                          <div className="flex-1">
                                              <p className="font-black text-slate-900 text-sm">{s.name}</p>
                                              <div className="flex gap-2 items-center">
                                                  <span className="text-[9px] font-bold text-primary-600 uppercase">{s.type}</span>
                                                  <span className={`text-[8px] font-black px-1.5 py-0.5 rounded ${s.score > 80 ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>{s.score}% Match</span>
                                              </div>
                                          </div>
                                          <i className="fas fa-plus-circle ml-auto text-slate-200"></i>
                                      </button>
                                  ))}
                              </div>
                          )}
                      </div>

                      {selectedCatalogItem && (
                          <div className="md:col-span-2 bg-primary-50 p-4 rounded-2xl flex items-center gap-4 border border-primary-100">
                               <div className="w-12 h-12 rounded-xl overflow-hidden shadow-sm"><img src={selectedCatalogItem.img} className="w-full h-full object-cover" alt="" /></div>
                               <div className="flex-1">
                                   <p className="text-[9px] font-black text-primary-600 uppercase">Image Intelligence Active</p>
                                   <p className="text-sm font-bold text-slate-700">Matched to <span className="text-slate-900 font-black">{selectedCatalogItem.name}</span></p>
                               </div>
                               <button type="button" onClick={() => { setSelectedCatalogItem(null); setSkuSearch(''); }} className="text-primary-400 hover:text-primary-600"><i className="fas fa-undo"></i></button>
                          </div>
                      )}

                      {!selectedCatalogItem && (
                          <div>
                              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Manual Category</label>
                              <select name="type" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold">
                                {(addItemCategory === 'meat' ? BUTCHERY_CUTS : GROCERY_TYPES).map(t => <option key={t} value={t}>{t}</option>)}
                              </select>
                          </div>
                      )}

                      <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Current Stock</label><input name="stock" type="number" step="0.001" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold" /></div>
                      <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Selling Price</label><input name="price" type="number" step="0.01" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold" /></div>
                      <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Unit Cost</label><input name="cost" type="number" step="0.01" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold" /></div>
                      <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Min Stock Trigger</label><input name="min" type="number" step="0.01" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold" /></div>
                  </div>
                  <div className="pt-6 border-t border-slate-100 flex gap-4">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-5 font-black text-slate-400 uppercase text-xs">Cancel</button>
                    <button type="submit" disabled={isSubmitting} className="flex-[2] bg-slate-950 text-white py-5 rounded-[1.5rem] font-black shadow-premium disabled:opacity-50 flex justify-center items-center gap-2">
                        {isSubmitting ? 'CREATING...' : 'CREATE ENTRY'}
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
