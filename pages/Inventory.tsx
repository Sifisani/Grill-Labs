import React, { useState, useEffect, useContext, useMemo, useRef } from 'react';
import { db } from '../services/db';
import { InventoryItem, LexiconItem, InventoryBatch } from '../types';
import { Toast } from '../components/Toast';
import { AuthContext } from '../services/AuthContext';
import { catalogService } from '../services/catalogService';

interface InventoryProps {
  selectedButcheryId: string;
  initialFilters?: { lowStockOnly?: boolean };
  onFiltersClear?: () => void;
}

export const Inventory: React.FC<InventoryProps> = ({ selectedButcheryId, initialFilters, onFiltersClear }) => {
  const { user } = useContext(AuthContext);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBulkMode, setIsBulkMode] = useState(false);
  const [toast, setToast] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'meat' | 'grocery'>('meat');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  
  // Modal Form States
  const [nameInput, setNameInput] = useState('');
  const [selectedType, setSelectedType] = useState('Beef');
  const [selectedUom, setSelectedUom] = useState<'kg' | 'unit'>('kg');
  const [costPrice, setCostPrice] = useState<number>(0);
  const [sellingPrice, setSellingPrice] = useState<number>(0);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<LexiconItem[]>([]);
  
  const suggestionRef = useRef<HTMLDivElement>(null);

  // Sync props to state for filters
  useEffect(() => {
      if (initialFilters?.lowStockOnly) {
          setShowLowStockOnly(true);
      }
  }, [initialFilters]);

  // Load Inventory based on selectedButcheryId prop (Single Source of Truth)
  useEffect(() => {
    const load = () => {
      if (selectedButcheryId) {
          setItems(db.getInventory(selectedButcheryId));
      }
    };
    load();
    return db.subscribe(load);
  }, [selectedButcheryId]);

  const margin = useMemo(() => {
    if (!sellingPrice || !costPrice) return 0;
    return ((sellingPrice - costPrice) / sellingPrice) * 100;
  }, [sellingPrice, costPrice]);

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

  const handleSaveItem = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user || !selectedButcheryId || !nameInput.trim()) return;

    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    
    const payload = {
        butcheryId: selectedButcheryId,
        name: nameInput,
        type: selectedType,
        currentStockLevel: Number(formData.get('stock')),
        pricePerUnit: sellingPrice,
        costPrice: costPrice,
        minStockLevel: Number(formData.get('min')),
        unitOfMeasure: selectedUom,
        supplierInfo: (formData.get('supplier') as string) || 'General',
        lastUpdatedBy: user.id,
        lastUpdatedAt: new Date().toISOString()
    };

    try {
        if (selectedItem) {
            await db.update('inventory', selectedItem.id, payload);
            setToast({ msg: 'SKU updated successfully', type: 'success' });
        } else {
            await db.addInventoryItem(payload, user);
            setToast({ msg: 'New SKU committed to ledger', type: 'success' });
        }
        closeModal();
    } catch (err: any) { 
        setToast({ msg: 'Write failed: System error', type: 'error' }); 
    } finally { 
        setIsSubmitting(false); 
    }
  };

  const closeModal = () => {
      setIsModalOpen(false);
      setSelectedItem(null);
      setNameInput('');
      setCostPrice(0);
      setSellingPrice(0);
  };

  const openEdit = (item: InventoryItem) => {
      setSelectedItem(item);
      setNameInput(item.name);
      setSelectedType(item.type);
      setSelectedUom(item.unitOfMeasure || 'kg');
      setCostPrice(item.costPrice);
      setSellingPrice(item.pricePerUnit);
      setIsModalOpen(true);
  };

  const clearFilters = () => {
      setShowLowStockOnly(false);
      if (onFiltersClear) onFiltersClear();
  };

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const isGrocery = item.unitOfMeasure === 'unit' || ['Drinks', 'Grocery'].includes(item.type);
      const matchesTab = activeTab === 'meat' ? !isGrocery : isGrocery;
      const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesLowStock = showLowStockOnly ? item.currentStockLevel <= item.minStockLevel : true;
      
      return matchesTab && matchesSearch && matchesLowStock;
    });
  }, [items, activeTab, searchQuery, showLowStockOnly]);

  return (
    <div className="space-y-8 pb-20 animate-slide-up">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <h2 className="text-4xl font-black text-slate-900 tracking-tight">Inventory Engine</h2>
          <div className="flex items-center gap-3 mt-1">
             <span className="text-slate-400 font-bold text-xs uppercase tracking-widest">Global Asset Ledger</span>
             <span className="w-1 h-1 rounded-full bg-slate-300"></span>
             <span className="text-primary-600 font-black text-xs uppercase tracking-widest">{filteredItems.length} SKUs Visible</span>
          </div>
        </div>
        <div className="flex gap-3 w-full md:w-auto">
            <button 
                onClick={() => setIsBulkMode(!isBulkMode)}
                className={`flex-1 md:flex-none px-6 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all border ${isBulkMode ? 'bg-slate-900 text-white border-slate-900 shadow-xl' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400'}`}
            >
                <i className={`fas ${isBulkMode ? 'fa-th-list' : 'fa-edit'} mr-2`}></i> {isBulkMode ? 'Exit Bulk Edit' : 'Bulk Stock-Take'}
            </button>
            <button 
                onClick={() => setIsModalOpen(true)} 
                className="flex-[2] md:flex-none bg-primary-600 text-white px-8 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-premium hover:bg-primary-700 hover:-translate-y-1 transition-all flex items-center justify-center gap-2"
            >
                <i className="fas fa-plus"></i> New SKU Entry
            </button>
        </div>
      </div>

      {/* Control Bar */}
      <div className="bg-white p-4 rounded-[2.5rem] shadow-premium border border-slate-100 flex flex-col md:flex-row justify-between items-center gap-4">
         <div className="flex bg-slate-100 p-1.5 rounded-2xl w-full md:w-auto overflow-x-auto">
            <button onClick={() => setActiveTab('meat')} className={`flex-1 md:flex-none px-10 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'meat' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400'}`}>Meat Cuts</button>
            <button onClick={() => setActiveTab('grocery')} className={`flex-1 md:flex-none px-10 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'grocery' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400'}`}>Groceries</button>
         </div>
         
         <div className="flex-1 w-full flex gap-4">
             {showLowStockOnly && (
                 <div className="flex items-center gap-3 bg-red-50 text-red-600 px-6 py-2 rounded-2xl border border-red-100 animate-pop">
                     <span className="text-[10px] font-black uppercase tracking-widest">Filter: Low Stock</span>
                     <button onClick={clearFilters} className="w-6 h-6 rounded-full bg-red-100 hover:bg-red-200 flex items-center justify-center"><i className="fas fa-times text-xs"></i></button>
                 </div>
             )}
             
             <div className="relative flex-1">
                <input 
                    type="text" 
                    placeholder="Search ledger by name or tag..." 
                    value={searchQuery} 
                    onChange={(e) => setSearchQuery(e.target.value)} 
                    className="w-full pl-14 pr-6 py-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-primary-500 outline-none text-sm font-bold text-slate-800" 
                />
                <i className="fas fa-search text-slate-300 absolute left-6 top-1/2 -translate-y-1/2"></i>
             </div>
         </div>
      </div>

      {isBulkMode ? (
          <div className="bg-white rounded-[3rem] shadow-premium border border-slate-100 overflow-hidden animate-pop">
              <table className="w-full text-left">
                  <thead>
                      <tr className="bg-slate-50 border-b border-slate-100">
                          <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">SKU Details</th>
                          <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Current Stock</th>
                          <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Selling Price</th>
                          <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Status</th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                      {filteredItems.map(item => (
                          <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-8 py-5">
                                  <p className="font-black text-slate-900 text-sm">{item.name}</p>
                                  <p className="text-[10px] text-slate-400 font-bold uppercase">{item.type}</p>
                              </td>
                              <td className="px-8 py-5">
                                  <div className="flex items-center justify-center gap-3">
                                      <input 
                                          type="number" 
                                          defaultValue={item.currentStockLevel}
                                          onBlur={(e) => db.update('inventory', item.id, { currentStockLevel: Number(e.target.value) })}
                                          className="w-24 bg-white border border-slate-200 rounded-xl px-3 py-2 text-center font-black text-slate-800 focus:ring-2 focus:ring-primary-500 outline-none"
                                      />
                                      <span className="text-[10px] font-black text-slate-400 uppercase">{item.unitOfMeasure}</span>
                                  </div>
                              </td>
                              <td className="px-8 py-5 text-right">
                                  <div className="flex items-center justify-end gap-2 font-black text-slate-900">
                                      <span className="text-xs text-slate-400">R</span>
                                      <input 
                                          type="number" 
                                          defaultValue={item.pricePerUnit}
                                          onBlur={(e) => db.update('inventory', item.id, { pricePerUnit: Number(e.target.value) })}
                                          className="w-24 bg-transparent border-none text-right font-black focus:ring-0 p-0"
                                      />
                                  </div>
                              </td>
                              <td className="px-8 py-5 text-center">
                                  <StockBadge level={item.currentStockLevel} min={item.minStockLevel} />
                              </td>
                          </tr>
                      ))}
                  </tbody>
              </table>
          </div>
      ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredItems.map((item) => (
                <div key={item.id} onClick={() => openEdit(item)} className="bg-white rounded-[3rem] shadow-premium border border-slate-100 p-8 flex flex-col hover:shadow-2xl hover:-translate-y-2 transition-all cursor-pointer group relative overflow-hidden">
                    <div className="flex justify-between items-start mb-6 relative z-10">
                        <div className={`w-16 h-16 rounded-[1.5rem] flex items-center justify-center text-2xl shadow-inner group-hover:scale-110 transition-transform ${catalogService.getColorClasses(item.type)}`}>
                            <i className={`fas ${catalogService.getIcon(item.type)}`}></i>
                        </div>
                        <div className="text-right">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Selling Price</p>
                            <p className="text-2xl font-black text-slate-900 tracking-tighter">R{item.pricePerUnit.toLocaleString()}</p>
                        </div>
                    </div>
                    
                    <div className="flex-1 mb-8 relative z-10">
                        <p className="text-[10px] font-black text-primary-600 uppercase tracking-widest mb-2">{item.type}</p>
                        <h3 className="text-xl font-black text-slate-900 leading-tight group-hover:text-primary-600 transition-colors">{item.name}</h3>
                    </div>

                    <div className="pt-6 border-t border-slate-50 flex justify-between items-end relative z-10">
                        <div>
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Available Assets</p>
                            <div className="flex items-baseline gap-1.5">
                                <span className={`text-2xl font-black tracking-tighter ${item.currentStockLevel <= item.minStockLevel ? 'text-red-500' : 'text-slate-800'}`}>
                                    {item.currentStockLevel.toFixed(2)}
                                </span>
                                <span className="text-[10px] font-black text-slate-400 uppercase">{item.unitOfMeasure || 'kg'}</span>
                            </div>
                        </div>
                        <StockBadge level={item.currentStockLevel} min={item.minStockLevel} />
                    </div>
                    <div className="absolute top-0 right-0 w-32 h-32 bg-slate-500/5 blur-3xl rounded-full -mr-16 -mt-16 group-hover:bg-primary-500/10 transition-colors"></div>
                </div>
            ))}
            {filteredItems.length === 0 && (
                <div className="col-span-full py-32 text-center opacity-30 animate-pulse">
                    <i className="fas fa-boxes-packing text-8xl mb-6"></i>
                    <p className="font-black text-2xl uppercase tracking-[0.2em]">Zero Matching SKUs</p>
                </div>
            )}
          </div>
      )}

      {/* Modern SKU Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-2xl flex items-center justify-center p-6 animate-[fadeIn_0.3s]">
          <div className="bg-white rounded-[4rem] p-12 max-w-4xl w-full shadow-2xl animate-pop max-h-[95vh] flex flex-col relative overflow-visible">
            
            <div className="flex justify-between items-center mb-10 shrink-0">
              <div>
                <h3 className="text-3xl font-black text-slate-900 tracking-tight">{selectedItem ? 'Modify Asset' : 'New Ledger Entry'}</h3>
                <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">Configure SKU Intelligence</p>
              </div>
              <button onClick={closeModal} className="w-12 h-12 rounded-full bg-slate-50 text-slate-400 hover:text-slate-950 transition-colors flex items-center justify-center"><i className="fas fa-times text-xl"></i></button>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-4 scrollbar-hide pb-10">
                <form onSubmit={handleSaveItem} className="space-y-10">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
                      
                      {/* Left: General Info */}
                      <div className="md:col-span-7 space-y-8">
                          <div className="relative" ref={suggestionRef}>
                              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">SKU Identification</label>
                              <input 
                                  required autoComplete="off"
                                  className="w-full bg-slate-50 border-none rounded-[1.5rem] px-8 py-5 outline-none focus:ring-2 focus:ring-primary-500 font-black text-2xl text-slate-800 placeholder-slate-300" 
                                  placeholder="e.g. A-Grade T-Bone..." 
                                  value={nameInput}
                                  onChange={e => handleNameChange(e.target.value)}
                                  onFocus={() => nameInput && setShowSuggestions(true)}
                              />
                              {showSuggestions && (
                                  <div className="absolute z-[110] left-0 right-0 top-full mt-3 bg-white rounded-[2rem] shadow-2xl border border-slate-100 overflow-hidden animate-pop">
                                      {suggestions.map((item, i) => (
                                          <button key={i} type="button" onClick={() => applySuggestion(item)} className="w-full px-8 py-5 flex items-center justify-between hover:bg-primary-50 transition-colors group border-b border-slate-50 last:border-0">
                                              <div className="flex items-center gap-5">
                                                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl ${catalogService.getColorClasses(item.type)}`}>
                                                      <i className={`fas ${catalogService.getIcon(item.type)}`}></i>
                                                  </div>
                                                  <div className="text-left">
                                                      <p className="font-black text-slate-900 text-sm">{item.name}</p>
                                                      <p className="text-[10px] text-slate-400 font-bold uppercase">{item.type} &bull; {item.uom}</p>
                                                  </div>
                                              </div>
                                              <i className="fas fa-plus-circle text-slate-200 group-hover:text-primary-500 transition-colors"></i>
                                          </button>
                                      ))}
                                  </div>
                              )}
                          </div>

                          <div className="grid grid-cols-2 gap-6">
                              <div>
                                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 ml-1">Category</label>
                                  <select value={selectedType} onChange={e => setSelectedType(e.target.value)} className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-700">
                                        {catalogService.getTypes().map(p => <option key={p} value={p}>{p}</option>)}
                                  </select>
                              </div>
                              <div>
                                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 ml-1">Unit of Measure</label>
                                  <select value={selectedUom} onChange={e => setSelectedUom(e.target.value as any)} className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-700">
                                        <option value="kg">Weight (kg)</option>
                                        <option value="unit">Unit (ea)</option>
                                  </select>
                              </div>
                          </div>

                          <div className="grid grid-cols-2 gap-6">
                              <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-3 ml-1">Stock Level</label><input name="stock" type="number" step="0.001" required defaultValue={selectedItem?.currentStockLevel || 0} className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800" /></div>
                              <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-3 ml-1">Min Threshold</label><input name="min" type="number" step="0.01" defaultValue={selectedItem?.minStockLevel || 5} required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800" /></div>
                          </div>
                      </div>

                      {/* Right: Pricing & Intelligence */}
                      <div className="md:col-span-5 space-y-8">
                          <div className="bg-slate-900 rounded-[2.5rem] p-10 text-white relative overflow-hidden shadow-2xl">
                              <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-8">Margin Intelligence</h4>
                              
                              <div className="space-y-6 relative z-10">
                                  <div>
                                      <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Cost per {selectedUom}</label>
                                      <div className="flex items-center gap-3 bg-white/5 p-4 rounded-2xl border border-white/5 focus-within:border-primary-500 transition-all">
                                          <span className="text-primary-500 font-black">R</span>
                                          <input 
                                              type="number" step="0.01" required 
                                              value={costPrice} 
                                              onChange={e => setCostPrice(Number(e.target.value))}
                                              className="bg-transparent border-none outline-none font-black text-2xl w-full p-0" 
                                          />
                                      </div>
                                  </div>
                                  <div>
                                      <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Selling Price</label>
                                      <div className="flex items-center gap-3 bg-white/5 p-4 rounded-2xl border border-white/5 focus-within:border-primary-500 transition-all">
                                          <span className="text-green-500 font-black">R</span>
                                          <input 
                                              type="number" step="0.01" required 
                                              value={sellingPrice} 
                                              onChange={e => setSellingPrice(Number(e.target.value))}
                                              className="bg-transparent border-none outline-none font-black text-2xl w-full p-0" 
                                          />
                                      </div>
                                  </div>

                                  <div className="pt-6 border-t border-white/10 flex justify-between items-end">
                                      <div>
                                          <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Gross Profit</p>
                                          <p className={`text-3xl font-black tracking-tighter ${margin > 20 ? 'text-green-400' : margin > 0 ? 'text-amber-400' : 'text-red-500'}`}>
                                              {margin.toFixed(1)}%
                                          </p>
                                      </div>
                                      <div className="text-right">
                                          <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Unit Profit</p>
                                          <p className="text-xl font-black">R{(sellingPrice - costPrice).toFixed(2)}</p>
                                      </div>
                                  </div>
                              </div>
                              <div className="absolute bottom-0 right-0 w-40 h-40 bg-primary-600/20 blur-[60px] -mr-10 -mb-10"></div>
                          </div>

                          <div className="bg-slate-50 rounded-[2rem] p-8 border border-slate-100">
                             <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 ml-1">Supplier / Batch Reference</label>
                             <input name="supplier" defaultValue={selectedItem?.supplierInfo} className="w-full bg-white border border-slate-200 rounded-xl px-5 py-3 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-slate-600" placeholder="e.g. Highveld Meats..." />
                          </div>
                      </div>
                  </div>
                  
                  <div className="pt-10 flex gap-6 shrink-0">
                    <button type="button" onClick={closeModal} className="px-10 py-5 font-black text-slate-400 hover:text-slate-950 transition-colors uppercase text-xs tracking-widest">Abort</button>
                    <button 
                        type="submit" 
                        disabled={isSubmitting} 
                        className="flex-1 bg-slate-950 text-white py-5 rounded-[2rem] font-black shadow-premium hover:bg-primary-600 transition-all uppercase tracking-widest text-xs flex items-center justify-center gap-3"
                    >
                        {isSubmitting ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-cloud-upload-alt"></i>}
                        {selectedItem ? 'Update Asset Ledger' : 'Commit New Asset'}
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

const StockBadge = ({ level, min }: { level: number, min: number }) => {
    let status = 'Healthy';
    let color = 'bg-green-100 text-green-700';
    
    if (level <= 0) {
        status = 'Empty';
        color = 'bg-slate-900 text-white';
    } else if (level <= min * 0.5) {
        status = 'Critical';
        color = 'bg-red-100 text-red-700 animate-pulse';
    } else if (level <= min) {
        status = 'Low';
        color = 'bg-amber-100 text-amber-700';
    } else if (level > min * 5) {
        status = 'Surplus';
        color = 'bg-blue-100 text-blue-700';
    }

    return (
        <span className={`px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest shadow-sm ${color}`}>
            {status}
        </span>
    );
};