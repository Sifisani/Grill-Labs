
import React, { useState, useEffect, useContext } from 'react';
import { db } from '../services/db';
import { InventoryItem, InventoryLog, Butchery, Business } from '../types';
import { Toast } from '../components/Toast';
import { AuthContext } from '../services/AuthContext';

interface InventoryProps {
  selectedButcheryId: string;
}

export const Inventory: React.FC<InventoryProps> = ({ selectedButcheryId }) => {
  const { user } = useContext(AuthContext);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReceiveStockOpen, setIsReceiveStockOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string, type: 'success' | 'error' } | null>(null);
  
  // Navigation & Filter State
  const [activeTab, setActiveTab] = useState<'meat' | 'grocery' | 'history'>('meat');
  const [searchQuery, setSearchQuery] = useState('');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);

  // Edit State (Stock Details)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editMax, setEditMax] = useState<string>('');
  const [editPrice, setEditPrice] = useState<string>('');
  const [editCost, setEditCost] = useState<string>(''); // Kept for quick fix, but receive stock is preferred

  // Receive Stock State
  const [receivingItem, setReceivingItem] = useState<InventoryItem | null>(null);
  const [receiveQty, setReceiveQty] = useState('');
  const [receiveCost, setReceiveCost] = useState('');
  const [costingMethod, setCostingMethod] = useState<'AVCO' | 'FIFO'>('AVCO');

  // Batch Management State
  const [viewingBatchesItem, setViewingBatchesItem] = useState<InventoryItem | null>(null);

  // Add Modal State
  const [addItemCategory, setAddItemCategory] = useState<'meat' | 'grocery'>('meat');

  useEffect(() => {
    const load = () => {
      setItems(db.getInventory(selectedButcheryId));
      if (activeTab === 'history') {
          setLogs(db.getInventoryLogs(selectedButcheryId));
      }
      
      // Determine costing method
      const butchery = db.getButcheryById(selectedButcheryId);
      const business = db.getBusinessById(butchery?.businessId || '');
      setCostingMethod(business?.costingMethod || 'AVCO');
    };
    load();
    const unsub = db.subscribe(load);
    return unsub;
  }, [selectedButcheryId, activeTab]);

  // Filter Items based on Tab, Search, and Low Stock filter
  const filteredItems = items.filter(item => {
    const isGrocery = item.unitOfMeasure === 'unit';
    const isMeat = !isGrocery;
    const matchesTab = activeTab === 'meat' ? isMeat : isGrocery;
    const matchesSearch = 
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        item.type.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesLowStock = showLowStockOnly ? item.currentStockLevel <= item.minStockLevel : true;

    return matchesTab && matchesSearch && matchesLowStock;
  });

  const totalStockValue = items.reduce((sum, item) => sum + (item.currentStockLevel * item.costPrice), 0);

  const handleOpenAddModal = () => {
      setAddItemCategory(activeTab === 'history' ? 'meat' : activeTab); 
      setIsModalOpen(true);
  };

  const handleDownloadCSV = () => {
      const csvContent = db.exportInventoryToCSV(selectedButcheryId);
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `inventory_export_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setToast({ msg: 'Inventory list downloaded!', type: 'success' });
  };

  const handleAddItem = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return; 

    const formData = new FormData(e.currentTarget);
    
    let itemName = formData.get('name') as string;
    const type = formData.get('type') as string;
    const unit = addItemCategory === 'meat' ? 'kg' : 'unit';

    if (addItemCategory === 'grocery') {
        const flavor = formData.get('flavor') as string;
        const size = formData.get('size') as string;
        if (flavor) itemName += ` - ${flavor}`;
        if (size) itemName += ` - ${size}`;
    }

    const stock = Number(formData.get('stock'));
    const price = Number(formData.get('price'));
    const cost = Number(formData.get('cost'));
    const min = Number(formData.get('min'));
    const max = Number(formData.get('max'));

    // Validation
    if (stock < 0 || price < 0 || cost < 0 || min < 0 || max < 0) {
        setToast({ msg: 'Values cannot be negative.', type: 'error' });
        return;
    }

    db.addInventoryItem({
      butcheryId: selectedButcheryId,
      name: itemName,
      type: type,
      currentStockLevel: stock,
      pricePerUnit: price,
      costPrice: cost,
      minStockLevel: min,
      maxStockLevel: max,
      supplierInfo: formData.get('supplier') as string,
      unitOfMeasure: unit
    }, user); 

    setIsModalOpen(false);
    setToast({ msg: 'Item added successfully', type: 'success' });
  };

  const openReceiveStock = (item: InventoryItem) => {
      setReceivingItem(item);
      setReceiveQty('');
      setReceiveCost(item.costPrice.toString()); // Default to last known cost
      setIsReceiveStockOpen(true);
  };

  const confirmReceiveStock = (e: React.FormEvent) => {
      e.preventDefault();
      if (!receivingItem || !user) return;
      
      const qty = parseFloat(receiveQty);
      const cost = parseFloat(receiveCost);
      
      if (isNaN(qty) || qty <= 0) {
          setToast({ msg: 'Invalid quantity', type: 'error' });
          return;
      }
      
      db.receiveStock(receivingItem.id, qty, cost, user);
      setIsReceiveStockOpen(false);
      setToast({ msg: 'Stock received successfully', type: 'success' });
  };

  const startEdit = (item: InventoryItem) => {
    setEditingId(item.id);
    // Note: We removed direct editing of 'currentStockLevel' here to encourage 'Receive Stock' flow,
    // but users can still adjust price/max/min.
    setEditMax((item.maxStockLevel || (item.minStockLevel * 3)).toString());
    setEditPrice(item.pricePerUnit.toString());
    setEditCost(item.costPrice.toString());
  };

  const saveEdit = (id: string) => {
    if (!user) return; 
    db.updateInventoryItem(id, {
      maxStockLevel: Number(editMax),
      pricePerUnit: Number(editPrice),
      costPrice: Number(editCost)
    }, user); 
    setEditingId(null);
    setToast({ msg: 'Item updated', type: 'success' });
  };

  const handleDeleteItem = (id: string) => {
      if(!user) return;
      if (confirm("Are you sure you want to delete this item? This action cannot be undone and will remove all stock records.")) {
          db.deleteInventoryItem(id, user);
          setEditingId(null);
          setToast({ msg: 'Item deleted successfully', type: 'success' });
      }
  };

  const handleDeleteBatch = (item: InventoryItem, batchId: string) => {
      if (!user) return;
      if (confirm('Are you sure you want to delete this batch? This will reduce the total stock count.')) {
          db.deleteInventoryBatch(item.id, batchId, user);
          // Update the local modal view
          const updatedItem = db.getInventory(selectedButcheryId).find(i => i.id === item.id);
          setViewingBatchesItem(updatedItem || null);
          setToast({ msg: 'Batch removed successfully', type: 'success' });
      }
  };

  const canEdit = user?.role === 'owner' || user?.permissions?.includes('inventory_manage');
  const BUTCHERY_CUTS = ['Beef', 'Chicken', 'Pork', 'Lamb', 'Mince', 'Sausages', 'Offal', 'Other'];
  const GROCERY_TYPES = ['Drinks', 'Snacks', 'Spices', 'Sauces', 'Packaging', 'Charcoal', 'Dairy', 'Other'];

  const renderHistoryLog = () => {
      if (logs.length === 0) {
          return (
              <div className="text-center py-12 bg-white rounded-xl border border-dashed border-gray-300">
                 <i className="fas fa-history text-4xl text-gray-200 mb-3"></i>
                 <p className="text-gray-400">No history available yet.</p>
              </div>
          );
      }

      return (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden card-interactive">
              <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                      <thead className="bg-gray-50 border-b border-gray-100">
                          <tr>
                              <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Time</th>
                              <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">User</th>
                              <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Action</th>
                              <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Details</th>
                          </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                          {logs.map((log, idx) => (
                              <tr key={log.id} className="hover:bg-gray-50 transition-colors animate-[slideUp_0.2s_ease-out]" style={{ animationDelay: `${idx * 30}ms` }}>
                                  <td className="px-6 py-4 whitespace-nowrap">
                                      <div className="text-sm text-gray-900 font-medium">{new Date(log.timestamp).toLocaleDateString()}</div>
                                      <div className="text-xs text-gray-500">{new Date(log.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                                  </td>
                                  <td className="px-6 py-4">
                                      <div className="text-sm font-medium text-gray-900">{log.userEmail}</div>
                                      <div className="text-xs text-gray-500 capitalize">{log.userRole}</div>
                                  </td>
                                  <td className="px-6 py-4">
                                      {log.action === 'create' ? (
                                          <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                                              Created
                                          </span>
                                      ) : log.action === 'receive_stock' ? (
                                          <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-purple-100 text-purple-800">
                                              Restock
                                          </span>
                                      ) : log.action === 'delete' ? (
                                           <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-red-100 text-red-800">
                                              Deleted
                                          </span>
                                      ) : (
                                          <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                                              Updated
                                          </span>
                                      )}
                                  </td>
                                  <td className="px-6 py-4">
                                      <div className="text-sm font-bold text-gray-800">{log.itemName}</div>
                                      <div className="text-xs text-gray-600 mt-1 space-y-1">
                                          {log.action === 'create' && log.details ? (
                                              <div>Initial Stock: {log.details.currentStockLevel} | Price: R{log.details.pricePerUnit}</div>
                                          ) : log.action === 'receive_stock' && log.details ? (
                                              <div>
                                                  Received: +{log.details.quantityReceived} @ R{log.details.newCostPrice}<br/>
                                                  Method: {log.details.method} | New Total: {log.details.newTotalQty.toFixed(2)}
                                              </div>
                                          ) : log.action === 'delete' ? (
                                              <div>Item removed from inventory</div>
                                          ) : log.changes ? (
                                              Object.entries(log.changes).map(([key, val]) => (
                                                  <div key={key} className="flex gap-1">
                                                      <span className="font-semibold capitalize text-gray-500">{key.replace(/([A-Z])/g, ' $1').trim()}:</span>
                                                      <span className="font-mono text-gray-800">{JSON.stringify(val)}</span>
                                                  </div>
                                              ))
                                          ) : null}
                                      </div>
                                  </td>
                              </tr>
                          ))}
                      </tbody>
                  </table>
              </div>
          </div>
      );
  };

  return (
    <div>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 animate-pop">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Inventory</h2>
          <p className="text-gray-500">Manage stock levels and pricing ({costingMethod} Mode)</p>
        </div>
        <div className="flex gap-2">
            {canEdit && (
                <button 
                    onClick={handleDownloadCSV}
                    className="btn-interactive bg-white border border-gray-200 text-gray-600 px-4 py-2.5 rounded-lg font-bold shadow-sm hover:bg-gray-50 flex items-center gap-2"
                    title="Export to CSV"
                >
                    <i className="fas fa-file-csv"></i> Export
                </button>
            )}
            {canEdit && (
            <button 
                onClick={handleOpenAddModal}
                className="btn-interactive bg-primary-600 text-white px-6 py-2.5 rounded-lg shadow-sm font-medium flex items-center gap-2"
            >
                <i className="fas fa-plus"></i> Add Item
            </button>
            )}
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
         <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between">
            <div>
               <p className="text-xs text-gray-400 font-bold uppercase">Total Stock Value</p>
               <p className="text-2xl font-bold text-gray-800">R{totalStockValue.toFixed(2)}</p>
            </div>
            <div className="bg-green-50 p-3 rounded-full text-green-600">
               <i className="fas fa-coins text-xl"></i>
            </div>
         </div>
         <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between">
            <div>
               <p className="text-xs text-gray-400 font-bold uppercase">Total Items</p>
               <p className="text-2xl font-bold text-gray-800">{items.length}</p>
            </div>
            <div className="bg-blue-50 p-3 rounded-full text-blue-600">
               <i className="fas fa-box text-xl"></i>
            </div>
         </div>
      </div>

      {/* Navigation & Search Bar */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mb-6 flex flex-col md:flex-row justify-between items-center gap-4 card-interactive">
         {/* Tabs */}
         <div className="flex bg-gray-100 p-1 rounded-lg w-full md:w-auto relative overflow-x-auto">
            <button
              onClick={() => setActiveTab('meat')}
              className={`btn-interactive flex-1 md:flex-none px-6 py-2 rounded-md text-sm font-bold transition-all whitespace-nowrap relative z-10 ${activeTab === 'meat' ? 'bg-white text-primary-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
               <i className="fas fa-drumstick-bite mr-2"></i>
               Butchery / Meat
            </button>
            <button
              onClick={() => setActiveTab('grocery')}
              className={`btn-interactive flex-1 md:flex-none px-6 py-2 rounded-md text-sm font-bold transition-all whitespace-nowrap relative z-10 ${activeTab === 'grocery' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
               <i className="fas fa-wine-bottle mr-2"></i>
               Grocery / Retail
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`btn-interactive flex-1 md:flex-none px-6 py-2 rounded-md text-sm font-bold transition-all whitespace-nowrap relative z-10 ${activeTab === 'history' ? 'bg-white text-purple-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
               <i className="fas fa-history mr-2"></i>
               History Log
            </button>
         </div>

         {/* Search & Filter */}
         {activeTab !== 'history' && (
             <div className="flex flex-col md:flex-row gap-3 w-full md:w-auto items-center">
                 {/* Low Stock Toggle */}
                 <button
                    onClick={() => setShowLowStockOnly(!showLowStockOnly)}
                    className={`btn-interactive w-full md:w-auto px-4 py-2 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
                        showLowStockOnly 
                        ? 'bg-red-100 text-red-700 ring-2 ring-red-500 ring-offset-2' 
                        : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                 >
                    <i className={`fas ${showLowStockOnly ? 'fa-filter' : 'fa-filter-circle-xmark'}`}></i>
                    {showLowStockOnly ? 'Showing Low Stock' : 'Filter Low Stock'}
                 </button>

                 <div className="relative w-full md:w-72 group">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                       <i className="fas fa-search text-gray-400 group-focus-within:text-primary-500 transition-colors"></i>
                    </div>
                    <input 
                      type="text" 
                      placeholder={`Search ${activeTab === 'meat' ? 'meat cuts' : 'groceries'}...`}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-10 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none bg-gray-50 focus:bg-white transition-all focus:scale-[1.02]"
                    />
                    {/* Clear Button */}
                    {searchQuery && (
                        <button 
                            onClick={() => setSearchQuery('')}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                        >
                            <i className="fas fa-times text-xs bg-gray-200 rounded-full w-5 h-5 flex items-center justify-center"></i>
                        </button>
                    )}
                 </div>
             </div>
         )}
      </div>

      {activeTab === 'history' ? renderHistoryLog() : (
        <>
          {/* DESKTOP: Table View */}
          <div className="hidden md:block bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden card-interactive">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">{activeTab === 'meat' ? 'Cut Name' : 'Product Name'}</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Type</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider w-48">Stock Level</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Avg Cost</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Price</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                    {canEdit && <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredItems.map((item, idx) => {
                     // Render Logic reused in Card View
                     const isEditing = editingId === item.id;
                     const isLow = item.currentStockLevel <= item.minStockLevel;
                     const unitLabel = item.unitOfMeasure === 'unit' ? 'units' : 'kg';
                     const priceUnitLabel = item.unitOfMeasure === 'unit' ? 'ea' : 'kg';
                     const isGrocery = item.unitOfMeasure === 'unit';
                     const max = item.maxStockLevel || Math.max(item.minStockLevel * 3, item.currentStockLevel * 1.5); 
                     const percentage = Math.min(100, Math.max(0, (item.currentStockLevel / max) * 100));
                     let barColor = 'bg-green-500';
                     if (isLow) barColor = 'bg-red-500';
                     else if (percentage < 40) barColor = 'bg-yellow-500';

                    return (
                      <tr key={item.id} className={`row-interactive border-b border-gray-100 ${isGrocery ? 'border-l-4 border-l-blue-400' : 'border-l-4 border-l-red-400'}`}>
                        <td className="px-6 py-4">
                          <div className="font-semibold text-gray-900">{item.name}</div>
                          <div className="text-xs text-gray-500">{item.supplierInfo}</div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${isGrocery ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'}`}>
                            {item.type}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                           {isEditing ? (
                            <div className="flex flex-col gap-2">
                               <div className="flex items-center text-xs text-gray-500">
                                    <span className="mr-1 w-6">Max:</span>
                                    <input type="number" className="w-16 border rounded px-1 py-0.5 text-xs outline-none focus:ring-1 focus:ring-primary-500" value={editMax} onChange={e => setEditMax(e.target.value)} />
                               </div>
                            </div>
                          ) : (
                            <div>
                                <div className={`text-sm font-medium mb-1 ${isLow ? 'text-red-600' : 'text-gray-900'}`}>
                                  {item.currentStockLevel.toFixed(2)} <span className="text-xs text-gray-400 font-normal">/ {item.maxStockLevel || '-'}</span> {unitLabel}
                                </div>
                                <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
                                    <div className={`h-1.5 rounded-full ${barColor}`} style={{ width: `${percentage}%` }}></div>
                                </div>
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4">
                            {isEditing ? (
                                <input type="number" className="w-20 border rounded px-2 py-1 text-sm outline-none" value={editCost} onChange={e => setEditCost(e.target.value)} />
                            ) : (
                                <div className="flex flex-col">
                                    <span className="text-sm font-medium text-gray-500">R{item.costPrice.toFixed(2)}</span>
                                    {costingMethod === 'FIFO' && (
                                        <span className="text-[10px] text-blue-500 bg-blue-50 px-1 rounded inline-block w-fit">FIFO</span>
                                    )}
                                </div>
                            )}
                        </td>
                        <td className="px-6 py-4">
                            {isEditing ? (
                                <input type="number" className="w-20 border rounded px-2 py-1 text-sm outline-none" value={editPrice} onChange={e => setEditPrice(e.target.value)} />
                            ) : (
                                <span className="text-sm font-medium text-gray-900">R{item.pricePerUnit.toFixed(2)}<span className="text-xs text-gray-500 font-normal">/{priceUnitLabel}</span></span>
                            )}
                        </td>
                        <td className="px-6 py-4">
                          {isLow ? <span className="text-xs font-bold text-red-600 bg-red-100 px-2 py-1 rounded-full animate-pulse">Low</span> : <span className="text-xs font-medium text-green-600 bg-green-100 px-2 py-1 rounded-full">OK</span>}
                        </td>
                        {canEdit && (
                          <td className="px-6 py-4 text-right">
                            {isEditing ? (
                              <div className="flex justify-end gap-2">
                                <button onClick={() => saveEdit(item.id)} className="text-green-600 hover:underline text-sm font-bold">Save</button>
                                <button onClick={() => handleDeleteItem(item.id)} className="text-red-500 hover:underline text-sm font-bold ml-1">Delete</button>
                                <button onClick={() => setEditingId(null)} className="text-gray-400 hover:underline text-sm ml-1">Cancel</button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-end gap-2">
                                <button 
                                    onClick={() => openReceiveStock(item)}
                                    className="bg-primary-50 text-primary-700 px-3 py-1 rounded text-xs font-bold hover:bg-primary-100 transition-colors"
                                >
                                    Receive
                                </button>
                                {costingMethod === 'FIFO' && (
                                    <button 
                                        onClick={() => setViewingBatchesItem(item)}
                                        className="bg-blue-50 text-blue-700 px-3 py-1 rounded text-xs font-bold hover:bg-blue-100 transition-colors"
                                        title="Manage Batches"
                                    >
                                        <i className="fas fa-layer-group"></i>
                                    </button>
                                )}
                                <button onClick={() => startEdit(item)} className="text-gray-400 hover:text-gray-600 font-medium text-xs">Edit</button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* MOBILE: Card View */}
          <div className="md:hidden grid grid-cols-1 gap-4">
              {filteredItems.map((item, idx) => {
                  const isEditing = editingId === item.id;
                  const isLow = item.currentStockLevel <= item.minStockLevel;
                  const unitLabel = item.unitOfMeasure === 'unit' ? 'units' : 'kg';
                  const priceUnitLabel = item.unitOfMeasure === 'unit' ? 'ea' : 'kg';
                  const max = item.maxStockLevel || Math.max(item.minStockLevel * 3, item.currentStockLevel * 1.5); 
                  const percentage = Math.min(100, Math.max(0, (item.currentStockLevel / max) * 100));
                  let barColor = 'bg-green-500';
                  if (isLow) barColor = 'bg-red-500';
                  else if (percentage < 40) barColor = 'bg-yellow-500';

                  return (
                    <div key={item.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 animate-[slideUp_0.3s_ease-out]" style={{ animationDelay: `${idx * 50}ms` }}>
                        <div className="flex justify-between items-start mb-2">
                            <div>
                                <h3 className="font-bold text-gray-900 text-lg">{item.name}</h3>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className="text-xs font-medium bg-gray-100 text-gray-600 px-2 py-0.5 rounded">{item.type}</span>
                                    <span className="text-xs text-gray-400">{item.supplierInfo}</span>
                                </div>
                            </div>
                            {isLow ? (
                                <span className="bg-red-100 text-red-800 text-xs font-bold px-2 py-1 rounded-full">Low</span>
                            ) : (
                                <span className="bg-green-100 text-green-800 text-xs font-bold px-2 py-1 rounded-full">OK</span>
                            )}
                        </div>

                        {/* Stock Bar */}
                        <div className="mb-4">
                            <div className="flex justify-between text-xs mb-1">
                                 <span className="text-gray-500">Stock Level</span>
                                 <span className={`font-bold ${isLow ? 'text-red-600' : 'text-gray-800'}`}>{item.currentStockLevel.toFixed(2)} / {max} {unitLabel}</span>
                            </div>
                            {isEditing ? (
                                 <div className="flex gap-2 mb-2">
                                    <input type="number" placeholder="Max" className="border rounded w-1/2 p-2 text-sm" value={editMax} onChange={e => setEditMax(e.target.value)} />
                                 </div>
                            ) : (
                                <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                                    <div className={`h-2 rounded-full ${barColor}`} style={{ width: `${percentage}%` }}></div>
                                </div>
                            )}
                        </div>

                        {/* Financials Grid */}
                        <div className="grid grid-cols-2 gap-4 border-t border-gray-100 pt-3">
                            <div>
                                <p className="text-xs text-gray-400 uppercase font-bold">Avg Cost</p>
                                {isEditing ? (
                                    <input type="number" className="border rounded w-full p-1 text-sm mt-1" value={editCost} onChange={e => setEditCost(e.target.value)} />
                                ) : (
                                    <p className="font-medium text-gray-600">R{item.costPrice.toFixed(2)}</p>
                                )}
                            </div>
                            <div>
                                <p className="text-xs text-gray-400 uppercase font-bold text-right">Selling Price</p>
                                {isEditing ? (
                                    <input type="number" className="border rounded w-full p-1 text-sm mt-1 text-right" value={editPrice} onChange={e => setEditPrice(e.target.value)} />
                                ) : (
                                    <p className="font-bold text-gray-900 text-lg text-right">R{item.pricePerUnit.toFixed(2)}<span className="text-xs font-normal text-gray-400">/{priceUnitLabel}</span></p>
                                )}
                            </div>
                        </div>

                        {canEdit && (
                            <div className="mt-4 pt-3 border-t border-gray-100 flex justify-end">
                                {isEditing ? (
                                    <div className="flex gap-3 w-full">
                                        <button onClick={() => setEditingId(null)} className="flex-1 py-2 text-gray-500 bg-gray-100 rounded-lg font-bold text-sm">Cancel</button>
                                        <button onClick={() => handleDeleteItem(item.id)} className="flex-1 py-2 text-red-600 bg-red-50 border border-red-100 rounded-lg font-bold text-sm">Delete</button>
                                        <button onClick={() => saveEdit(item.id)} className="flex-1 py-2 text-white bg-green-600 rounded-lg font-bold text-sm shadow">Save</button>
                                    </div>
                                ) : (
                                    <div className="flex gap-2 w-full">
                                        <button 
                                            onClick={() => openReceiveStock(item)}
                                            className="flex-1 py-2 bg-primary-600 text-white rounded-lg font-bold text-sm shadow-sm"
                                        >
                                            Receive Stock
                                        </button>
                                        {costingMethod === 'FIFO' && (
                                            <button 
                                                onClick={() => setViewingBatchesItem(item)}
                                                className="py-2 px-3 bg-blue-50 text-blue-600 rounded-lg font-bold text-sm border border-blue-100 hover:bg-blue-100"
                                            >
                                                Batches
                                            </button>
                                        )}
                                        <button onClick={() => startEdit(item)} className="py-2 px-4 border border-gray-200 text-gray-600 rounded-lg font-bold text-sm hover:bg-gray-50 transition-colors">
                                            Edit
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                  );
              })}
          </div>

          {filteredItems.length === 0 && (
              <div className="text-center py-12 bg-white rounded-xl border border-dashed border-gray-300">
                 <i className={`fas ${activeTab === 'meat' ? 'fa-drumstick-bite' : 'fa-wine-bottle'} text-4xl text-gray-200 mb-3`}></i>
                 <p className="text-gray-400">No {activeTab} items found matching your search{showLowStockOnly ? ' and filter' : ''}.</p>
              </div>
          )}
        </>
      )}

      {/* Batch Management Modal */}
      {viewingBatchesItem && (
          <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4 animate-[fadeIn_0.2s_ease-out]">
              <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh] animate-pop">
                  <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                      <div>
                          <h3 className="font-bold text-lg text-gray-800">Batch Management (FIFO)</h3>
                          <p className="text-xs text-gray-500">{viewingBatchesItem.name}</p>
                      </div>
                      <button onClick={() => setViewingBatchesItem(null)} className="text-gray-400 hover:text-gray-600 btn-interactive">
                          <i className="fas fa-times text-xl"></i>
                      </button>
                  </div>
                  
                  <div className="p-6 overflow-y-auto">
                      {(!viewingBatchesItem.batches || viewingBatchesItem.batches.length === 0) ? (
                          <div className="text-center py-8 text-gray-400 bg-gray-50 rounded-lg border border-dashed border-gray-200">
                              <i className="fas fa-layer-group text-3xl mb-2 opacity-50"></i>
                              <p>No active batches found.</p>
                              <p className="text-xs mt-1">Stock received via "Receive Stock" will appear here.</p>
                          </div>
                      ) : (
                          <div className="space-y-4">
                              <div className="bg-blue-50 border border-blue-100 text-blue-800 p-3 rounded-lg text-xs flex items-start gap-2">
                                  <i className="fas fa-info-circle mt-0.5"></i>
                                  <p>The batch at the top of the list is prioritized for sales (First-In). Deleting a batch will reduce your total stock count immediately.</p>
                              </div>
                              <table className="w-full text-sm text-left border-collapse">
                                  <thead>
                                      <tr className="text-gray-500 border-b border-gray-100">
                                          <th className="py-2 pl-2">Date Received</th>
                                          <th className="py-2">Cost Price</th>
                                          <th className="py-2">Remaining Qty</th>
                                          <th className="py-2 text-right pr-2">Action</th>
                                      </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-50">
                                      {viewingBatchesItem.batches
                                          .sort((a,b) => new Date(a.dateAdded).getTime() - new Date(b.dateAdded).getTime())
                                          .map((batch, idx) => (
                                          <tr key={batch.id} className={idx === 0 ? "bg-green-50/50" : ""}>
                                              <td className="py-3 pl-2">
                                                  <div className="font-medium text-gray-900">{new Date(batch.dateAdded).toLocaleDateString()}</div>
                                                  <div className="text-xs text-gray-400">{new Date(batch.dateAdded).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                                              </td>
                                              <td className="py-3 font-mono text-gray-600">R{batch.costPrice.toFixed(2)}</td>
                                              <td className="py-3 font-bold text-gray-800">
                                                  {batch.quantity.toFixed(2)} {viewingBatchesItem.unitOfMeasure === 'unit' ? 'units' : 'kg'}
                                                  {idx === 0 && <span className="ml-2 text-[9px] uppercase bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-bold">Next</span>}
                                              </td>
                                              <td className="py-3 text-right pr-2">
                                                  <button 
                                                      onClick={() => handleDeleteBatch(viewingBatchesItem, batch.id)}
                                                      className="text-red-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded transition-colors"
                                                      title="Delete Batch (Spoilage/Correction)"
                                                  >
                                                      <i className="fas fa-trash-alt"></i>
                                                  </button>
                                              </td>
                                          </tr>
                                      ))}
                                  </tbody>
                              </table>
                          </div>
                      )}
                  </div>
                  
                  <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 text-right">
                      <button onClick={() => setViewingBatchesItem(null)} className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-gray-700 font-bold text-sm hover:bg-gray-100">
                          Close
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* Receive Stock Modal */}
      {isReceiveStockOpen && receivingItem && (
          <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4 animate-[fadeIn_0.2s_ease-out]">
              <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-pop">
                  <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                      <div>
                          <h3 className="font-bold text-lg text-gray-800">Receive Stock</h3>
                          <p className="text-xs text-gray-500">{receivingItem.name}</p>
                      </div>
                      <button onClick={() => setIsReceiveStockOpen(false)} className="text-gray-400 hover:text-gray-600 btn-interactive">
                          <i className="fas fa-times text-xl"></i>
                      </button>
                  </div>
                  
                  <form onSubmit={confirmReceiveStock} className="p-6 space-y-4">
                      <div className="bg-blue-50 p-3 rounded-lg text-blue-800 text-xs border border-blue-100">
                          Current Method: <strong>{costingMethod === 'AVCO' ? 'Weighted Average' : 'FIFO'}</strong>.
                          {costingMethod === 'AVCO' 
                            ? ' The Cost Price will be recalculated based on quantity and value.' 
                            : ' A new batch will be created with the cost specified below.'}
                      </div>

                      <div>
                          <label className="block text-sm font-bold text-gray-700 mb-1">Quantity Received ({receivingItem.unitOfMeasure === 'unit' ? 'Units' : 'kg'})</label>
                          <input 
                            type="number" 
                            step={receivingItem.unitOfMeasure === 'unit' ? '1' : '0.01'}
                            required 
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-lg font-mono focus:ring-2 focus:ring-primary-500 outline-none"
                            value={receiveQty}
                            onChange={e => setReceiveQty(e.target.value)}
                            placeholder="0.00"
                          />
                      </div>

                      <div>
                          <label className="block text-sm font-bold text-gray-700 mb-1">Supplier Cost Per Unit (R)</label>
                          <input 
                            type="number" 
                            step="0.01" 
                            required 
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-lg font-mono focus:ring-2 focus:ring-primary-500 outline-none"
                            value={receiveCost}
                            onChange={e => setReceiveCost(e.target.value)}
                            placeholder="0.00"
                          />
                      </div>

                      {/* AVCO Preview Calculation */}
                      {costingMethod === 'AVCO' && receiveQty && receiveCost && (
                          <div className="mt-4 pt-4 border-t border-gray-100">
                              <p className="text-xs text-gray-500 font-bold uppercase mb-2">Projected Update</p>
                              <div className="flex justify-between items-center text-sm">
                                  <span>Current Avg Cost:</span>
                                  <span className="font-mono">R{receivingItem.costPrice.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between items-center text-sm font-bold text-primary-600 mt-1">
                                  <span>New Avg Cost:</span>
                                  <span className="font-mono">
                                      R{
                                          ((receivingItem.currentStockLevel * receivingItem.costPrice) + (parseFloat(receiveQty) * parseFloat(receiveCost))) / (receivingItem.currentStockLevel + parseFloat(receiveQty))
                                          ? (((receivingItem.currentStockLevel * receivingItem.costPrice) + (parseFloat(receiveQty) * parseFloat(receiveCost))) / (receivingItem.currentStockLevel + parseFloat(receiveQty))).toFixed(2)
                                          : '...'
                                      }
                                  </span>
                              </div>
                          </div>
                      )}

                      <button type="submit" className="w-full bg-primary-600 text-white py-3 rounded-xl font-bold shadow-lg hover:bg-primary-700 transition-all mt-4">
                          Confirm Receipt
                      </button>
                  </form>
              </div>
          </div>
      )}

      {/* Add Item Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] animate-pop">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-lg text-gray-800">Add Inventory Item</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-200 transition-colors">&times;</button>
            </div>
            
            <div className="p-6 overflow-y-auto custom-scrollbar">
                <div className="flex p-1 bg-gray-100 rounded-lg mb-6">
                    <button 
                        type="button"
                        onClick={() => setAddItemCategory('meat')}
                        className={`flex-1 py-2 text-sm font-bold rounded-md transition-all ${addItemCategory === 'meat' ? 'bg-white text-primary-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <i className="fas fa-drumstick-bite mr-2"></i>
                        Meat / Butchery
                    </button>
                    <button 
                        type="button"
                        onClick={() => setAddItemCategory('grocery')}
                        className={`flex-1 py-2 text-sm font-bold rounded-md transition-all ${addItemCategory === 'grocery' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <i className="fas fa-wine-bottle mr-2"></i>
                        Grocery / Retail
                    </button>
                </div>

                <form onSubmit={handleAddItem} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* ... Existing Inputs retained ... */}
                  {addItemCategory === 'grocery' ? (
                    <>
                        <div className="col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Product Name</label>
                            <input name="name" placeholder="e.g. Coca Cola" required className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500 outline-none" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                            <select name="type" className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none">
                            {GROCERY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Flavor (Optional)</label>
                            <input name="flavor" placeholder="e.g. Cherry, Original" className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Size / Volume (Optional)</label>
                            <input name="size" placeholder="e.g. 330ml, 200g" className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Supplier</label>
                            <input name="supplier" required className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                        </div>
                    </>
                  ) : (
                    <>
                        <div className="col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Cut Name</label>
                            <input name="name" placeholder="e.g. T-Bone Steak" required className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500 outline-none" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                            <select name="type" className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none">
                            {BUTCHERY_CUTS.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Supplier</label>
                            <input name="supplier" required className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                        </div>
                    </>
                  )}

                  <div className="col-span-1 md:col-span-2 border-t border-gray-100 my-2"></div>
                  
                  <div>
                     <label className="block text-sm font-medium text-gray-700 mb-1">
                        Current Stock {addItemCategory === 'grocery' ? '(Units)' : '(kg)'}
                     </label>
                     <input name="stock" type="number" min="0" step={addItemCategory === 'grocery' ? "1" : "0.01"} required className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                  </div>
                  <div>
                     <label className="block text-sm font-medium text-gray-700 mb-1">
                        Max Capacity {addItemCategory === 'grocery' ? '(Units)' : '(kg)'}
                     </label>
                     <input name="max" type="number" min="0" step={addItemCategory === 'grocery' ? "1" : "0.01"} required className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                  </div>
                  <div>
                     <label className="block text-sm font-medium text-gray-700 mb-1">
                        Min Alert Level {addItemCategory === 'grocery' ? '(Units)' : '(kg)'}
                     </label>
                     <input name="min" type="number" min="0" step={addItemCategory === 'grocery' ? "1" : "0.01"} required className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                  </div>
                  <div>
                     <label className="block text-sm font-medium text-gray-700 mb-1">
                        Cost Price (R)
                     </label>
                     <input name="cost" type="number" min="0" step="0.01" required className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                  </div>
                  <div>
                     <label className="block text-sm font-medium text-gray-700 mb-1">
                        Selling Price (R)
                     </label>
                     <input name="price" type="number" min="0" step="0.01" required className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                  </div>
                  
                  <div className="col-span-1 md:col-span-2 flex justify-end gap-3 mt-4">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="btn-interactive px-4 py-2 text-gray-600 font-medium bg-gray-100 rounded-lg">Cancel</button>
                    <button type="submit" className="btn-interactive bg-primary-600 text-white px-6 py-2 rounded-lg font-medium shadow-lg">
                        Save {addItemCategory === 'grocery' ? 'Product' : 'Cut'}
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
