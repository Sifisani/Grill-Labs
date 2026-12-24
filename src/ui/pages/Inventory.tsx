import React, { useState, useEffect, useContext, useMemo, useRef } from 'react';
import { db } from '@infra/db';
import { InventoryItem, LexiconItem, InventoryLog } from '@core/domain/types';
import { Toast } from '../components/Toast';
import { useAuthStore } from '@infra/store/authStore';
import { catalogService } from '@infra/services/catalogService';

import { CarcassBreakdown } from '../components/CarcassBreakdown';

interface InventoryProps {
  selectedButcheryId: string;
  initialFilters?: { lowStockOnly?: boolean };
  onFiltersClear?: () => void;
}

export const Inventory: React.FC<InventoryProps> = ({ selectedButcheryId, initialFilters, onFiltersClear }) => {
  const { user } = useAuthStore();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  
  // View Modes
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCarcassModalOpen, setIsCarcassModalOpen] = useState(false);
  const [isWastageModalOpen, setIsWastageModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'bulk' | 'audit'>('grid');
  
  const [toast, setToast] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'meat' | 'grocery'>('meat');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  
  // Modal Form States
  const [nameInput, setNameInput] = useState('');
  const [selectedType, setSelectedType] = useState('Beef');
  const [selectedUom, setSelectedUom] = useState<'kg' | 'unit' | 'pack'>('kg');
  const [catalogLinkId, setCatalogLinkId] = useState('');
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

  // Load Inventory & Logs
  useEffect(() => {
    const load = async () => {
      if (selectedButcheryId) {
          setItems(db.getInventory(selectedButcheryId));
          // Only fetch logs if we are in audit mode to save resources, or fetch all now?
          // Let's fetch all now for simplicity, but in prod we might lazy load.
          const fetchedLogs = await db.getInventoryLogs(selectedButcheryId);
          setLogs(fetchedLogs);
      }
    };
    load();
    return db.subscribe(load);
  }, [selectedButcheryId]);

  if (!selectedButcheryId) {
      return (
          <div className="min-h-[60vh] flex flex-col items-center justify-center bg-white rounded-[3.5rem] shadow-premium border border-slate-100 animate-slide-up">
              <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 text-4xl mb-6">
                  <i className="fas fa-layer-group"></i>
              </div>
              <h2 className="text-2xl font-black text-slate-900">Inventory Ledger Locked</h2>
              <p className="text-slate-500 font-medium mt-2 mb-8">Select a branch from the Dashboard to access its asset ledger.</p>
              <button onClick={() => window.location.href = '/'} className="px-8 py-4 bg-slate-900 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-primary-600 transition-colors">
                  Return to Dashboard
              </button>
          </div>
      );
  }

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
      setSelectedType(item.category);
      setSelectedUom(item.unit);
      setCatalogLinkId(item.catalogItemId || '');
      setShowSuggestions(false);
  };

  const handleLogWastage = async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!selectedItem || !user) return;
      
      const formData = new FormData(e.currentTarget);
      const quantity = Number(formData.get('quantity'));
      const reason = formData.get('reason') as string;
      const notes = formData.get('notes') as string;

      if (quantity <= 0 || quantity > selectedItem.currentStock) {
          setToast({ msg: 'Invalid wastage quantity', type: 'error' });
          return;
      }

      setIsSubmitting(true);
      try {
          await db.logWastage({
              inventoryItemId: selectedItem.id,
              butcheryId: selectedButcheryId,
              quantity,
              reason,
              notes
          }, user);
          setToast({ msg: 'Wastage logged successfully', type: 'success' });
          setIsWastageModalOpen(false);
          setItems(db.getInventory(selectedButcheryId));
      } catch (err: any) {
          setToast({ msg: err.message || 'Failed to log wastage', type: 'error' });
      } finally {
          setIsSubmitting(false);
      }
  };

  const handleSaveItem = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    if (!user) {
        setToast({ msg: 'Authentication error. Please log in.', type: 'error' });
        return;
    }
    if (!selectedButcheryId) {
        setToast({ msg: 'No butchery selected. Please select a branch.', type: 'error' });
        return;
    }
    if (!nameInput.trim()) {
        setToast({ msg: 'Item name is required.', type: 'error' });
        return;
    }

    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    
    // Safety check for negatives
    const stock = Math.max(0, Number(formData.get('stock')));
    const min = Math.max(0, Number(formData.get('min')));
    const max = Math.max(min * 1.5, Number(formData.get('max'))); // Ensure max > min

    const payload = {
        butcheryId: selectedButcheryId,
        name: nameInput,
        category: selectedType,
        currentStock: stock,
        sellingPrice: sellingPrice,
        costPrice: costPrice,
        minStock: min,
        maxStock: max,
        unit: selectedUom,
        supplier: (formData.get('supplier') as string) || 'General',
        ...(catalogLinkId && !catalogLinkId.startsWith('starter:') ? { masterItemId: catalogLinkId } : {}),
    };

    try {
        if (selectedItem) {
            // Use new Logging Wrapper (send stock difference so concurrent sales aren't overwritten)
            const { currentStock: _shownStock, ...fields } = payload;
            const stockDelta = stock - selectedItem.currentStock;
            await db.updateInventoryWithLog(selectedItem.id, { ...fields, stockDelta }, user, 'edit');
            setToast({ msg: 'SKU updated & audited', type: 'success' });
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

  const handleDeleteItem = async () => {
      if (!selectedItem || !user) return;
      if (window.confirm(`Are you sure you want to delete ${selectedItem.name}? This cannot be undone.`)) {
          try {
              await db.deleteInventoryItem(selectedItem.id, user);
              setToast({ msg: 'Item deleted from ledger', type: 'success' });
              closeModal();
          } catch (e) {
              setToast({ msg: 'Delete failed', type: 'error' });
          }
      }
  };

  const closeModal = () => {
      setIsModalOpen(false);
      setSelectedItem(null);
      setCatalogLinkId('');
      setNameInput('');
      setCostPrice(0);
      setSellingPrice(0);
  };

  const openEdit = (item: InventoryItem) => {
      setSelectedItem(item);
      setNameInput(item.name);
      setSelectedType(item.category);
      setSelectedUom((item.unit as any) || 'kg');
      setCostPrice(item.costPrice);
      setSellingPrice(item.sellingPrice);
      setIsModalOpen(true);
  };

  const clearFilters = () => {
      setShowLowStockOnly(false);
      if (onFiltersClear) onFiltersClear();
  };

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const itemName = item.name || '';
      const itemCat = item.category || 'Other';
      const isGrocery = item.unit === 'unit' || ['Drinks', 'Grocery'].includes(itemCat);
      const matchesTab = activeTab === 'meat' ? !isGrocery : isGrocery;
      const matchesSearch = itemName.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesLowStock = showLowStockOnly ? item.currentStock <= item.minStock : true;
      
      return matchesTab && matchesSearch && matchesLowStock;
    });
  }, [items, activeTab, searchQuery, showLowStockOnly]);

  // --- CTO Feature: Data Export & Reporting ---

  const handleExportCSV = () => {
    if (filteredItems.length === 0) {
        setToast({ msg: 'No data to export', type: 'error' });
        return;
    }

    const headers = ['SKU Name', 'Category', 'Current Stock', 'UOM', 'Cost Price', 'Selling Price', 'Supplier', 'Last Updated'];
    const rows = filteredItems.map(i => [
        `"${i.name}"`, // Quote to handle commas in names
        i.category,
        i.currentStock,
        i.unit,
        i.costPrice.toFixed(2),
        i.sellingPrice.toFixed(2),
        `"${i.supplier}"`,
        i.lastUpdated || ''
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
        + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `GrillLabs_Inventory_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setToast({ msg: 'Data export downloaded', type: 'success' });
  };

  const handlePrintStockSheet = () => {
    // Generate a clean, high-contrast printable window
    const printWindow = window.open('', '', 'height=800,width=1000');
    if (!printWindow) return;

    const htmlContent = `
        <html>
        <head>
            <title>Stock Take Sheet - Grill Labs</title>
            <style>
                body { font-family: sans-serif; padding: 40px; }
                h1 { margin-bottom: 5px; }
                p { color: #666; font-size: 12px; margin-bottom: 20px; }
                table { w-full; border-collapse: collapse; width: 100%; font-size: 12px; }
                th { text-align: left; border-bottom: 2px solid #000; padding: 8px; text-transform: uppercase; }
                td { border-bottom: 1px solid #ddd; padding: 12px 8px; }
                .check-box { width: 100px; height: 30px; border: 1px solid #000; display: block; }
                .category-header { background: #f0f0f0; font-weight: bold; padding: 10px; }
                @media print { button { display: none; } }
            </style>
        </head>
        <body>
            <h1>Physical Stock Count Sheet</h1>
            <p>Generated: ${new Date().toLocaleString()} | User: ${user?.firstName || 'Staff'}</p>
            <table>
                <thead>
                    <tr>
                        <th>SKU Name</th>
                        <th>Type</th>
                        <th>Current System Stock</th>
                        <th>UOM</th>
                        <th>Actual Count (Write)</th>
                    </tr>
                </thead>
                <tbody>
                    ${filteredItems.map(i => `
                        <tr>
                            <td><b>${i.name}</b><br/><span style="color:#888; font-size:10px">${i.supplier || ''}</span></td>
                            <td>${i.category}</td>
                            <td>${i.currentStock}</td>
                            <td>${i.unit}</td>
                            <td><div class="check-box"></div></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
            <script>
                window.onload = function() { window.print(); }
            </script>
        </body>
        </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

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
        <div className="flex flex-wrap gap-3 w-full md:w-auto">
             {/* View Toggles */}
             <div className="bg-slate-100 p-1 rounded-xl flex">
                 <button onClick={() => setViewMode('grid')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${viewMode === 'grid' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-400'}`}><i className="fas fa-th-large mr-2"></i> Cards</button>
                 <button onClick={() => setViewMode('bulk')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${viewMode === 'bulk' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-400'}`}><i className="fas fa-table mr-2"></i> Bulk</button>
                 <button onClick={() => setViewMode('audit')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${viewMode === 'audit' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-400'}`}><i className="fas fa-history mr-2"></i> Audit Trail</button>
             </div>

             {/* Export & Tools Group */}
             <div className="bg-white border border-slate-200 p-1 rounded-xl flex shadow-sm">
                <button 
                    onClick={handleExportCSV}
                    title="Download Excel/CSV"
                    className="px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all flex items-center gap-2"
                >
                    <i className="fas fa-file-csv"></i> CSV
                </button>
                <div className="w-px bg-slate-200 my-1 mx-1"></div>
                <button 
                    onClick={handlePrintStockSheet}
                    title="Print Stock Taking Sheet"
                    className="px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all flex items-center gap-2"
                >
                    <i className="fas fa-print"></i> Stock Sheet
                </button>
             </div>

            <button 
                onClick={() => setIsCarcassModalOpen(true)} 
                className="bg-slate-900 text-white px-6 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-premium hover:bg-slate-800 hover:-translate-y-1 transition-all flex items-center justify-center gap-2"
            >
                <i className="fas fa-calculator"></i> Carcass Yield
            </button>
            <button 
                onClick={() => setIsModalOpen(true)} 
                className="flex-[2] md:flex-none bg-primary-600 text-white px-8 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-premium hover:bg-primary-700 hover:-translate-y-1 transition-all flex items-center justify-center gap-2"
            >
                <i className="fas fa-plus"></i> New SKU Entry
            </button>
        </div>
      </div>

      {/* Filter Bar (Only show in Grid/Bulk modes) */}
      {viewMode !== 'audit' && (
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
      )}

      {/* --- CONDITIONAL VIEWS --- */}
      
      {viewMode === 'audit' && (
          <div className="bg-white rounded-[3rem] shadow-premium border border-slate-100 overflow-hidden animate-pop">
              <div className="p-8 border-b border-slate-50">
                  <h3 className="text-lg font-black text-slate-900">Forensic Audit Log</h3>
                  <p className="text-xs text-slate-400 font-medium">Tracking all inventory mutations by user and time.</p>
              </div>
              <table className="w-full text-left">
                  <thead>
                      <tr className="bg-slate-50 border-b border-slate-100">
                          <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Timestamp</th>
                          <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">User Identity</th>
                          <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Action</th>
                          <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Asset</th>
                          <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Delta Details</th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                      {logs.map(log => (
                          <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-8 py-4 text-xs font-mono text-slate-500">
                                  {new Date(log.timestamp).toLocaleString()}
                              </td>
                              <td className="px-8 py-4">
                                  <div className="flex items-center gap-2">
                                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] text-white ${log.userRole === 'owner' ? 'bg-purple-600' : 'bg-slate-500'}`}>
                                          {log.userRole?.charAt(0).toUpperCase()}
                                      </div>
                                      <span className="text-xs font-bold text-slate-700">{log.userEmail?.split('@')[0]}</span>
                                  </div>
                              </td>
                              <td className="px-8 py-4">
                                  <span className={`px-2 py-1 rounded text-[9px] font-black uppercase tracking-wide ${log.action === 'create' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
                                      {log.action}
                                  </span>
                              </td>
                              <td className="px-8 py-4 text-xs font-black text-slate-800">
                                  {log.itemName}
                              </td>
                              <td className="px-8 py-4 text-[10px] text-slate-500">
                                  {log.changes ? (
                                      <div className="flex flex-col gap-1">
                                          {Object.keys(log.changes).map(k => (
                                              <span key={k} className="block">
                                                  <span className="font-bold text-slate-700">{k}:</span> {(log.changes as any)[k]?.from} <i className="fas fa-arrow-right text-[8px] mx-1"></i> {(log.changes as any)[k]?.to}
                                              </span>
                                          ))}
                                      </div>
                                  ) : (
                                      <span>{JSON.stringify(log.details)}</span>
                                  )}
                              </td>
                          </tr>
                      ))}
                      {logs.length === 0 && (
                          <tr><td colSpan={5} className="py-10 text-center text-slate-400 text-xs uppercase tracking-widest italic">No audit records found</td></tr>
                      )}
                  </tbody>
              </table>
          </div>
      )}

      {viewMode === 'bulk' && (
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
                                  <p className="text-[10px] text-slate-400 font-bold uppercase">{item.category}</p>
                              </td>
                              <td className="px-8 py-5">
                                  <div className="flex items-center justify-center gap-3">
                                      <input 
                                          type="number" 
                                          defaultValue={item.currentStock}
                                          onFocus={(e) => { e.target.dataset.orig = e.target.value; }}
                                          onBlur={(e) => {
                                              if (!user) return;
                                              const orig = Number(e.target.dataset.orig ?? item.currentStock);
                                              const delta = Number(e.target.value) - orig;
                                              if (!delta || Number.isNaN(delta)) return;
                                              db.adjustStock(item.id, delta, user, 'receive_stock')
                                                  .catch(err => setToast({ msg: err.message, type: 'error' }));
                                          }}
                                          className="w-24 bg-white border border-slate-200 rounded-xl px-3 py-2 text-center font-black text-slate-800 focus:ring-2 focus:ring-primary-500 outline-none"
                                      />
                                      <span className="text-[10px] font-black text-slate-400 uppercase">{item.unit}</span>
                                  </div>
                              </td>
                              <td className="px-8 py-5 text-right">
                                  <div className="flex items-center justify-end gap-2 font-black text-slate-900">
                                      <span className="text-xs text-slate-400">R</span>
                                      <input 
                                          type="number" 
                                          defaultValue={item.sellingPrice}
                                          onBlur={(e) => user && db.updateInventoryWithLog(item.id, { sellingPrice: Number(e.target.value) }, user, 'edit').catch(err => setToast({ msg: err.message, type: 'error' }))}
                                          className="w-24 bg-transparent border-none text-right font-black focus:ring-0 p-0"
                                      />
                                  </div>
                              </td>
                              <td className="px-8 py-5 text-center">
                                  <StockBadge level={item.currentStock} min={item.minStock} />
                              </td>
                          </tr>
                      ))}
                  </tbody>
              </table>
          </div>
      )}

      {viewMode === 'grid' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredItems.map((item) => (
                <div key={item.id} onClick={() => openEdit(item)} className="bg-white rounded-[3rem] shadow-premium border border-slate-100 p-8 flex flex-col hover:shadow-2xl hover:-translate-y-2 transition-all cursor-pointer group relative overflow-hidden">
                    <div className="flex justify-between items-start mb-6 relative z-10">
                        <div className={`w-16 h-16 rounded-[1.5rem] flex items-center justify-center text-2xl shadow-inner group-hover:scale-110 transition-transform ${catalogService.getColorClasses(item.category)}`}>
                            <i className={`fas ${catalogService.getIcon(item.category)}`}></i>
                        </div>
                        <div className="text-right">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Selling Price</p>
                            <p className="text-2xl font-black text-slate-900 tracking-tighter">R{item.sellingPrice.toLocaleString()}</p>
                        </div>
                    </div>
                    
                    <div className="flex-1 mb-8 relative z-10">
                        <p className="text-[10px] font-black text-primary-600 uppercase tracking-widest mb-2">{item.category}</p>
                        <h3 className="text-xl font-black text-slate-900 leading-tight group-hover:text-primary-600 transition-colors">{item.name}</h3>
                    </div>

                    {/* VISUAL STOCK LEVEL BAR */}
                    <div className="mb-6 relative z-10">
                         <div className="flex justify-between text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                             <span>Stock Saturation</span>
                             <span>{Math.round((item.currentStock / (item.maxStock || item.minStock * 5 || 100)) * 100)}%</span>
                         </div>
                         <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                             <div 
                                className={`h-full rounded-full transition-all duration-500 ${item.currentStock <= item.minStock ? 'bg-red-500' : item.currentStock > (item.maxStock || 100) * 0.8 ? 'bg-green-500' : 'bg-amber-500'}`}
                                style={{ width: `${Math.min((item.currentStock / (item.maxStock || item.minStock * 5 || 100)) * 100, 100)}%` }}
                             ></div>
                         </div>
                    </div>

                    <div className="pt-6 border-t border-slate-50 flex justify-between items-end relative z-10">
                        <div>
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Available Assets</p>
                            <div className="flex items-baseline gap-1.5">
                                <span className={`text-2xl font-black tracking-tighter ${item.currentStock <= item.minStock ? 'text-red-500' : 'text-slate-800'}`}>
                                    {item.currentStock.toFixed(2)}
                                </span>
                                <span className="text-[10px] font-black text-slate-400 uppercase">{item.unit || 'kg'}</span>
                            </div>
                        </div>
                        <StockBadge level={item.currentStock} min={item.minStock} />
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

      {/* Carcass Yield Modal */}
      {isCarcassModalOpen && (
          <CarcassBreakdown 
              selectedButcheryId={selectedButcheryId} 
              onClose={() => setIsCarcassModalOpen(false)} 
              onSuccess={() => {
                  // Refresh inventory
                  setItems(db.getInventory(selectedButcheryId));
              }} 
          />
      )}

      {/* Wastage Modal */}
      {isWastageModalOpen && selectedItem && (
          <div className="fixed inset-0 z-[110] bg-slate-950/80 backdrop-blur-2xl flex items-center justify-center p-6 animate-[fadeIn_0.3s]">
              <div className="bg-white rounded-[3rem] p-10 max-w-md w-full shadow-2xl animate-pop relative">
                  <div className="flex justify-between items-center mb-8">
                      <div>
                          <h3 className="text-2xl font-black text-slate-900 tracking-tight">Log Wastage</h3>
                          <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">{selectedItem.name}</p>
                      </div>
                      <button onClick={() => setIsWastageModalOpen(false)} className="w-10 h-10 rounded-full bg-slate-50 text-slate-400 hover:text-slate-950 transition-colors flex items-center justify-center"><i className="fas fa-times"></i></button>
                  </div>
                  
                  <form onSubmit={handleLogWastage} className="space-y-6">
                      <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Quantity Lost ({selectedItem.unit})</label>
                          <input 
                              name="quantity" type="number" step="0.001" required max={selectedItem.currentStock}
                              className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-orange-500 font-black text-xl text-slate-800" 
                              placeholder={`Max: ${selectedItem.currentStock}`}
                          />
                      </div>
                      <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Reason</label>
                          <select name="reason" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-orange-500 font-black text-slate-700">
                              <option value="expired">Expired / Spoiled</option>
                              <option value="damaged">Damaged</option>
                              <option value="theft">Theft</option>
                              <option value="other">Other</option>
                          </select>
                      </div>
                      <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Additional Notes</label>
                          <textarea 
                              name="notes" rows={3}
                              className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-orange-500 font-bold text-slate-600" 
                              placeholder="Optional details..."
                          ></textarea>
                      </div>
                      <div className="pt-4 flex gap-4">
                          <button type="button" onClick={() => setIsWastageModalOpen(false)} className="flex-1 py-4 font-black text-slate-400 hover:text-slate-950 transition-colors uppercase text-xs tracking-widest bg-slate-50 rounded-2xl">Cancel</button>
                          <button type="submit" disabled={isSubmitting} className="flex-1 bg-orange-500 text-white py-4 rounded-2xl font-black shadow-lg hover:bg-orange-600 transition-all uppercase tracking-widest text-xs">
                              {isSubmitting ? 'Logging...' : 'Confirm Loss'}
                          </button>
                      </div>
                  </form>
              </div>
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
                                                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl ${catalogService.getColorClasses(item.category)}`}>
                                                      <i className={`fas ${catalogService.getIcon(item.category)}`}></i>
                                                  </div>
                                                  <div className="text-left">
                                                      <p className="font-black text-slate-900 text-sm">{item.name}</p>
                                                      <p className="text-[10px] text-slate-400 font-bold uppercase">{item.category} &bull; {item.unit}</p>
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
                                        <option value="pack">Pack</option>
                                  </select>
                              </div>
                          </div>

                          {/* CTO UPDATE: Added Max Stock Level for better bar visualization */}
                          <div className="grid grid-cols-3 gap-4">
                              <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-3 ml-1">Current</label><input name="stock" type="number" step="0.001" required defaultValue={selectedItem?.currentStock || 0} className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800" /></div>
                              <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-3 ml-1">Min Alert</label><input name="min" type="number" step="0.01" defaultValue={selectedItem?.minStock || 5} required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800" /></div>
                              <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-3 ml-1">Max Cap</label><input name="max" type="number" step="0.01" defaultValue={selectedItem?.maxStock || 100} required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-800" /></div>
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
                             <input name="supplier" defaultValue={selectedItem?.supplier} className="w-full bg-white border border-slate-200 rounded-xl px-5 py-3 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-slate-600" placeholder="e.g. Highveld Meats..." />
                          </div>
                      </div>
                  </div>
                  
                  <div className="pt-10 flex gap-6 shrink-0 justify-between">
                    {selectedItem && (
                        <div className="flex gap-2">
                            <button 
                                type="button" 
                                onClick={() => setIsWastageModalOpen(true)}
                                className="px-6 py-5 font-black text-orange-500 hover:text-orange-600 hover:bg-orange-50 rounded-[2rem] transition-colors uppercase text-xs tracking-widest"
                            >
                                <i className="fas fa-trash-alt mr-2"></i> Log Wastage
                            </button>
                            <button 
                                type="button" 
                                onClick={handleDeleteItem}
                                className="px-6 py-5 font-black text-red-400 hover:text-red-600 hover:bg-red-50 rounded-[2rem] transition-colors uppercase text-xs tracking-widest"
                            >
                                <i className="fas fa-times mr-2"></i> Delete
                            </button>
                        </div>
                    )}
                    <div className="flex gap-6 flex-1 justify-end">
                        <button type="button" onClick={closeModal} className="px-10 py-5 font-black text-slate-400 hover:text-slate-950 transition-colors uppercase text-xs tracking-widest">Abort</button>
                        <button 
                            type="submit" 
                            disabled={isSubmitting} 
                            className="bg-slate-950 text-white px-10 py-5 rounded-[2rem] font-black shadow-premium hover:bg-primary-600 transition-all uppercase tracking-widest text-xs flex items-center justify-center gap-3"
                        >
                            {isSubmitting ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-cloud-upload-alt"></i>}
                            {selectedItem ? 'Update Asset Ledger' : 'Commit New Asset'}
                        </button>
                    </div>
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