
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
  const [editCost, setEditCost] = useState<string>(''); 

  // Receive Stock State
  const [receivingItem, setReceivingItem] = useState<InventoryItem | null>(null);
  const [receiveQty, setReceiveQty] = useState('');
  const [receiveCost, setReceiveCost] = useState('');
  const [receiveSupplier, setReceiveSupplier] = useState(''); // New State for Supplier
  const [costingMethod, setCostingMethod] = useState<'AVCO' | 'FIFO'>('AVCO');

  // Batch Management State
  const [viewingBatchesItem, setViewingBatchesItem] = useState<InventoryItem | null>(null);

  // Add Modal State
  const [addItemCategory, setAddItemCategory] = useState<'meat' | 'grocery'>('meat');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);

  // Modal Warning States
  const [pendingAddItem, setPendingAddItem] = useState<{data: any, file: File | null} | null>(null);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null); // For custom delete modal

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
    const unsub = db.subscribe(load);
    return unsub;
  }, [selectedButcheryId, activeTab]);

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
      setImagePreview(null);
      setSelectedImageFile(null);
      setIsModalOpen(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          if (file.size > 2 * 1024 * 1024) {
              setToast({ msg: "Image too large. Max 2MB.", type: 'error' });
              return;
          }
          setSelectedImageFile(file);
          const reader = new FileReader();
          reader.onloadend = () => {
              setImagePreview(reader.result as string);
          };
          reader.readAsDataURL(file);
      }
  };

  // 1. Logic to Save to DB (extracted)
  const processAddItem = async (itemData: any, imageFile: File | null) => {
      if (!user) return;
      
      // Create item to get ID
      const createdItem = await db.addInventoryItem(itemData, user);

      // If image exists, upload it now using the ID
      if (imageFile && db.isCloudActive) {
          setUploadingImage(true);
          const imageUrl = await db.uploadProductImage(imageFile, createdItem.id);
          if (imageUrl) {
              db.updateInventoryItem(createdItem.id, { imageUrl }, user);
          }
          setUploadingImage(false);
      }

      setIsModalOpen(false);
      setPendingAddItem(null);
      setToast({ msg: 'Item added successfully', type: 'success' });
  };

  const handleAddItem = async (e: React.FormEvent<HTMLFormElement>) => {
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

    if (stock < 0 || price < 0 || cost < 0 || min < 0 || max < 0) {
        setToast({ msg: 'Values cannot be negative.', type: 'error' });
        return;
    }

    // Prepare Base Item
    const newItemData: any = {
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
    };

    // Alert if Selling Price is below Cost Price
    if (price < cost) {
        // Trigger Custom Modal
        setPendingAddItem({ data: newItemData, file: selectedImageFile });
        return;
    }

    // Proceed if safe
    await processAddItem(newItemData, selectedImageFile);
  };

  const openReceiveStock = (item: InventoryItem) => {
      setReceivingItem(item);
      setReceiveQty('');
      setReceiveCost(item.costPrice.toString()); 
      setReceiveSupplier(item.supplierInfo || ''); // Pre-fill with default supplier
      setIsReceiveStockOpen(true);
  };

  const confirmReceiveStock = (e: React.FormEvent) => {
      e.preventDefault();
      if (!receivingItem || !user) return;
      
      const qty = parseFloat(receiveQty);
      const cost = parseFloat(receiveCost);
      const supplier = receiveSupplier;
      
      if (isNaN(qty) || qty <= 0) {
          setToast({ msg: 'Invalid quantity', type: 'error' });
          return;
      }
      
      db.receiveStock(receivingItem.id, qty, cost, user, supplier);
      setIsReceiveStockOpen(false);
      setToast({ msg: 'Stock received successfully', type: 'success' });
  };

  const startEdit = (item: InventoryItem) => {
    setEditingId(item.id);
    setEditMax((item.maxStockLevel || (item.minStockLevel * 3)).toString());
    setEditPrice(item.pricePerUnit.toString());
    setEditCost(item.costPrice.toString());
  };

  const saveEdit = (id: string) => {
    if (!user) return; 
    
    // Check profit margin on edit (Native confirm is acceptable here as it's a minor action)
    if (Number(editPrice) < Number(editCost)) {
        // Fallback for inline edit
        if (!confirm("Warning: Selling price is below cost price. Save anyway?")) {
            return;
        }
    }

    db.updateInventoryItem(id, {
      maxStockLevel: Number(editMax),
      pricePerUnit: Number(editPrice),
      costPrice: Number(editCost)
    }, user); 
    setEditingId(null);
    setToast({ msg: 'Item updated', type: 'success' });
  };

  const confirmDeleteItem = () => {
      if(!user || !itemToDelete) return;
      db.deleteInventoryItem(itemToDelete, user);
      setEditingId(null);
      setItemToDelete(null);
      setToast({ msg: 'Item deleted successfully', type: 'success' });
  };

  const handleDeleteBatch = (item: InventoryItem, batchId: string) => {
      if (!user) return;
      if (confirm('Are you sure you want to delete this batch? This will reduce the total stock count.')) {
          db.deleteInventoryBatch(item.id, batchId, user);
          const updatedItem = db.getInventory(selectedButcheryId).find(i => i.id === item.id);
          setViewingBatchesItem(updatedItem || null); 
          setToast({ msg: 'Batch removed successfully', type: 'success' });
      }
  };

  const handleDownloadCSV = () => {
      const csvContent = db.exportInventoryToCSV(selectedButcheryId);
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `inventory_export.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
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
                                      {log.action === 'create' ? <span className="px-2 py-1 text-xs font-bold rounded-full bg-green-100 text-green-800">Created</span> : 
                                       log.action === 'receive_stock' ? <span className="px-2 py-1 text-xs font-bold rounded-full bg-purple-100 text-purple-800">Restock</span> : 
                                       log.action === 'delete' ? <span className="px-2 py-1 text-xs font-bold rounded-full bg-red-100 text-red-800">Deleted</span> : 
                                       <span className="px-2 py-1 text-xs font-bold rounded-full bg-blue-100 text-blue-800">Updated</span>}
                                  </td>
                                  <td className="px-6 py-4">
                                      <div className="text-sm font-bold text-gray-800">{log.itemName}</div>
                                      <div className="text-xs text-gray-600 mt-1 space-y-1">
                                          {log.action === 'receive_stock' && log.details ? (
                                              <div>Received: +{log.details.quantityReceived} @ R{log.details.newCostPrice}</div>
                                          ) : log.changes ? (
                                              Object.entries(log.changes).map(([key, val]) => (
                                                  <div key={key} className="flex gap-1">
                                                      <span className="font-semibold capitalize text-gray-500">{key}:</span>
                                                      <span className="font-mono text-gray-800">{JSON.stringify(val)}</span>
                                                  </div>
                                              ))
                                          ) : <span className="text-gray-400">View details</span>}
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
      
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 animate-pop">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Inventory</h2>
          <p className="text-gray-500">Manage stock levels and pricing ({costingMethod} Mode)</p>
        </div>
        <div className="flex gap-2">
            {canEdit && (
                <button onClick={handleDownloadCSV} className="btn-interactive bg-white border border-gray-200 text-gray-600 px-4 py-2.5 rounded-lg font-bold shadow-sm hover:bg-gray-50 flex items-center gap-2">
                    <i className="fas fa-file-csv"></i> Export
                </button>
            )}
            {canEdit && (
            <button onClick={handleOpenAddModal} className="btn-interactive bg-primary-600 text-white px-6 py-2.5 rounded-lg shadow-sm font-medium flex items-center gap-2">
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
            <div className="bg-green-50 p-3 rounded-full text-green-600"><i className="fas fa-coins text-xl"></i></div>
         </div>
         <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between">
            <div>
               <p className="text-xs text-gray-400 font-bold uppercase">Total Items</p>
               <p className="text-2xl font-bold text-gray-800">{items.length}</p>
            </div>
            <div className="bg-blue-50 p-3 rounded-full text-blue-600"><i className="fas fa-box text-xl"></i></div>
         </div>
      </div>

      {/* Tabs */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mb-6 flex flex-col md:flex-row justify-between items-center gap-4 card-interactive">
         <div className="flex bg-gray-100 p-1 rounded-lg w-full md:w-auto overflow-x-auto">
            <button onClick={() => setActiveTab('meat')} className={`btn-interactive flex-1 md:flex-none px-6 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'meat' ? 'bg-white text-primary-600 shadow-sm' : 'text-gray-500'}`}>Meat</button>
            <button onClick={() => setActiveTab('grocery')} className={`btn-interactive flex-1 md:flex-none px-6 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'grocery' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500'}`}>Grocery</button>
            <button onClick={() => setActiveTab('history')} className={`btn-interactive flex-1 md:flex-none px-6 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'history' ? 'bg-white text-purple-600 shadow-sm' : 'text-gray-500'}`}>History</button>
         </div>
         {activeTab !== 'history' && (
             <div className="relative w-full md:w-72">
                <input type="text" placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none bg-gray-50 focus:bg-white" />
                <i className="fas fa-search text-gray-400 absolute left-3 top-3"></i>
             </div>
         )}
      </div>

      {activeTab === 'history' ? renderHistoryLog() : (
        <div className="grid grid-cols-1 gap-4">
          {filteredItems.map((item, idx) => {
              const isEditing = editingId === item.id;
              const isLow = item.currentStockLevel <= item.minStockLevel;
              const unitLabel = item.unitOfMeasure === 'unit' ? 'ea' : 'kg';
              const isLoss = item.pricePerUnit < item.costPrice;
              
              return (
                <div key={item.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 animate-[slideUp_0.3s_ease-out] flex flex-col md:flex-row gap-4 items-center" style={{ animationDelay: `${idx * 50}ms` }}>
                    {/* Image Thumbnail */}
                    <div className="w-16 h-16 rounded-lg bg-gray-100 flex-shrink-0 overflow-hidden border border-gray-200">
                        {item.imageUrl ? (
                            <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-300">
                                <i className="fas fa-image text-xl"></i>
                            </div>
                        )}
                    </div>

                    <div className="flex-1 w-full">
                        <div className="flex justify-between items-start mb-1">
                            <h3 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                                {item.name}
                                {isLoss && !isEditing && (
                                    <span className="bg-orange-100 text-orange-700 text-[10px] font-bold px-2 py-0.5 rounded border border-orange-200" title="Selling Price is lower than Cost Price">
                                        <i className="fas fa-exclamation-triangle mr-1"></i>Loss
                                    </span>
                                )}
                            </h3>
                            <div className="flex items-center gap-2">
                                {isLow && <span className="bg-red-100 text-red-800 text-xs font-bold px-2 py-1 rounded-full animate-pulse">Low Stock</span>}
                                {canEdit && isEditing && (
                                    <button 
                                        onClick={() => setItemToDelete(item.id)}
                                        className="w-8 h-8 rounded-full bg-red-50 text-red-500 hover:bg-red-100 flex items-center justify-center transition-colors"
                                        title="Delete Item"
                                    >
                                        <i className="fas fa-trash-alt text-xs"></i>
                                    </button>
                                )}
                            </div>
                        </div>
                        <div className="text-xs text-gray-500 mb-2">{item.type} • {item.supplierInfo}</div>
                        
                        <div className="grid grid-cols-3 gap-4 text-sm">
                            <div>
                                <span className="text-gray-400 block text-xs font-bold uppercase">Stock</span>
                                <span className={`font-bold ${isLow ? 'text-red-600' : 'text-gray-800'}`}>{item.currentStockLevel.toFixed(2)} {unitLabel}</span>
                            </div>
                            <div>
                                <span className="text-gray-400 block text-xs font-bold uppercase">Cost</span>
                                {isEditing ? <input type="number" className="border rounded w-20 px-1 py-0.5" value={editCost} onChange={e => setEditCost(e.target.value)} /> : <span>R{item.costPrice.toFixed(2)}</span>}
                            </div>
                            <div>
                                <span className="text-gray-400 block text-xs font-bold uppercase">Price</span>
                                {isEditing ? (
                                    <div className="relative">
                                        <input 
                                            type="number" 
                                            className={`border rounded w-20 px-1 py-0.5 outline-none focus:ring-1 ${Number(editPrice) < Number(editCost) ? 'border-orange-500 focus:ring-orange-500 bg-orange-50' : 'focus:ring-primary-500'}`} 
                                            value={editPrice} 
                                            onChange={e => setEditPrice(e.target.value)} 
                                        />
                                        {Number(editPrice) < Number(editCost) && (
                                            <div className="absolute -bottom-4 left-0 text-[9px] text-orange-600 font-bold whitespace-nowrap">
                                                Below Cost!
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <span className={`font-bold ${isLoss ? 'text-orange-600' : 'text-primary-600'}`}>R{item.pricePerUnit.toFixed(2)}</span>
                                )}
                            </div>
                        </div>
                    </div>

                    {canEdit && (
                        <div className="flex flex-col gap-2 w-full md:w-auto mt-2 md:mt-0 justify-center">
                            {isEditing ? (
                                <div className="flex gap-2">
                                    <button onClick={() => saveEdit(item.id)} className="bg-green-600 text-white px-3 py-2 rounded-lg text-xs font-bold shadow hover:bg-green-700">Save</button>
                                    <button onClick={() => setEditingId(null)} className="bg-gray-200 text-gray-600 px-3 py-2 rounded-lg text-xs font-bold hover:bg-gray-300">Cancel</button>
                                </div>
                            ) : (
                                <div className="flex gap-2">
                                    <button onClick={() => openReceiveStock(item)} className="bg-primary-600 text-white px-4 py-2 rounded-lg text-xs font-bold shadow hover:bg-primary-700">Receive</button>
                                    <button onClick={() => startEdit(item)} className="border border-gray-200 text-gray-600 px-3 py-2 rounded-lg text-xs font-bold hover:bg-gray-50">Edit</button>
                                </div>
                            )}
                            
                            {!isEditing && item.batches && item.batches.length > 0 && (
                                <button onClick={() => setViewingBatchesItem(item)} className="bg-purple-100 text-purple-700 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-purple-200 flex items-center justify-center gap-1">
                                    <i className="fas fa-layer-group"></i> Batches ({item.batches.length})
                                </button>
                            )}
                        </div>
                    )}
                </div>
              );
          })}
        </div>
      )}

      {/* Receive Stock Modal */}
      {isReceiveStockOpen && receivingItem && (
          <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4 animate-[fadeIn_0.2s_ease-out]">
              <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-pop">
                  <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                      <h3 className="font-bold text-lg text-gray-800">Receive Stock: {receivingItem.name}</h3>
                      <button onClick={() => setIsReceiveStockOpen(false)} className="text-gray-400 hover:text-gray-600">&times;</button>
                  </div>
                  <form onSubmit={confirmReceiveStock} className="p-6 space-y-4">
                      <div>
                          <label className="block text-sm font-bold text-gray-700 mb-1">Quantity</label>
                          <input type="number" step="0.01" required className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500 outline-none" value={receiveQty} onChange={e => setReceiveQty(e.target.value)} />
                      </div>
                      <div>
                          <label className="block text-sm font-bold text-gray-700 mb-1">Cost Per Unit</label>
                          <input type="number" step="0.01" required className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500 outline-none" value={receiveCost} onChange={e => setReceiveCost(e.target.value)} />
                      </div>
                      <div>
                          <label className="block text-sm font-bold text-gray-700 mb-1">Supplier (Batch Source)</label>
                          <input type="text" className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500 outline-none" value={receiveSupplier} onChange={e => setReceiveSupplier(e.target.value)} placeholder="e.g. Farm Fresh #1023" />
                          <p className="text-xs text-gray-400 mt-1">Specific supplier or invoice # for this batch.</p>
                      </div>
                      <button type="submit" className="w-full bg-primary-600 text-white py-3 rounded-xl font-bold shadow-lg hover:bg-primary-700 transition-all">Confirm Receipt</button>
                  </form>
              </div>
          </div>
      )}

      {/* Delete Confirmation Modal */}
      {itemToDelete && (
          <div className="fixed inset-0 bg-black bg-opacity-70 z-[70] flex items-center justify-center p-4 animate-[fadeIn_0.2s_ease-out]">
              <div className="bg-white rounded-xl p-6 max-w-sm w-full shadow-2xl animate-pop text-center">
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4 text-red-600">
                      <i className="fas fa-trash-alt text-2xl"></i>
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">Confirm Deletion</h3>
                  <p className="text-gray-500 mb-6 text-sm">
                      Are you sure you want to delete this item? This will remove all associated stock records permanently.
                  </p>
                  <div className="flex gap-3">
                      <button 
                          onClick={() => setItemToDelete(null)}
                          className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-lg font-bold hover:bg-gray-200 transition-colors"
                      >
                          Cancel
                      </button>
                      <button 
                          onClick={confirmDeleteItem}
                          className="flex-1 py-2.5 bg-red-600 text-white rounded-lg font-bold hover:bg-red-700 shadow-md transition-colors"
                      >
                          Delete
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* Batches View Modal */}
      {viewingBatchesItem && (
        <div className="fixed inset-0 bg-black bg-opacity-70 z-50 flex items-center justify-center p-4 animate-[fadeIn_0.2s_ease-out]">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden animate-pop flex flex-col max-h-[90vh]">
                <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                    <h3 className="font-bold text-lg text-gray-800">Stock Batches: {viewingBatchesItem.name}</h3>
                    <button onClick={() => setViewingBatchesItem(null)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
                </div>
                <div className="p-0 overflow-y-auto custom-scrollbar">
                    <table className="w-full text-left text-sm border-collapse">
                        <thead className="bg-gray-50 text-gray-500 font-bold text-xs uppercase sticky top-0 z-10 shadow-sm">
                            <tr>
                                <th className="px-6 py-3 border-b border-gray-200">Date Received</th>
                                <th className="px-6 py-3 border-b border-gray-200">Supplier/Source</th>
                                <th className="px-6 py-3 border-b border-gray-200 text-right">Cost Price</th>
                                <th className="px-6 py-3 border-b border-gray-200 text-right">Remaining Qty</th>
                                <th className="px-6 py-3 border-b border-gray-200 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {[...(viewingBatchesItem.batches || [])]
                                .sort((a,b) => new Date(a.dateAdded).getTime() - new Date(b.dateAdded).getTime())
                                .map((batch, idx) => (
                                <tr key={batch.id} className={`hover:bg-gray-50 transition-colors ${idx === 0 ? 'bg-green-50/40' : ''}`}>
                                    <td className="px-6 py-3">
                                        <div className="font-medium text-gray-900">{new Date(batch.dateAdded).toLocaleDateString()}</div>
                                        <div className="text-xs text-gray-500">{new Date(batch.dateAdded).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div>
                                        {idx === 0 && <span className="inline-block mt-1 text-[9px] bg-green-200 text-green-800 px-1.5 py-0.5 rounded font-bold uppercase tracking-wide">Next to Sell (FIFO)</span>}
                                    </td>
                                    <td className="px-6 py-3 text-gray-700">{batch.supplier || <span className="text-gray-400 italic">Unknown</span>}</td>
                                    <td className="px-6 py-3 text-right font-medium">R{batch.costPrice.toFixed(2)}</td>
                                    <td className="px-6 py-3 text-right font-bold text-gray-800">{batch.quantity}</td>
                                    <td className="px-6 py-3 text-right">
                                        <button 
                                            onClick={() => handleDeleteBatch(viewingBatchesItem, batch.id)} 
                                            className="text-gray-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-lg transition-colors"
                                            title="Delete Batch"
                                        >
                                            <i className="fas fa-trash-alt"></i>
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {(!viewingBatchesItem.batches || viewingBatchesItem.batches.length === 0) && (
                                <tr>
                                    <td colSpan={5} className="text-center py-8 text-gray-400">No active batches found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <div className="bg-gray-50 px-6 py-3 border-t border-gray-100 flex justify-between items-center text-xs text-gray-500">
                    <div>
                        Current Total Stock: <span className="font-bold text-gray-800">{viewingBatchesItem.currentStockLevel}</span>
                    </div>
                    <div>
                        FIFO Strategy Active
                    </div>
                </div>
            </div>
        </div>
      )}

      {/* Add Item Modal with Image Upload */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] animate-pop">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-lg text-gray-800">Add Inventory Item</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-200 transition-colors">&times;</button>
            </div>
            
            <div className="p-6 overflow-y-auto custom-scrollbar">
                {/* Category Toggle */}
                <div className="flex p-1 bg-gray-100 rounded-lg mb-6">
                    <button type="button" onClick={() => setAddItemCategory('meat')} className={`flex-1 py-2 text-sm font-bold rounded-md transition-all ${addItemCategory === 'meat' ? 'bg-white text-primary-600 shadow-sm' : 'text-gray-500'}`}>Meat</button>
                    <button type="button" onClick={() => setAddItemCategory('grocery')} className={`flex-1 py-2 text-sm font-bold rounded-md transition-all ${addItemCategory === 'grocery' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500'}`}>Grocery</button>
                </div>

                <form onSubmit={handleAddItem} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Image Upload Section */}
                  <div className="col-span-2 mb-2">
                      <label className="block text-sm font-medium text-gray-700 mb-2">Product Image (Optional)</label>
                      <div className="flex items-center gap-4">
                          <div className="w-20 h-20 rounded-lg bg-gray-100 border border-gray-300 flex items-center justify-center overflow-hidden relative group cursor-pointer">
                              {imagePreview ? (
                                  <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                              ) : (
                                  <i className="fas fa-camera text-gray-400 text-2xl"></i>
                              )}
                              <input type="file" accept="image/*" onChange={handleImageChange} className="absolute inset-0 opacity-0 cursor-pointer" />
                          </div>
                          <div className="text-xs text-gray-500">
                              <p>Click to upload.</p>
                              <p>Max size 2MB.</p>
                          </div>
                      </div>
                  </div>

                  <div className="col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Item Name</label>
                      <input name="name" placeholder="e.g. T-Bone Steak" required className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-primary-500" />
                  </div>
                  <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                      <select name="type" className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none">
                      {(addItemCategory === 'meat' ? BUTCHERY_CUTS : GROCERY_TYPES).map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                  </div>
                  <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Supplier</label>
                      <input name="supplier" required className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                  </div>
                  
                  {addItemCategory === 'grocery' && (
                      <>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Flavor (Opt)</label>
                            <input name="flavor" className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Size (Opt)</label>
                            <input name="size" className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                        </div>
                      </>
                  )}

                  <div className="col-span-2 border-t border-gray-100 my-2"></div>
                  
                  <div>
                     <label className="block text-sm font-medium text-gray-700 mb-1">Stock</label>
                     <input name="stock" type="number" min="0" step="0.01" required className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                  </div>
                  <div>
                     <label className="block text-sm font-medium text-gray-700 mb-1">Max Capacity</label>
                     <input name="max" type="number" min="0" step="0.01" required className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                  </div>
                  <div>
                     <label className="block text-sm font-medium text-gray-700 mb-1">Min Alert</label>
                     <input name="min" type="number" min="0" step="0.01" required className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                  </div>
                  <div>
                     <label className="block text-sm font-medium text-gray-700 mb-1">Cost Price</label>
                     <input name="cost" type="number" min="0" step="0.01" required className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                  </div>
                  <div>
                     <label className="block text-sm font-medium text-gray-700 mb-1">Selling Price</label>
                     <input name="price" type="number" min="0" step="0.01" required className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none" />
                  </div>
                  
                  <div className="col-span-2 flex justify-end gap-3 mt-4">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-gray-600 bg-gray-100 rounded-lg font-medium">Cancel</button>
                    <button type="submit" disabled={uploadingImage} className="bg-primary-600 text-white px-6 py-2 rounded-lg font-medium shadow-lg hover:bg-primary-700 disabled:opacity-50">
                        {uploadingImage ? 'Uploading...' : 'Save Item'}
                    </button>
                  </div>
                </form>
            </div>
          </div>
        </div>
      )}

      {/* NEW: Custom Loss Warning Modal */}
      {pendingAddItem && (
        <div className="fixed inset-0 bg-black bg-opacity-70 z-[70] flex items-center justify-center p-4 animate-[fadeIn_0.2s_ease-out]">
            <div className="bg-white rounded-xl p-6 max-w-sm w-full shadow-2xl animate-pop border-l-4 border-orange-500 relative">
                <button 
                    onClick={() => setPendingAddItem(null)}
                    className="absolute top-3 right-3 text-gray-400 hover:text-gray-600"
                >
                    <i className="fas fa-times"></i>
                </button>
                <div className="flex items-center gap-3 mb-3 text-orange-600">
                    <i className="fas fa-exclamation-triangle text-2xl"></i>
                    <h3 className="text-xl font-bold">Selling Below Cost</h3>
                </div>
                <p className="text-gray-600 mb-4 text-sm leading-relaxed">
                    You are about to add an item where the Selling Price is lower than the Cost Price.
                </p>
                <div className="bg-gray-50 rounded-lg p-3 mb-6 grid grid-cols-2 gap-4 text-sm">
                    <div>
                        <span className="block text-xs text-gray-500 uppercase font-bold">Cost</span>
                        <span className="font-bold text-gray-800">R{pendingAddItem.data.costPrice.toFixed(2)}</span>
                    </div>
                    <div>
                        <span className="block text-xs text-gray-500 uppercase font-bold">Selling Price</span>
                        <span className="font-bold text-red-600">R{pendingAddItem.data.pricePerUnit.toFixed(2)}</span>
                    </div>
                </div>
                <div className="flex gap-3">
                    <button 
                        onClick={() => setPendingAddItem(null)} 
                        className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-lg font-bold hover:bg-gray-200 transition-colors"
                    >
                        Edit Price
                    </button>
                    <button 
                        onClick={() => processAddItem(pendingAddItem.data, pendingAddItem.file)} 
                        className="flex-1 py-2.5 bg-orange-600 text-white rounded-lg font-bold hover:bg-orange-700 shadow-md transition-colors"
                    >
                        Confirm Add
                    </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};
