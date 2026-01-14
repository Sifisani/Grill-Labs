
import React, { useState, useEffect, useContext, useMemo, useRef } from 'react';
import { db } from '../services/db';
import { InventoryItem, InventoryLog, Butchery, Business, InventoryBatch } from '../types';
import { Toast } from '../components/Toast';
import { AuthContext } from '../services/AuthContext';

// CTO: Master Product Catalog - Optimized for Local Butchery Preferences (Types vs Cuts)
const PRODUCT_CATALOG = [
  // --- MEAT TYPES (For owners who list by category) ---
  { name: 'Beef (General)', type: 'Beef', uom: 'kg', img: 'https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&q=80&w=400' },
  { name: 'Pork (General)', type: 'Pork', uom: 'kg', img: 'https://images.unsplash.com/photo-1602491950780-1c50110fed71?auto=format&fit=crop&q=80&w=400' },
  { name: 'Mutton (General)', type: 'Mutton', uom: 'kg', img: 'https://images.unsplash.com/photo-1602491673980-73aa38de027a?auto=format&fit=crop&q=80&w=400' },
  { name: 'Chicken (General)', type: 'Chicken', uom: 'kg', img: 'https://images.unsplash.com/photo-1606728035253-49e8a23146de?auto=format&fit=crop&q=80&w=400' },
  { name: 'Boerewors (General)', type: 'Sausages', uom: 'kg', img: 'https://images.unsplash.com/photo-1614708709506-6502264e1011?auto=format&fit=crop&q=80&w=400' },
  { name: 'Sausages (Assorted)', type: 'Sausages', uom: 'kg', img: 'https://images.unsplash.com/photo-1547050605-2f2238059883?auto=format&fit=crop&q=80&w=400' },

  // --- SPECIFIC MEAT CUTS (BEEF) ---
  { name: 'T-Bone Steak', type: 'Beef', uom: 'kg', img: 'https://images.unsplash.com/photo-1603048588665-791ca8aea617?auto=format&fit=crop&q=80&w=400' },
  { name: 'Beef Ribs', type: 'Beef', uom: 'kg', img: 'https://images.unsplash.com/photo-1544077960-604201fe74bc?auto=format&fit=crop&q=80&w=400' },
  { name: 'Oxtail', type: 'Offal', uom: 'kg', img: 'https://images.unsplash.com/photo-1516467508483-a7212febe31a?auto=format&fit=crop&q=80&w=400' },
  { name: 'Ox Liver', type: 'Offal', uom: 'kg', img: 'https://images.unsplash.com/photo-1628268909376-e8c44bb3153f?auto=format&fit=crop&q=80&w=400' },
  { name: 'Ox Heart', type: 'Offal', uom: 'kg', img: 'https://images.unsplash.com/photo-1588168333986-5078d3ae3976?auto=format&fit=crop&q=80&w=400' },
  { name: 'Ox Tongue', type: 'Offal', uom: 'kg', img: 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&q=80&w=400' },

  // --- SPECIFIC MEAT CUTS (PORK) ---
  { name: 'Pork Belly', type: 'Pork', uom: 'kg', img: 'https://images.unsplash.com/photo-1628268909376-e8c44bb3153f?auto=format&fit=crop&q=80&w=400' },
  { name: 'Pork Chops', type: 'Pork', uom: 'kg', img: 'https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&q=80&w=400' },
  { name: 'Pork Rashers', type: 'Pork', uom: 'kg', img: 'https://images.unsplash.com/photo-1602491950780-1c50110fed71?auto=format&fit=crop&q=80&w=400' },

  // --- SPECIFIC MEAT CUTS (CHICKEN) ---
  { name: 'Chicken Livers', type: 'Chicken', uom: 'kg', img: 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&q=80&w=400' },
  { name: 'Chicken Gizzards', type: 'Chicken', uom: 'kg', img: 'https://images.unsplash.com/photo-1588168333986-5078d3ae3976?auto=format&fit=crop&q=80&w=400' },
  
  // --- GROCERIES & DRINKS ---
  { name: 'Coca Cola 2L', type: 'Drinks', uom: 'unit', img: 'https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&fit=crop&q=80&w=400' },
  { name: 'Coca Cola 330ml', type: 'Drinks', uom: 'unit', img: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&q=80&w=400' },
  { name: 'Hardwood Charcoal 5kg', type: 'Charcoal', uom: 'unit', img: 'https://images.unsplash.com/photo-1599666505327-7758b44a9985?auto=format&fit=crop&q=80&w=400' }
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
  const [toast, setToast] = useState<{ msg: string, type: 'success' | 'error' | 'warning' } | null>(null);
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
    if (initialFilters?.lowStockOnly) {
      setShowLowStockOnly(true);
    }
  }, [initialFilters]);

  useEffect(() => {
    const load = () => {
      setItems(db.getInventory(selectedButcheryId));
      if (activeTab === 'history') {
          setLogs(db.getInventoryLogs(selectedButcheryId));
      }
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
      const isMeat = !isGrocery;
      const matchesTab = activeTab === 'meat' ? isMeat : isGrocery;
      const matchesSearch = 
          item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
          item.type.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesLowStock = showLowStockOnly ? item.currentStockLevel <= item.minStockLevel : true;
      return matchesTab && matchesSearch && matchesLowStock;
    });
  }, [items, activeTab, searchQuery, showLowStockOnly]);

  const totalStockValue = items.reduce((sum, item) => sum + (item.currentStockLevel * item.costPrice), 0);

  const catalogSuggestions = useMemo(() => {
      if (!skuSearch.trim()) return [];
      const query = skuSearch.toLowerCase();
      return PRODUCT_CATALOG.filter(item => 
        item.name.toLowerCase().includes(query) || 
        item.type.toLowerCase().includes(query)
      ).slice(0, 6);
  }, [skuSearch]);

  const selectCatalogItem = (item: any) => {
      setSelectedCatalogItem(item);
      setSkuSearch(item.name);
      setShowCatalogDropdown(false);
  };

  const handleDownloadPDF = () => {
    const butchery = db.getButcheryById(selectedButcheryId);
    const business = db.getBusinessById(butchery?.businessId || '');
    const timestamp = new Date().toLocaleString();
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Inventory Valuation Report - ${butchery?.name}</title>
          <style>
            body { font-family: 'Inter', system-ui, sans-serif; padding: 40px; color: #1e293b; line-height: 1.5; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 30px; }
            .logo-area { font-family: 'Lobster', cursive; font-size: 24px; color: #ea580c; }
            .title { font-size: 28px; font-weight: 800; color: #0f172a; margin: 0; }
            .meta { font-size: 12px; color: #64748b; margin-top: 5px; }
            .summary-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 40px; }
            .card { background: #f8fafc; padding: 20px; border-radius: 12px; border: 1px solid #f1f5f9; }
            .card-label { font-size: 10px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; }
            .card-value { font-size: 20px; font-weight: 800; color: #0f172a; margin-top: 5px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th { text-align: left; background: #f1f5f9; padding: 12px; font-size: 11px; text-transform: uppercase; color: #475569; font-weight: 700; }
            td { padding: 12px; font-size: 13px; border-bottom: 1px solid #f1f5f9; }
            .stock-low { color: #dc2626; font-weight: 700; }
            .footer { margin-top: 50px; text-align: center; font-size: 10px; color: #cbd5e1; border-top: 1px solid #f1f5f9; padding-top: 20px; }
            @media print { .no-print { display: none; } }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">Inventory Valuation</h1>
              <div class="meta">
                ${business?.name} - ${butchery?.name} Branch<br/>
                Report Date: ${timestamp}
              </div>
            </div>
            <div class="logo-area">Grill Labs</div>
          </div>

          <div class="summary-cards">
            <div class="card">
              <div class="card-label">Total Asset Value</div>
              <div class="card-value">R${totalStockValue.toLocaleString(undefined, {minimumFractionDigits: 2})}</div>
            </div>
            <div class="card">
              <div class="card-label">Item Categories</div>
              <div class="card-value">${items.length} Unique SKUs</div>
            </div>
            <div class="card">
              <div class="card-label">Valuation Method</div>
              <div class="card-value">${costingMethod}</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Item Description</th>
                <th>Category</th>
                <th style="text-align:right">Stock Level</th>
                <th style="text-align:right">Unit Cost</th>
                <th style="text-align:right">Total Value</th>
              </tr>
            </thead>
            <tbody>
              ${items.map(i => `
                <tr>
                  <td style="font-weight:600">${i.name}</td>
                  <td>${i.type}</td>
                  <td style="text-align:right" class="${i.currentStockLevel <= i.minStockLevel ? 'stock-low' : ''}">
                    ${i.currentStockLevel.toFixed(3)} ${i.unitOfMeasure === 'unit' ? 'ea' : 'kg'}
                  </td>
                  <td style="text-align:right">R${i.costPrice.toFixed(2)}</td>
                  <td style="text-align:right; font-weight:700">R${(i.currentStockLevel * i.costPrice).toFixed(2)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="footer">
            Generated by Grill Labs Precision Platform • Certified System Record • Page 1 of 1
          </div>

          <script>window.onload = () => { window.print(); window.close(); }</script>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    setToast({ msg: 'Valuation PDF generated', type: 'success' });
  };

  const handleDownloadCSV = () => {
      const csvContent = db.exportInventoryToCSV(selectedButcheryId);
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `inventory_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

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
      if (isNaN(qty) || qty <= 0) {
          setToast({ msg: 'Invalid quantity', type: 'error' });
          return;
      }
      try {
        await db.receiveStock(receivingItem.id, qty, cost, user, receiveSupplier);
        setIsReceiveStockOpen(false);
        setToast({ msg: 'Stock received successfully', type: 'success' });
      } catch (err: any) {
        setToast({ msg: 'Failed to receive stock: ' + (err.message || 'Check connection'), type: 'error' });
      }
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
        await db.updateInventoryItem(id, {
        maxStockLevel: Number(editMax),
        pricePerUnit: Number(editPrice),
        costPrice: Number(editCost)
        }, user); 
        setEditingId(null);
        setToast({ msg: 'Item settings updated', type: 'success' });
    } catch (err: any) {
        setToast({ msg: 'Update failed: ' + err.message, type: 'error' });
    }
  };

  const handleAddItem = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return; 

    // FIX: Verify Branch Selection before trying to write
    if (!selectedButcheryId || selectedButcheryId === '') {
        setToast({ msg: 'No branch selected. Please select a branch in the header.', type: 'warning' });
        return;
    }

    // FIX: Verify SKU description is not empty
    if (!skuSearch.trim()) {
        setToast({ msg: 'Please enter a product description or SKU.', type: 'warning' });
        return;
    }

    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    const catalogItem = PRODUCT_CATALOG.find(i => i.name === skuSearch);
    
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
        setToast({ msg: 'Item added successfully', type: 'success' });
    } catch (err: any) {
        console.error("[CTO Diagnostic] Inventory Add Failed:", err);
        setToast({ msg: 'System Error: ' + (err.message || 'Access Denied'), type: 'error' });
    } finally {
        setIsSubmitting(false);
    }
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
            <button 
                onClick={handleDownloadCSV}
                className="bg-white border border-slate-200 text-slate-600 px-5 py-2.5 rounded-xl font-black text-xs shadow-sm hover:bg-slate-50 transition-all flex items-center gap-2"
            >
                <i className="fas fa-file-csv"></i> EXPORT CSV
            </button>
            <button 
                onClick={handleDownloadPDF}
                className="bg-slate-900 text-white px-5 py-2.5 rounded-xl font-black text-xs shadow-premium hover:bg-slate-800 transition-all flex items-center gap-2"
            >
                <i className="fas fa-file-pdf text-red-400"></i> VALUATION PDF
            </button>
            {canEdit && (
                <button 
                    onClick={() => { setIsModalOpen(true); setAddItemCategory(activeTab === 'history' ? 'meat' : activeTab); }}
                    className="bg-primary-600 text-white px-6 py-2.5 rounded-xl font-black text-xs shadow-premium hover:bg-primary-700 transition-all flex items-center gap-2"
                >
                    <i className="fas fa-plus"></i> ADD NEW ITEM
                </button>
            )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
         <div className="bg-white p-6 rounded-[2rem] shadow-premium border border-slate-100 relative overflow-hidden group">
            <div className="absolute -right-6 -top-6 w-24 h-24 bg-primary-500/5 rounded-full group-hover:scale-125 transition-transform duration-700"></div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Valuation</p>
            <p className="text-3xl font-black text-slate-900">R{totalStockValue.toLocaleString()}</p>
            <p className="text-[10px] text-primary-600 font-bold mt-2 uppercase tracking-wide">Live Asset Value</p>
         </div>
         <div className="bg-white p-6 rounded-[2rem] shadow-premium border border-slate-100 relative overflow-hidden group">
            <div className="absolute -right-6 -top-6 w-24 h-24 bg-blue-500/5 rounded-full group-hover:scale-125 transition-transform duration-700"></div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Stock Health</p>
            <p className="text-3xl font-black text-slate-900">{items.filter(i => i.currentStockLevel > i.minStockLevel).length} / {items.length}</p>
            <p className="text-[10px] text-blue-600 font-bold mt-2 uppercase tracking-wide">Items Optimal</p>
         </div>
         <div className="bg-white p-6 rounded-[2rem] shadow-premium border border-slate-100 relative overflow-hidden group">
            <div className="absolute -right-6 -top-6 w-24 h-24 bg-red-500/5 rounded-full group-hover:scale-125 transition-transform duration-700"></div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Critical Alerts</p>
            <p className="text-3xl font-black text-red-500">{items.filter(i => i.currentStockLevel <= i.minStockLevel).length}</p>
            <p className="text-[10px] text-red-600 font-bold mt-2 uppercase tracking-wide">Replenishment Needed</p>
         </div>
      </div>

      <div className="bg-white p-4 rounded-[2rem] shadow-premium border border-slate-100 flex flex-col md:flex-row justify-between items-center gap-4">
         <div className="flex bg-slate-100 p-1.5 rounded-2xl w-full md:w-auto">
            <button onClick={() => setActiveTab('meat')} className={`flex-1 md:flex-none px-8 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'meat' ? 'bg-white text-primary-600 shadow-sm' : 'text-slate-500'}`}>Meat Cuts</button>
            <button onClick={() => setActiveTab('grocery')} className={`flex-1 md:flex-none px-8 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'grocery' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}>Groceries</button>
            <button onClick={() => setActiveTab('history')} className={`flex-1 md:flex-none px-8 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'history' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>History</button>
         </div>
         <div className="flex items-center gap-4 w-full md:w-auto">
             <label className="flex items-center gap-3 cursor-pointer group">
                 <input type="checkbox" checked={showLowStockOnly} onChange={(e) => setShowLowStockOnly(e.target.checked)} className="w-5 h-5 rounded-lg text-primary-600 focus:ring-primary-500 transition-all cursor-pointer" />
                 <span className="text-xs font-black text-slate-500 group-hover:text-slate-900 transition-colors uppercase tracking-widest">Alerts Only</span>
             </label>
             <div className="relative flex-1 md:w-72">
                <input 
                    type="text" 
                    placeholder="Search SKU or type..." 
                    value={searchQuery} 
                    onChange={(e) => setSearchQuery(e.target.value)} 
                    className="w-full pl-12 pr-6 py-3 bg-slate-50 border-none rounded-[1.25rem] focus:ring-2 focus:ring-primary-500 outline-none text-sm font-bold text-slate-800" 
                />
                <i className="fas fa-search text-slate-300 absolute left-5 top-1/2 -translate-y-1/2"></i>
             </div>
         </div>
      </div>

      {activeTab === 'history' ? (
          <div className="bg-white rounded-[2.5rem] shadow-premium border border-slate-100 overflow-hidden">
             <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-100">
                    <tr>
                        <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Time</th>
                        <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Action</th>
                        <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Authorized User</th>
                        <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Event Detail</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                    {logs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-8 py-6">
                                <p className="text-xs font-bold text-slate-800">{new Date(log.timestamp).toLocaleDateString()}</p>
                                <p className="text-[10px] text-slate-400 font-medium">{new Date(log.timestamp).toLocaleTimeString()}</p>
                            </td>
                            <td className="px-8 py-6">
                                <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${
                                    log.action === 'create' ? 'bg-green-100 text-green-700' :
                                    log.action === 'receive_stock' ? 'bg-blue-100 text-blue-700' :
                                    log.action === 'delete' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'
                                }`}>{log.action.replace('_', ' ')}</span>
                            </td>
                            <td className="px-8 py-6">
                                <div className="flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-black text-slate-400 uppercase">{log.userRole.charAt(0)}</div>
                                    <span className="text-xs font-bold text-slate-600">{log.userEmail}</span>
                                </div>
                            </td>
                            <td className="px-8 py-6">
                                <p className="text-xs font-black text-slate-900">{log.itemName}</p>
                                <p className="text-[10px] text-slate-400 mt-1 font-medium italic">System event #IDX-{log.id.slice(-4).toUpperCase()}</p>
                            </td>
                        </tr>
                    ))}
                </tbody>
             </table>
          </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredItems.map((item, idx) => {
              const isEditing = editingId === item.id;
              const isLow = item.currentStockLevel <= item.minStockLevel;
              const capacity = item.maxStockLevel || (item.minStockLevel * 5);
              const stockPercentage = Math.min(100, (item.currentStockLevel / capacity) * 100);
              
              return (
                <div key={item.id} className={`bg-white rounded-[2.5rem] shadow-premium border p-6 flex flex-col sm:flex-row gap-6 group animate-slide-up transition-all ${isLow ? 'border-red-100' : 'border-slate-100'}`} style={{ animationDelay: `${idx * 40}ms` }}>
                    <div className="w-full sm:w-24 h-24 rounded-3xl bg-slate-50 overflow-hidden relative shrink-0 border border-slate-100 flex items-center justify-center">
                        {item.imageUrl ? (
                            <img src={item.imageUrl} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" alt="" />
                        ) : (
                            <div className="w-full h-full bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col items-center justify-center p-4">
                                <div className="w-10 h-10 flex items-center justify-center grayscale opacity-30">
                                    <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <text x="50" y="70" textAnchor="middle" fontFamily="'Lobster', cursive" fontSize="70">
                                            <tspan fill="#F97316">G</tspan><tspan fill="#3B82F6" dx="-5">L</tspan>
                                        </text>
                                    </svg>
                                </div>
                            </div>
                        )}
                        {isLow && <div className="absolute inset-0 bg-red-500/10 animate-pulse"></div>}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start mb-3">
                            <div>
                                <p className="text-[9px] font-black text-primary-600 uppercase tracking-widest mb-1">{item.type}</p>
                                <h3 className="text-lg font-black text-slate-900 truncate pr-4">{item.name}</h3>
                            </div>
                            {item.batches && item.batches.length > 0 && (
                                <button 
                                    onClick={() => setViewingBatchesItem(item)}
                                    className="w-8 h-8 rounded-full bg-slate-50 text-slate-400 hover:bg-slate-900 hover:text-white transition-all flex items-center justify-center shadow-sm"
                                    title="Audit Batches"
                                >
                                    <i className="fas fa-layer-group text-[10px]"></i>
                                </button>
                            )}
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                                    <span className={isLow ? 'text-red-500' : 'text-slate-400'}>Physical Stock: {item.currentStockLevel.toFixed(3)} {item.unitOfMeasure === 'unit' ? 'ea' : 'kg'}</span>
                                    <span className="text-slate-400">Cap: {capacity}{item.unitOfMeasure === 'unit' ? '' : 'kg'}</span>
                                </div>
                                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                    <div 
                                        className={`h-full transition-all duration-1000 ${isLow ? 'bg-red-500' : stockPercentage < 40 ? 'bg-orange-400' : 'bg-green-500'}`}
                                        style={{ width: `${stockPercentage}%` }}
                                    ></div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-slate-50 p-3 rounded-2xl">
                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Unit Cost</p>
                                    {isEditing ? <input type="number" step="0.01" className="w-full bg-white border border-slate-200 rounded-lg text-xs font-bold px-2 py-1" value={editCost} onChange={e => setEditCost(e.target.value)} /> : <p className="text-xs font-black text-slate-700">R{item.costPrice.toFixed(2)}</p>}
                                </div>
                                <div className="bg-slate-50 p-3 rounded-2xl">
                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Selling Price</p>
                                    {isEditing ? <input type="number" step="0.01" className="w-full bg-white border border-slate-200 rounded-lg text-xs font-bold px-2 py-1" value={editPrice} onChange={e => setEditPrice(e.target.value)} /> : <p className="text-xs font-black text-primary-600">R{item.pricePerUnit.toFixed(2)}</p>}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col gap-2 justify-center sm:w-32">
                        {isEditing ? (
                            <>
                                <button onClick={() => saveEdit(item.id)} className="w-full bg-green-600 text-white py-2 rounded-xl text-[10px] font-black uppercase shadow-lg">Save</button>
                                <button onClick={() => setEditingId(null)} className="w-full bg-slate-100 text-slate-500 py-2 rounded-xl text-[10px] font-black uppercase">Cancel</button>
                            </>
                        ) : (
                            <>
                                <button onClick={() => openReceiveStock(item)} className="w-full bg-primary-600 text-white py-2.5 rounded-xl text-[10px] font-black uppercase shadow-premium group-hover:scale-[1.02] transition-transform">RECEIVE</button>
                                {canEdit && <button onClick={() => startEdit(item)} className="w-full border border-slate-200 text-slate-400 py-2.5 rounded-xl text-[10px] font-black uppercase hover:bg-slate-50 transition-colors">EDIT SKU</button>}
                            </>
                        )}
                    </div>
                </div>
              );
          })}
        </div>
      )}

      {/* Batch Explorer Modal */}
      {viewingBatchesItem && (
          <div className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-md flex items-center justify-center p-6 animate-[fadeIn_0.2s]">
              <div className="bg-white rounded-[3rem] p-10 max-w-2xl w-full shadow-2xl animate-pop max-h-[80vh] flex flex-col">
                  <div className="flex justify-between items-start mb-8">
                      <div>
                          <h3 className="text-2xl font-black text-slate-900">Batch Audit: {viewingBatchesItem.name}</h3>
                          <p className="text-slate-400 text-sm font-medium uppercase tracking-widest mt-1">Costing Logic: {costingMethod}</p>
                      </div>
                      <button onClick={() => setViewingBatchesItem(null)} className="text-slate-300 hover:text-slate-900 transition-colors"><i className="fas fa-times text-xl"></i></button>
                  </div>
                  
                  <div className="flex-1 overflow-y-auto pr-2 space-y-4">
                      {viewingBatchesItem.batches?.map((batch, i) => (
                          <div key={batch.id} className="p-5 bg-slate-50 border border-slate-100 rounded-[2rem] flex items-center justify-between relative group">
                              <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-12 bg-blue-500 rounded-r-full"></div>
                              <div>
                                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Received {new Date(batch.dateAdded).toLocaleDateString()}</p>
                                  <p className="text-sm font-black text-slate-800 mt-1">{batch.quantity.toFixed(3)} {viewingBatchesItem.unitOfMeasure === 'unit' ? 'ea' : 'kg'} Remaining</p>
                                  <p className="text-xs text-slate-500 font-medium">Supplier: {batch.supplier || 'N/A'}</p>
                              </div>
                              <div className="text-right">
                                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Purchase Cost</p>
                                  <p className="text-xl font-black text-blue-600">R{batch.costPrice.toFixed(2)}</p>
                                  <p className="text-[10px] text-slate-400 font-bold uppercase">per {viewingBatchesItem.unitOfMeasure === 'unit' ? 'unit' : 'kg'}</p>
                              </div>
                          </div>
                      ))}
                  </div>
                  
                  <div className="mt-8 pt-8 border-t border-slate-100 flex justify-between items-center">
                      <span className="text-xs font-black text-slate-400 uppercase">Total Batches: {viewingBatchesItem.batches?.length || 0}</span>
                      <button onClick={() => setViewingBatchesItem(null)} className="bg-slate-900 text-white px-10 py-4 rounded-2xl font-black text-xs shadow-premium">CLOSE EXPLORER</button>
                  </div>
              </div>
          </div>
      )}

      {/* Receive Stock Modal */}
      {isReceiveStockOpen && receivingItem && (
          <div className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-md flex items-center justify-center p-6 animate-[fadeIn_0.2s]">
              <div className="bg-white rounded-[3rem] p-10 max-w-md w-full shadow-2xl animate-pop">
                  <div className="flex justify-between items-center mb-8">
                      <h3 className="text-2xl font-black text-slate-900">Restock Cut</h3>
                      <button onClick={() => setIsReceiveStockOpen(false)} className="text-slate-400 hover:text-slate-900"><i className="fas fa-times text-xl"></i></button>
                  </div>
                  
                  <form onSubmit={confirmReceiveStock} className="space-y-6">
                      <div className="bg-slate-50 p-4 rounded-2xl mb-2 flex items-center gap-4">
                          <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center text-primary-600 shadow-sm"><i className="fas fa-balance-scale"></i></div>
                          <div>
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Receiving Target</p>
                              <p className="text-sm font-black text-slate-800">{receivingItem.name}</p>
                          </div>
                      </div>

                      <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Quantity to Add ({receivingItem.unitOfMeasure === 'unit' ? 'Units' : 'kg'})</label>
                          <input type="number" step="0.001" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-slate-800" value={receiveQty} onChange={e => setReceiveQty(e.target.value)} autoFocus />
                      </div>
                      <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Invoice Cost Per Unit</label>
                          <input type="number" step="0.01" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-slate-800" value={receiveCost} onChange={e => setReceiveCost(e.target.value)} />
                      </div>
                      <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Supplier Reference</label>
                          <input type="text" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-slate-800" value={receiveSupplier} onChange={e => setReceiveSupplier(e.target.value)} placeholder="e.g. INV-10029" />
                      </div>
                      
                      <button type="submit" className="w-full bg-primary-600 text-white py-5 rounded-[1.5rem] font-black shadow-premium hover:bg-primary-700 transition-all transform active:scale-95">CONFIRM RECEIPT</button>
                  </form>
              </div>
          </div>
      )}

      {/* Add Inventory Modal (Advanced) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-md flex items-center justify-center p-6 animate-[fadeIn_0.2s]">
          <div className="bg-white rounded-[3rem] p-10 max-w-2xl w-full shadow-2xl animate-pop max-h-[90vh] flex flex-col relative overflow-visible">
            <div className="flex justify-between items-center mb-8">
              <h3 className="text-2xl font-black text-slate-900">New Inventory Entry</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-900"><i className="fas fa-times text-xl"></i></button>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-2 overflow-visible">
                <div className="flex bg-slate-100 p-1.5 rounded-2xl mb-8">
                    <button type="button" onClick={() => setAddItemCategory('meat')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase transition-all ${addItemCategory === 'meat' ? 'bg-white text-primary-600 shadow-sm' : 'text-slate-500'}`}>Meat Catalog</button>
                    <button type="button" onClick={() => setAddItemCategory('grocery')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase transition-all ${addItemCategory === 'grocery' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}>Grocery Catalog</button>
                </div>

                <form onSubmit={handleAddItem} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 overflow-visible">
                      <div className="md:col-span-2 relative" ref={dropdownRef}>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">SKU Description (Search Catalog)</label>
                          <div className="relative">
                            <input 
                                required 
                                className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" 
                                placeholder="e.g. T-Bone Steak, Ox Liver, Pork Rashers..." 
                                value={skuSearch}
                                onChange={e => { setSkuSearch(e.target.value); setShowCatalogDropdown(true); }}
                                onFocus={() => setShowCatalogDropdown(true)}
                            />
                            {skuSearch && !PRODUCT_CATALOG.some(i => i.name === skuSearch) && (
                                <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                                    <span className="text-[8px] font-black text-primary-600 uppercase bg-primary-50 px-2 py-1 rounded-lg">New Custom SKU</span>
                                </div>
                            )}
                          </div>

                          {/* Catalog Dropdown */}
                          {showCatalogDropdown && catalogSuggestions.length > 0 && (
                              <div className="absolute z-[110] left-0 right-0 top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden animate-pop">
                                  {catalogSuggestions.map((s, idx) => (
                                      <button 
                                        key={idx}
                                        type="button"
                                        onClick={() => selectCatalogItem(s)}
                                        className="w-full flex items-center gap-4 p-4 hover:bg-slate-50 transition-colors text-left border-b border-slate-50 last:border-0"
                                      >
                                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                                              <img src={s.img} className="w-full h-full object-cover" alt="" />
                                          </div>
                                          <div>
                                              <p className="font-black text-slate-900 text-sm">{s.name}</p>
                                              <div className="flex gap-2 items-center">
                                                  <span className="text-[9px] font-bold text-primary-600 uppercase tracking-widest">{s.type}</span>
                                                  <span className="text-slate-300">•</span>
                                                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{s.uom}</span>
                                              </div>
                                          </div>
                                          <i className="fas fa-plus-circle ml-auto text-slate-200"></i>
                                      </button>
                                  ))}
                              </div>
                          )}
                      </div>

                      {!selectedCatalogItem && (
                          <div>
                              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Manual Category</label>
                              <select name="type" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold">
                                {(addItemCategory === 'meat' ? BUTCHERY_CUTS : GROCERY_TYPES).map(t => <option key={t} value={t}>{t}</option>)}
                              </select>
                          </div>
                      )}

                      {selectedCatalogItem && (
                          <div className="md:col-span-2 bg-primary-50 p-4 rounded-2xl flex items-center gap-4 border border-primary-100">
                               <div className="w-12 h-12 rounded-xl overflow-hidden shadow-sm">
                                   <img src={selectedCatalogItem.img} className="w-full h-full object-cover" alt="" />
                               </div>
                               <div>
                                   <p className="text-[9px] font-black text-primary-600 uppercase tracking-widest">Catalog Preset Detected</p>
                                   <p className="text-sm font-bold text-slate-700">Auto-assigned Category: <span className="text-slate-900 font-black">{selectedCatalogItem.type}</span> | UOM: <span className="text-slate-900 font-black">{selectedCatalogItem.uom}</span></p>
                               </div>
                               <button type="button" onClick={() => { setSelectedCatalogItem(null); setSkuSearch(''); }} className="ml-auto text-primary-400 hover:text-primary-600"><i className="fas fa-undo"></i></button>
                          </div>
                      )}

                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Current Stock ({selectedCatalogItem ? selectedCatalogItem.uom : (addItemCategory === 'meat' ? 'kg' : 'ea')})</label>
                        <input name="stock" type="number" step="0.001" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Low Stock Trigger</label>
                        <input name="min" type="number" step="0.01" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Max Capacity</label>
                        <input name="max" type="number" step="0.01" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Initial Unit Cost</label>
                        <input name="cost" type="number" step="0.01" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Default Selling Price</label>
                        <input name="price" type="number" step="0.01" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Initial Supplier</label>
                        <input name="supplier" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" />
                      </div>
                  </div>
                  <div className="pt-6 border-t border-slate-100 flex gap-4">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-5 font-black text-slate-400 hover:text-slate-900 transition-colors uppercase text-xs">Cancel</button>
                    <button 
                        type="submit" 
                        disabled={isSubmitting}
                        className="flex-[2] bg-slate-900 text-white py-5 rounded-[1.5rem] font-black shadow-premium hover:bg-slate-800 transition-all disabled:opacity-50 flex justify-center items-center gap-2"
                    >
                        {isSubmitting ? <><i className="fas fa-spinner fa-spin"></i> CREATING...</> : 'CREATE ENTRY'}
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
