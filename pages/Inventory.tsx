
import React, { useState, useEffect, useContext, useMemo, useRef } from 'react';
import { db } from '../services/db';
import { InventoryItem, LexiconItem } from '../types';
import { Toast } from '../components/Toast';
import { AuthContext } from '../services/AuthContext';
import { catalogService } from '../services/catalogService';

interface InventoryProps {
  selectedButcheryId: string;
  initialFilters?: { lowStockOnly?: boolean };
  onFiltersClear?: () => void;
}

export const Inventory: React.FC<InventoryProps> = ({ selectedButcheryId }) => {
  const { user } = useContext(AuthContext);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toast, setToast] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'meat' | 'grocery'>('meat');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Lexicon Logic States
  const [nameInput, setNameInput] = useState('');
  const [suggestions, setSuggestions] = useState<LexiconItem[]>([]);
  const [selectedType, setSelectedType] = useState('Beef');
  const [selectedUom, setSelectedUom] = useState<'kg' | 'unit'>('kg');
  const [showSuggestions, setShowSuggestions] = useState(false);
  
  const suggestionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const load = () => setItems(db.getInventory(selectedButcheryId));
    load();
    return db.subscribe(load);
  }, [selectedButcheryId]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (suggestionRef.current && !suggestionRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleNameChange = (val: string) => {
      setNameInput(val);
      const list = catalogService.suggest(val);
      setSuggestions(list);
      setShowSuggestions(list.length > 0);
  };

  const applySuggestion = (item: LexiconItem) => {
      setNameInput(item.name);
      setSelectedType(item.type);
      setSelectedUom(item.uom);
      setShowSuggestions(false);
  };

  const handleAddItem = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user || !selectedButcheryId || !nameInput.trim()) return;

    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    
    try {
        await db.addInventoryItem({
            butcheryId: selectedButcheryId,
            name: nameInput,
            type: selectedType,
            currentStockLevel: Number(formData.get('stock')),
            pricePerUnit: Number(formData.get('price')),
            costPrice: Number(formData.get('cost')),
            minStockLevel: Number(formData.get('min')),
            unitOfMeasure: selectedUom,
            supplierInfo: (formData.get('supplier') as string) || 'General'
        }, user);

        setIsModalOpen(false);
        setNameInput('');
        setToast({ msg: 'Stock ledger updated', type: 'success' });
    } catch (err: any) { 
        setToast({ msg: 'Write failed', type: 'error' }); 
    } finally { 
        setIsSubmitting(false); 
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const isGrocery = item.unitOfMeasure === 'unit' || ['Drinks', 'Grocery'].includes(item.type);
      const matchesTab = activeTab === 'meat' ? !isGrocery : isGrocery;
      return matchesTab && item.name.toLowerCase().includes(searchQuery.toLowerCase());
    });
  }, [items, activeTab, searchQuery]);

  return (
    <div className="space-y-8 pb-10">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className="flex justify-between items-end gap-4 animate-slide-up">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Inventory Engine</h2>
          <p className="text-slate-500 font-medium">Precision stock management system</p>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="bg-primary-600 text-white px-6 py-2.5 rounded-xl font-black text-xs shadow-premium hover:bg-primary-700 transition-all flex items-center gap-2">
            <i className="fas fa-plus"></i> NEW SKU ENTRY
        </button>
      </div>

      <div className="bg-white p-4 rounded-[2rem] shadow-premium border border-slate-100 flex flex-col md:flex-row justify-between items-center gap-4">
         <div className="flex bg-slate-100 p-1.5 rounded-2xl w-full md:w-auto">
            <button onClick={() => setActiveTab('meat')} className={`flex-1 md:flex-none px-8 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'meat' ? 'bg-white text-primary-600 shadow-sm' : 'text-slate-500'}`}>Meat Cuts</button>
            <button onClick={() => setActiveTab('grocery')} className={`flex-1 md:flex-none px-8 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'grocery' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}>Groceries</button>
         </div>
         <div className="relative flex-1 md:w-72">
            <input type="text" placeholder="Search ledger..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-12 pr-6 py-3 bg-slate-50 border-none rounded-[1.25rem] focus:ring-2 focus:ring-primary-500 outline-none text-sm font-bold text-slate-800" />
            <i className="fas fa-search text-slate-300 absolute left-5 top-1/2 -translate-y-1/2"></i>
         </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredItems.map((item) => (
            <div key={item.id} className="bg-white rounded-[2.5rem] shadow-premium border border-slate-100 p-6 flex flex-col sm:flex-row items-center gap-6 animate-slide-up group">
                <div className={`w-20 h-20 rounded-3xl flex items-center justify-center text-3xl shadow-inner shrink-0 ${catalogService.getColorClasses(item.type)}`}>
                    <i className={`fas ${catalogService.getIcon(item.type)}`}></i>
                </div>
                <div className="flex-1 min-w-0">
                    <p className="text-[9px] font-black text-primary-600 uppercase mb-1">{item.type}</p>
                    <h3 className="text-lg font-black text-slate-900 truncate">{item.name}</h3>
                    <div className="mt-3 flex justify-between items-end">
                        <div>
                            <p className="text-[8px] font-black text-slate-400 uppercase">Stock Level</p>
                            <p className={`text-sm font-black ${item.currentStockLevel <= item.minStockLevel ? 'text-red-500' : 'text-slate-700'}`}>
                                {item.currentStockLevel.toFixed(2)} {item.unitOfMeasure || 'kg'}
                            </p>
                        </div>
                        <div className="text-right">
                            <p className="text-[8px] font-black text-slate-400 uppercase">Asset Value</p>
                            <p className="text-sm font-black text-slate-900">R{(item.currentStockLevel * item.costPrice).toFixed(2)}</p>
                        </div>
                    </div>
                </div>
            </div>
        ))}
        {filteredItems.length === 0 && (
            <div className="lg:col-span-2 py-20 text-center opacity-30">
                <i className="fas fa-boxes text-6xl mb-4"></i>
                <p className="font-black text-xl uppercase tracking-widest">No matching ledger entries</p>
            </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-xl flex items-center justify-center p-6 animate-[fadeIn_0.2s]">
          <div className="bg-white rounded-[3rem] p-12 max-w-2xl w-full shadow-2xl animate-pop max-h-[90vh] flex flex-col relative overflow-visible">
            <div className="flex justify-between items-center mb-10">
              <h3 className="text-2xl font-black text-slate-900 tracking-tight">Ledger Entry</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-900"><i className="fas fa-times text-xl"></i></button>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-2 overflow-visible">
                <form onSubmit={handleAddItem} className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 overflow-visible">
                      <div className="md:col-span-2 relative" ref={suggestionRef}>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">SKU Identification</label>
                          <div className="relative">
                            <input 
                                required autoComplete="off"
                                className="w-full bg-slate-50 border-none rounded-2xl px-8 py-5 outline-none focus:ring-2 focus:ring-primary-500 font-black text-xl text-slate-800" 
                                placeholder="e.g. T-Bone, 2L Coke..." 
                                value={nameInput}
                                onChange={e => handleNameChange(e.target.value)}
                                onFocus={() => nameInput && setShowSuggestions(true)}
                            />
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2 text-slate-300">
                                <i className="fas fa-keyboard text-xs"></i>
                            </div>
                          </div>

                          {/* Lexicon Suggestions */}
                          {showSuggestions && (
                              <div className="absolute z-[110] left-0 right-0 top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden animate-pop">
                                  {suggestions.map((item, i) => (
                                      <button 
                                        key={i} type="button" 
                                        onClick={() => applySuggestion(item)}
                                        className="w-full px-6 py-4 flex items-center justify-between hover:bg-primary-50 transition-colors group border-b border-slate-50 last:border-0"
                                      >
                                          <div className="flex items-center gap-4">
                                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg ${catalogService.getColorClasses(item.type)}`}>
                                                  <i className={`fas ${catalogService.getIcon(item.type)}`}></i>
                                              </div>
                                              <div className="text-left">
                                                  <p className="font-black text-slate-800 text-sm">{item.name}</p>
                                                  <p className="text-[10px] text-slate-400 font-bold uppercase">{item.type} • {item.uom}</p>
                                              </div>
                                          </div>
                                          <i className="fas fa-plus text-slate-200 group-hover:text-primary-500"></i>
                                      </button>
                                  ))}
                              </div>
                          )}
                      </div>

                      <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Category</label>
                          <select 
                            value={selectedType} 
                            onChange={e => setSelectedType(e.target.value)}
                            className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold"
                          >
                                {catalogService.getTypes().map(p => <option key={p} value={p}>{p}</option>)}
                          </select>
                      </div>

                      <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Unit of Measure</label>
                          <select 
                            value={selectedUom} 
                            onChange={e => setSelectedUom(e.target.value as any)}
                            className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold"
                          >
                                <option value="kg">kilograms (kg)</option>
                                <option value="unit">units (ea)</option>
                          </select>
                      </div>

                      <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Initial Qty</label><input name="stock" type="number" step="0.001" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold" /></div>
                      <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Selling Price</label><input name="price" type="number" step="0.01" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-primary-600" /></div>
                      <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Unit Cost</label><input name="cost" type="number" step="0.01" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold" /></div>
                      <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Min Alert Trigger</label><input name="min" type="number" step="0.01" defaultValue="5.0" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold" /></div>
                      
                      <div className="md:col-span-2">
                          <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Supplier</label>
                          <input name="supplier" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-slate-600" placeholder="e.g. Simunye Meats" />
                      </div>
                  </div>
                  
                  <div className="pt-10 flex gap-4">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-5 font-black text-slate-400 uppercase text-xs">Cancel</button>
                    <button type="submit" disabled={isSubmitting} className="flex-[2] bg-slate-950 text-white py-5 rounded-2xl font-black shadow-premium hover:bg-primary-600 transition-all uppercase tracking-widest text-xs">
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
