
import React, { useState, useEffect, useContext } from 'react';
import { db } from '../services/db';
import { InventoryItem, Butchery } from '../types';
import { AuthContext } from '../services/AuthContext';
import { Toast } from '../components/Toast';

interface POSProps {
  selectedButcheryId: string;
  onSelectButchery?: (id: string) => void;
}

interface CartItem extends InventoryItem {
  qty: number;
}

type PaymentMethod = 'cash' | 'card';

// Helper component for editable quantity
const QuantityInput = ({ 
  value, 
  onChange, 
  onBlurRemove, 
  step 
}: { 
  value: number, 
  onChange: (val: number) => void, 
  onBlurRemove: () => void,
  step: string
}) => {
  const [localVal, setLocalVal] = useState(value.toString());

  useEffect(() => {
    if (parseFloat(localVal) !== value) {
      setLocalVal(value.toString());
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    setLocalVal(v);
    const num = parseFloat(v);
    if (!isNaN(num) && num >= 0) {
      onChange(num);
    }
  };

  const handleBlur = () => {
    const num = parseFloat(localVal);
    if (isNaN(num) || num <= 0) {
      onBlurRemove(); 
    } else {
      setLocalVal(num.toString());
    }
  };

  return (
    <input 
      type="number"
      min="0"
      step={step}
      value={localVal}
      onChange={handleChange}
      onBlur={handleBlur}
      className="w-16 text-center font-bold text-gray-800 border border-gray-200 rounded py-1 px-1 focus:ring-2 focus:ring-primary-500 outline-none text-sm mx-1"
    />
  );
};

export const POS: React.FC<POSProps> = ({ selectedButcheryId, onSelectButchery }) => {
  const { user } = useContext(AuthContext);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [amountTendered, setAmountTendered] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [toast, setToast] = useState<{ msg: string, type: 'success' | 'error' } | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [tradingStatus, setTradingStatus] = useState<{ status: string, message: string } | null>(null);
  
  // Mobile UX State
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);

  // Customization State
  const [currentButchery, setCurrentButchery] = useState<Butchery | undefined>(undefined);
  const [availableButcheries, setAvailableButcheries] = useState<Butchery[]>([]);
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [customLayout, setCustomLayout] = useState<string[]>([]); 
  
  // Grid Config State
  const [gridColumns, setGridColumns] = useState<number>(0);
  const [itemsPerPage, setItemsPerPage] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [customizeTab, setCustomizeTab] = useState<'layout' | 'display'>('layout');

  // End of Day Report State
  const [showEoDModal, setShowEoDModal] = useState(false);
  const [eodReport, setEodReport] = useState<{ totalRevenue: number, cashSales: number, cardSales: number, transactionCount: number } | null>(null);
  const [isSendingReport, setIsSendingReport] = useState(false);

  // Emergency Override State
  const [forceOpen, setForceOpen] = useState(false);

  useEffect(() => {
    const load = () => {
      setInventory(db.getInventory(selectedButcheryId));
      setTradingStatus(db.getTradingStatus(selectedButcheryId));
      const butchery = db.getButcheryById(selectedButcheryId);
      setCurrentButchery(butchery);
      
      if (user) {
          setAvailableButcheries(db.getAllButcheriesForUser(user));
      }
      
      // Reset force open when butchery changes
      setForceOpen(false);
      
      if (butchery?.posSettings) {
          setGridColumns(butchery.posSettings.gridColumns);
          setItemsPerPage(butchery.posSettings.itemsPerPage);
      } else {
          setGridColumns(0);
          setItemsPerPage(0);
      }
    };
    load();
    const unsub = db.subscribe(load);
    return unsub;
  }, [selectedButcheryId, user]);

  const total = cart.reduce((acc, item) => acc + (item.pricePerUnit * item.qty), 0);

  useEffect(() => {
    if (paymentMethod === 'card') {
      setAmountTendered(total.toFixed(2));
    } else {
      setAmountTendered('');
    }
  }, [paymentMethod, total]);

  // Determine if system is effectively closed
  const isSystemClosed = tradingStatus?.status === 'closed';
  const isBranchMissing = tradingStatus?.message === 'Branch not found';
  const canOverride = user?.role === 'owner' || user?.role === 'manager';
  
  // The UI is blocked if: System says closed AND we haven't forced it open
  // BUT: If branch is missing, we ALWAYS block (can't sell without inventory source)
  const isBlocked = (isSystemClosed && !forceOpen) || isBranchMissing;

  const addToCart = (item: InventoryItem) => {
    if (isBlocked) {
       setToast({ msg: isBranchMissing ? 'Select a branch first.' : 'Sales are closed.', type: 'error' });
       return;
    }

    if (item.currentStockLevel <= 0) {
      setToast({ msg: 'Item is out of stock!', type: 'error' });
      return;
    }
    setCart(prev => {
      const exists = prev.find(c => c.id === item.id);
      if (exists) {
        if (exists.qty + 1 > item.currentStockLevel) {
            setToast({ msg: 'Not enough stock available', type: 'error' });
            return prev;
        }
        return prev.map(c => c.id === item.id ? { ...c, qty: c.qty + 1 } : c);
      }
      return [...prev, { ...item, qty: 1 }];
    });
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(c => c.id !== id));
  };

  const updateQty = (id: string, newQty: number, allowRemove = true) => {
    newQty = Number(newQty.toFixed(3));
    if (newQty <= 0 && allowRemove) {
      removeFromCart(id);
      return;
    }
    if (newQty < 0) return; 
    const item = inventory.find(i => i.id === id);
    if (item && newQty > item.currentStockLevel) {
        setToast({ msg: 'Exceeds available stock', type: 'error' });
        return;
    }
    setCart(prev => prev.map(c => c.id === id ? { ...c, qty: newQty } : c));
  };

  const change = paymentMethod === 'card' ? 0 : (amountTendered ? parseFloat(amountTendered) - total : 0);

  const handleCheckout = () => {
    if (!user) return;
    if (cart.length === 0) return;
    if (isBlocked) {
        setToast({ msg: 'Sales are closed.', type: 'error' });
        return;
    }
    
    if (paymentMethod === 'cash' && (!amountTendered || parseFloat(amountTendered) < total)) {
      setToast({ msg: 'Insufficient amount tendered', type: 'error' });
      return;
    }
    setShowConfirmModal(true);
  };

  const finalizeSale = () => {
    if (!user) return;
    const validItems = cart.filter(c => c.qty > 0);
    if (validItems.length === 0) {
        setToast({ msg: 'Cart is empty', type: 'error' });
        return;
    }
    db.createSale({
      butcheryId: selectedButcheryId,
      cashierId: user.id,
      totalAmount: total,
      amountTendered: parseFloat(amountTendered),
      changeGiven: change,
      paymentMethod: paymentMethod,
      items: validItems.map(c => ({
        inventoryItemId: c.id,
        quantity: c.qty,
        priceAtSale: c.pricePerUnit,
        costPrice: c.costPrice,
        name: c.name,
        type: c.type,
        id: '' // generated by db
      }))
    });
    setCart([]);
    setAmountTendered('');
    setPaymentMethod('cash');
    setShowConfirmModal(false);
    setIsMobileCartOpen(false); // Close mobile drawer
    setToast({ msg: 'Sale completed successfully!', type: 'success' });
    setTradingStatus(db.getTradingStatus(selectedButcheryId));
  };

  const handleOpenEoD = () => {
      const report = db.getEndOfDayReport(selectedButcheryId);
      setEodReport(report);
      setShowEoDModal(true);
  };

  const handleConfirmEoD = async () => {
      setIsSendingReport(true);
      await db.sendEndOfDayEmail(selectedButcheryId);
      setIsSendingReport(false);
      setShowEoDModal(false);
      setToast({ msg: 'End of Day Report Emailed Successfully!', type: 'success' });
  };

  // --- Grid Display Logic ---
  const getDisplayedItems = () => {
      let result = inventory;
      if (currentButchery?.posLayout && currentButchery.posLayout.length > 0) {
          result = currentButchery.posLayout
            .map(id => inventory.find(i => i.id === id))
            .filter(i => i !== undefined) as InventoryItem[];
      }
      return result.filter(i => 
        i.name.toLowerCase().includes(search.toLowerCase()) || 
        i.type.toLowerCase().includes(search.toLowerCase())
      );
  };

  const allItems = getDisplayedItems();
  const pageSize = itemsPerPage > 0 ? itemsPerPage : allItems.length;
  const totalPages = Math.ceil(allItems.length / pageSize);
  
  useEffect(() => {
      setCurrentPage(1);
  }, [search]);

  const displayedItems = itemsPerPage > 0 
      ? allItems.slice((currentPage - 1) * pageSize, currentPage * pageSize)
      : allItems;

  const nextPage = () => setCurrentPage(p => Math.min(p + 1, totalPages));
  const prevPage = () => setCurrentPage(p => Math.max(p - 1, 1));


  // --- Customization Handlers (Retained from previous) ---
  const openCustomization = () => {
      if (currentButchery?.posLayout && currentButchery.posLayout.length > 0) {
          setCustomLayout([...currentButchery.posLayout]);
      } else {
          setCustomLayout(inventory.map(i => i.id));
      }
      
      if (currentButchery?.posSettings) {
          setGridColumns(currentButchery.posSettings.gridColumns);
          setItemsPerPage(currentButchery.posSettings.itemsPerPage);
      } else {
          setGridColumns(0);
          setItemsPerPage(0);
      }
      setCustomizeTab('layout');
      setIsCustomizeOpen(true);
  };

  const saveCustomization = () => {
      db.updateButcheryLayout(selectedButcheryId, customLayout);
      db.updateButcherySettings(selectedButcheryId, { gridColumns, itemsPerPage });
      setToast({ msg: 'Grid layout updated successfully', type: 'success' });
      setIsCustomizeOpen(false);
  };

  const toggleLayoutItem = (id: string) => {
      if (customLayout.includes(id)) {
          setCustomLayout(prev => prev.filter(pid => pid !== id));
      } else {
          setCustomLayout(prev => [...prev, id]);
      }
  };

  const moveItem = (index: number, direction: 'up' | 'down') => {
      if (direction === 'up' && index === 0) return;
      if (direction === 'down' && index === customLayout.length - 1) return;
      const newLayout = [...customLayout];
      const swapIndex = direction === 'up' ? index - 1 : index + 1;
      [newLayout[index], newLayout[swapIndex]] = [newLayout[swapIndex], newLayout[index]];
      setCustomLayout(newLayout);
  };

  // Reusable Cart Content Component
  const CartContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className={`flex flex-col h-full ${isMobile ? 'bg-gray-50' : 'bg-white'}`}>
        <div className={`p-6 border-b border-gray-100 flex justify-between items-end ${isMobile ? 'bg-white sticky top-0 z-10 shadow-sm' : 'bg-gray-50'}`}>
          <div>
            <h2 className="text-xl font-bold text-gray-800">Current Sale</h2>
            <p className="text-sm text-gray-500">
               {cart.length > 0 ? `${cart.length} items added` : 'Ready to start'}
            </p>
          </div>
          <div className="flex gap-3">
            {cart.length > 0 && (
                <button 
                    onClick={() => setCart([])}
                    className="text-xs font-bold text-red-500 hover:text-red-700 uppercase tracking-wide bg-red-50 px-2 py-1 rounded"
                >
                    Clear
                </button>
            )}
            {isMobile && (
                <button onClick={() => setIsMobileCartOpen(false)} className="text-gray-400 hover:text-gray-600">
                    <i className="fas fa-times text-2xl"></i>
                </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-4 animate-[fadeIn_0.5s] p-8 border-2 border-dashed border-gray-200 rounded-xl m-2 bg-gray-50/50">
               <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-2">
                 <i className="fas fa-cash-register text-3xl text-gray-300"></i>
               </div>
               <div className="text-center">
                  <h3 className="font-bold text-gray-600 mb-1">Cart is Empty</h3>
                  <p className="text-xs text-gray-400">Select items from the grid to begin a transaction.</p>
               </div>
            </div>
          ) : (
            cart.map((item, idx) => {
              const unitLabel = item.unitOfMeasure === 'unit' ? 'ea' : 'kg';
              const isUnit = item.unitOfMeasure === 'unit';
              const step = isUnit ? "1" : "0.001";
              
              return (
                <div key={item.id} className="flex items-center justify-between bg-white border border-gray-100 p-3 rounded-lg animate-[slideUp_0.3s_ease-out] shadow-sm" style={{ animationDelay: `${idx * 30}ms` }}>
                  
                  {/* REMOVE BUTTON */}
                  <button 
                    onClick={() => removeFromCart(item.id)}
                    className="mr-2 text-gray-400 hover:text-red-500 hover:bg-red-50 w-8 h-8 flex items-center justify-center rounded-full transition-colors btn-interactive"
                    title="Remove item"
                  >
                    <i className="fas fa-trash-alt text-xs"></i>
                  </button>

                  <div className="flex-1 min-w-0 mr-2">
                    <p className="font-bold text-sm text-gray-900 line-clamp-1">{item.name}</p>
                    <p className="text-xs text-gray-500">R{item.pricePerUnit}/{unitLabel}</p>
                  </div>
                  <div className="flex items-center">
                     <button 
                        onClick={() => updateQty(item.id, item.qty - (isUnit ? 1 : 0.5))} 
                        className="w-8 h-8 bg-gray-50 border border-gray-200 rounded flex items-center justify-center hover:bg-red-50 hover:text-red-500 hover:border-red-200 text-gray-600 font-bold transition-colors btn-interactive text-sm"
                     >
                        -
                     </button>
                     
                     <QuantityInput 
                        value={item.qty}
                        onChange={(val) => updateQty(item.id, val, false)} 
                        onBlurRemove={() => updateQty(item.id, 0, true)}
                        step={step}
                     />

                     <button 
                        onClick={() => updateQty(item.id, item.qty + (isUnit ? 1 : 0.5))} 
                        className="w-8 h-8 bg-gray-50 border border-gray-200 rounded flex items-center justify-center hover:bg-green-50 hover:text-green-500 hover:border-green-200 text-gray-600 font-bold transition-colors btn-interactive text-sm"
                     >
                        +
                     </button>
                  </div>
                  <div className="w-16 text-right font-bold text-gray-900 text-sm">
                     R{(item.qty * item.pricePerUnit).toFixed(2)}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className={`p-6 bg-white border-t border-gray-100 space-y-4 shadow-[0_-10px_40px_rgba(0,0,0,0.05)] relative z-10 ${isMobile ? 'pb-20' : ''}`}>
          <div className="flex justify-between text-lg font-bold text-gray-800">
            <span>Total</span>
            <span className="text-primary-600 text-2xl">R{total.toFixed(2)}</span>
          </div>
          
          <div className="flex bg-gray-100 rounded-lg p-1">
            <button 
              onClick={() => setPaymentMethod('cash')}
              className={`flex-1 py-2 text-sm font-bold rounded-md transition-all duration-300 btn-interactive ${paymentMethod === 'cash' ? 'bg-white text-primary-600 shadow-md' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <i className="fas fa-money-bill-wave mr-2"></i> Cash
            </button>
            <button 
              onClick={() => setPaymentMethod('card')}
              className={`flex-1 py-2 text-sm font-bold rounded-md transition-all duration-300 btn-interactive ${paymentMethod === 'card' ? 'bg-white text-primary-600 shadow-md' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <i className="fas fa-credit-card mr-2"></i> Card
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
              {paymentMethod === 'cash' ? 'Amount Tendered' : 'Total Amount'}
            </label>
            <div className="relative group">
              <span className="absolute left-4 top-3 text-gray-400 font-medium group-focus-within:text-primary-500 transition-colors">R</span>
              <input 
                type="number" 
                className={`w-full pl-8 pr-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary-500 outline-none font-bold text-lg transition-all ${paymentMethod === 'card' ? 'bg-gray-100 text-gray-600 cursor-not-allowed' : 'bg-white'}`}
                placeholder="0.00"
                value={amountTendered}
                onChange={e => setAmountTendered(e.target.value)}
                readOnly={paymentMethod === 'card'}
              />
            </div>
            {/* Quick Cash Buttons */}
            {paymentMethod === 'cash' && (
              <div className="flex gap-2 mt-2 overflow-x-auto pb-1 scrollbar-hide">
                {[10, 20, 50, 100, 200].map(val => (
                  <button 
                    key={val}
                    onClick={() => setAmountTendered(val.toString())}
                    className="flex-shrink-0 bg-white border border-gray-200 px-3 py-1.5 rounded-lg text-xs font-bold text-gray-600 hover:bg-primary-50 hover:text-primary-600 hover:border-primary-200 transition-colors"
                  >
                    R{val}
                  </button>
                ))}
              </div>
            )}
          </div>

          {amountTendered && paymentMethod === 'cash' && (
            <div className="flex justify-between items-center p-3 rounded-lg bg-green-50 border border-green-100 animate-[pop_0.3s]">
              <span className="font-medium text-green-800">Change Due</span>
              <span className={`font-bold text-lg ${change < 0 ? 'text-red-500' : 'text-green-600'}`}>
                R{Math.max(0, change).toFixed(2)}
              </span>
            </div>
          )}

          <button 
            onClick={handleCheckout}
            disabled={cart.length === 0 || isBlocked}
            className="btn-interactive w-full bg-gradient-to-r from-primary-600 to-primary-500 text-white py-4 rounded-xl font-bold text-lg shadow-lg shadow-primary-500/30 hover:shadow-primary-600/50 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none"
          >
            Complete Sale
          </button>
        </div>
    </div>
  );

  return (
    <div className="h-[calc(100vh-140px)] flex flex-col md:flex-row gap-6 relative">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {/* Closed Overlay */}
      {isBlocked && (
        <div className="absolute inset-0 z-20 bg-gray-100 bg-opacity-80 backdrop-blur-sm flex flex-col items-center justify-center rounded-xl border border-red-200 animate-[fadeIn_0.5s]">
            <div className="bg-white p-8 rounded-2xl shadow-2xl text-center max-w-md border-t-4 border-red-500 animate-pop">
                {isBranchMissing ? (
                    <>
                        <div className="w-20 h-20 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-6">
                           <i className="fas fa-store-slash text-3xl text-orange-600"></i>
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">No Branch Selected</h2>
                        <p className="text-gray-500 mb-4">Please select a butchery branch to start selling.</p>
                        
                        {onSelectButchery && availableButcheries.length > 0 && (
                            <div className="mt-4 w-full">
                                <select 
                                    className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 font-bold"
                                    onChange={(e) => onSelectButchery(e.target.value)}
                                    value={selectedButcheryId || ""}
                                >
                                    <option value="" disabled>Select a branch...</option>
                                    {availableButcheries.map(b => (
                                        <option key={b.id} value={b.id}>{b.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}
                        {availableButcheries.length === 0 && (
                            <p className="text-xs text-red-500 font-bold mt-2">No branches available. Ask an owner to create one.</p>
                        )}
                    </>
                ) : (
                    <>
                        <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                           <i className="fas fa-lock text-3xl text-red-600"></i>
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">Sales Closed</h2>
                        <p className="text-gray-500 mb-4">{tradingStatus?.message || 'Current time is outside trading hours'}</p>
                        <div className="bg-gray-50 p-2 rounded text-xs text-gray-400 font-mono mb-6">
                            System Time: {new Date().toLocaleTimeString()}
                        </div>
                        
                        {canOverride && (
                            <button 
                                onClick={() => setForceOpen(true)}
                                className="w-full btn-interactive bg-red-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg hover:bg-red-700 flex items-center justify-center gap-2"
                            >
                                <i className="fas fa-unlock"></i> Force Open (Manager Override)
                            </button>
                        )}
                    </>
                )}
            </div>
        </div>
      )}

      {/* Product Grid */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <div className="mb-4 flex justify-between items-center animate-pop">
          <div className="flex gap-2 flex-1 items-center">
            <div className="relative flex-1 max-w-md group">
               <input 
                 type="text" 
                 placeholder="Search products..." 
                 className="w-full pl-10 pr-10 py-3 rounded-xl border border-gray-200 shadow-sm focus:ring-2 focus:ring-primary-500 outline-none transition-all focus:scale-[1.01]"
                 value={search}
                 onChange={e => setSearch(e.target.value)}
               />
               <svg className="w-5 h-5 text-gray-400 absolute left-3 top-3.5 group-focus-within:text-primary-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
               
               {/* New: Clear Search Button */}
               {search && (
                   <button 
                     onClick={() => setSearch('')}
                     className="absolute right-3 top-3 text-gray-400 hover:text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-full w-6 h-6 flex items-center justify-center transition-all animate-[pop_0.2s]"
                   >
                       <i className="fas fa-times text-xs"></i>
                   </button>
               )}
            </div>
            {user && (
                <button 
                  onClick={openCustomization}
                  className="btn-interactive bg-white border border-gray-200 text-gray-500 hover:text-primary-600 hover:border-primary-200 p-3 rounded-xl shadow-sm transition-colors"
                  title="Customize Grid Layout"
                >
                    <i className="fas fa-cog"></i>
                </button>
            )}
          </div>

          <div className="flex items-center gap-3">
              {/* End of Day Button */}
              {user && (
                  <button 
                    onClick={handleOpenEoD}
                    className="bg-gray-800 text-white px-4 py-2.5 rounded-lg text-sm font-bold shadow-sm hover:bg-gray-700 transition-colors flex items-center gap-2"
                  >
                      <i className="fas fa-file-invoice"></i>
                      <span className="hidden sm:inline">Close Day</span>
                  </button>
              )}

              {forceOpen ? (
                   <div className="bg-red-100 text-red-800 px-4 py-2 rounded-full text-sm font-bold flex items-center animate-pulse ml-2">
                        <i className="fas fa-exclamation-circle mr-2"></i>
                        <span className="hidden sm:inline">Override Active</span>
                        <span className="sm:hidden">Override</span>
                    </div>
              ) : tradingStatus?.status?.toLowerCase() === 'open' && (
                <div className="bg-green-100 text-green-800 px-4 py-2 rounded-full text-sm font-bold flex items-center animate-pulse ml-2">
                    <span className="w-2 h-2 bg-green-600 rounded-full mr-2"></span>
                    <span className="hidden sm:inline">Sales Open</span>
                    <span className="sm:hidden">Open</span>
                </div>
              )}
          </div>
        </div>
        
        {/* Added bottom padding for mobile bar */}
        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar flex flex-col pb-24 md:pb-0">
          {displayedItems.length === 0 && (
              <div className="flex flex-col items-center justify-center flex-1 text-gray-400">
                  <i className="fas fa-search text-4xl mb-4 opacity-50"></i>
                  <p>No items found.</p>
                  <button onClick={openCustomization} className="mt-2 text-primary-600 hover:underline text-sm font-bold">Check hidden items?</button>
              </div>
          )}
          
          <div 
             className={`grid gap-4 pb-4 ${gridColumns > 0 ? '' : 'grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'}`}
             style={gridColumns > 0 ? { gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))` } : {}}
          >
            {displayedItems.map((item, idx) => {
              const unitLabel = item.unitOfMeasure === 'unit' ? 'ea' : 'kg';
              const isOutOfStock = item.currentStockLevel <= 0;
              return (
                <button 
                  key={item.id}
                  onClick={() => addToCart(item)}
                  disabled={isBlocked || isOutOfStock}
                  style={{ animationDelay: `${idx * 30}ms` }}
                  className={`text-left bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col h-32 justify-between animate-pop group disabled:cursor-not-allowed transform transition-all active:scale-95 active:ring-2 active:ring-primary-500 hover:shadow-md hover:border-primary-200 relative overflow-hidden ${isOutOfStock ? 'opacity-60 bg-gray-50' : ''}`}
                >
                  <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-bl from-primary-50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none rounded-tr-xl"></div>
                  
                  <div className="flex justify-between items-start w-full relative z-10">
                     <span className="text-[10px] font-bold uppercase text-primary-700 bg-primary-50 px-2 py-0.5 rounded-full">{item.type}</span>
                     <span className={`text-xs font-bold ${item.currentStockLevel <= 0 ? 'text-red-500' : item.currentStockLevel < 5 ? 'text-orange-500' : 'text-gray-400'}`}>
                        {item.currentStockLevel <= 0 ? 'OUT OF STOCK' : `${item.currentStockLevel}${item.unitOfMeasure === 'unit' ? '' : 'kg'}`}
                     </span>
                  </div>
                  <h3 className="font-bold text-gray-900 group-hover:text-primary-700 transition-colors line-clamp-2 leading-tight relative z-10">{item.name}</h3>
                  <p className="text-lg font-bold text-gray-900 relative z-10">R{item.pricePerUnit.toFixed(2)}<span className="text-xs text-gray-400 font-normal">/{unitLabel}</span></p>
                </button>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {itemsPerPage > 0 && totalPages > 1 && (
              <div className="flex justify-between items-center p-4 mt-auto border-t border-gray-100">
                  <button 
                    onClick={prevPage} 
                    disabled={currentPage === 1}
                    className="px-4 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50 font-bold text-sm"
                  >
                      <i className="fas fa-chevron-left mr-2"></i> Prev
                  </button>
                  <span className="text-sm text-gray-500 font-bold">
                      Page {currentPage} of {totalPages}
                  </span>
                  <button 
                    onClick={nextPage} 
                    disabled={currentPage === totalPages}
                    className="px-4 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50 font-bold text-sm"
                  >
                      Next <i className="fas fa-chevron-right ml-2"></i>
                  </button>
              </div>
          )}
        </div>
      </div>

      {/* Desktop Cart Sidebar */}
      <div className="hidden md:flex w-96 bg-white rounded-2xl shadow-xl flex-col overflow-hidden border border-gray-100 transform transition-transform">
         <CartContent />
      </div>

      {/* Mobile Sticky Bottom Bar (Summary) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-[0_-5px_20px_rgba(0,0,0,0.1)] p-4 flex justify-between items-center z-40 animate-[slideUp_0.3s_ease-out]">
          <div className="flex items-center gap-3">
              <div className="bg-gray-100 rounded-full w-10 h-10 flex items-center justify-center relative">
                  <i className="fas fa-shopping-cart text-gray-600"></i>
                  {cart.length > 0 && <span className="absolute -top-1 -right-1 bg-primary-600 text-white text-[10px] w-5 h-5 flex items-center justify-center rounded-full font-bold">{cart.length}</span>}
              </div>
              <div>
                  <div className="text-xs text-gray-500 font-bold uppercase">Total</div>
                  <div className="text-xl font-bold text-gray-900 leading-none">R{total.toFixed(2)}</div>
              </div>
          </div>
          <button 
            onClick={() => setIsMobileCartOpen(true)}
            className="bg-gradient-to-r from-primary-600 to-primary-500 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-primary-600/30 active:scale-95 transition-all"
          >
              View Cart
          </button>
      </div>

      {/* Mobile Full Screen Cart Modal */}
      {isMobileCartOpen && (
          <div className="md:hidden fixed inset-0 z-50 bg-white animate-[slideUp_0.3s_ease-out]">
              <CartContent isMobile={true} />
          </div>
      )}

      {/* End of Day Report Modal */}
      {showEoDModal && eodReport && (
          <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4 animate-[fadeIn_0.2s_ease-out]">
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-pop">
                  <div className="bg-primary-600 p-6 text-center">
                      <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4 backdrop-blur-sm">
                          <i className="fas fa-chart-line text-3xl text-white"></i>
                      </div>
                      <h3 className="text-xl font-bold text-white">End of Day Report</h3>
                      <p className="text-primary-100 text-sm mt-1">{new Date().toLocaleDateString()}</p>
                  </div>
                  
                  <div className="p-6 space-y-4">
                      <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                          <span className="text-gray-500 font-bold text-sm">Total Revenue</span>
                          <span className="text-xl font-extrabold text-gray-900">R{eodReport.totalRevenue.toFixed(2)}</span>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                          <div className="p-3 border border-gray-100 rounded-lg text-center">
                              <p className="text-xs text-gray-400 font-bold uppercase mb-1">Cash</p>
                              <p className="font-bold text-green-600">R{eodReport.cashSales.toFixed(2)}</p>
                          </div>
                          <div className="p-3 border border-gray-100 rounded-lg text-center">
                              <p className="text-xs text-gray-400 font-bold uppercase mb-1">Card</p>
                              <p className="font-bold text-blue-600">R{eodReport.cardSales.toFixed(2)}</p>
                          </div>
                      </div>

                      <div className="text-center text-xs text-gray-400">
                          {eodReport.transactionCount} transactions processed today.
                      </div>

                      <div className="flex gap-3 mt-4">
                          <button 
                              onClick={() => setShowEoDModal(false)}
                              className="flex-1 py-3 border border-gray-200 rounded-xl text-gray-600 font-bold text-sm hover:bg-gray-50"
                          >
                              Cancel
                          </button>
                          <button 
                              onClick={handleConfirmEoD}
                              disabled={isSendingReport}
                              className="flex-1 py-3 bg-primary-600 text-white rounded-xl font-bold text-sm shadow-lg hover:bg-primary-700 disabled:opacity-50"
                          >
                              {isSendingReport ? 'Sending...' : 'Email Report'}
                          </button>
                      </div>
                  </div>
              </div>
          </div>
      )}

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-pop">
            <div className="p-6">
              <div className="text-center mb-6">
                <div className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-3 animate-bounce ${paymentMethod === 'card' ? 'bg-blue-100 text-blue-600' : 'bg-green-100 text-green-600'}`}>
                  {paymentMethod === 'card' ? (
                    <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                  ) : (
                    <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  )}
                </div>
                <h3 className="text-xl font-bold text-gray-900">Confirm {paymentMethod === 'card' ? 'Card' : 'Cash'} Sale</h3>
              </div>
              
              <div className="mb-4">
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Items ({cart.length})</h4>
                <div className="bg-gray-50 rounded-lg border border-gray-100 max-h-48 overflow-y-auto custom-scrollbar">
                  {cart.map((item) => {
                     const unitLabel = item.unitOfMeasure === 'unit' ? 'ea' : 'kg';
                     return (
                    <div key={item.id} className="flex justify-between items-center p-3 border-b border-gray-200 last:border-0 text-sm">
                      <div className="flex-1 pr-2">
                        <div className="font-medium text-gray-900">{item.name}</div>
                        <div className="text-xs text-gray-500">{item.qty} {unitLabel} @ R{item.pricePerUnit.toFixed(2)}/{unitLabel}</div>
                      </div>
                      <div className="font-bold text-gray-900">
                        R{(item.qty * item.pricePerUnit).toFixed(2)}
                      </div>
                    </div>
                  )})}
                </div>
              </div>
              
              <div className="bg-primary-50 rounded-lg p-4 mb-6 space-y-2 border border-primary-100">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Total Amount</span>
                  <span className="font-bold text-gray-900">R{total.toFixed(2)}</span>
                </div>
                {paymentMethod === 'cash' && (
                  <div className="border-t border-primary-200 pt-2 flex justify-between text-base">
                    <span className="font-bold text-primary-800">Change Due</span>
                    <span className="font-bold text-green-600">R{change.toFixed(2)}</span>
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => setShowConfirmModal(false)}
                  className="btn-interactive flex-1 px-4 py-3 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button 
                  onClick={finalizeSale}
                  className="btn-interactive flex-1 px-4 py-3 bg-primary-600 text-white rounded-lg font-bold shadow-lg"
                >
                  Confirm Sale
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Grid Customization Modal */}
      {isCustomizeOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-[60] p-4 animate-[fadeIn_0.2s_ease-out]">
              <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl h-[80vh] flex flex-col overflow-hidden animate-pop">
                  <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                      <div>
                        <h3 className="font-bold text-lg text-gray-900">Customize Grid</h3>
                        <p className="text-xs text-gray-500">Tailor the POS layout for this device.</p>
                      </div>
                      <button onClick={() => setIsCustomizeOpen(false)} className="text-gray-400 hover:text-gray-600 btn-interactive rounded-full p-2">
                          <i className="fas fa-times text-xl"></i>
                      </button>
                  </div>

                  {/* Settings Tabs */}
                  <div className="flex bg-gray-50 border-b border-gray-100">
                      <button 
                        onClick={() => setCustomizeTab('layout')}
                        className={`flex-1 py-3 text-sm font-bold border-b-2 transition-colors ${customizeTab === 'layout' ? 'border-primary-600 text-primary-700 bg-white' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                      >
                         <i className="fas fa-th-large mr-2"></i> Item Selection & Ordering
                      </button>
                      <button 
                        onClick={() => setCustomizeTab('display')}
                        className={`flex-1 py-3 text-sm font-bold border-b-2 transition-colors ${customizeTab === 'display' ? 'border-primary-600 text-primary-700 bg-white' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                      >
                         <i className="fas fa-desktop mr-2"></i> Display Density
                      </button>
                  </div>
                  
                  {customizeTab === 'layout' ? (
                      <div className="flex-1 overflow-hidden flex p-4 gap-6 bg-gray-50">
                          
                          {/* Left: Available / Hidden Items */}
                          <div className="flex-1 bg-white rounded-lg border border-gray-200 shadow-sm flex flex-col overflow-hidden">
                              <div className="p-3 border-b border-gray-100 bg-gray-50 font-bold text-sm text-gray-600 flex justify-between items-center">
                                  <span>Available Items</span>
                                  <span className="text-xs font-normal bg-gray-200 px-2 py-0.5 rounded-full">{inventory.length - customLayout.length} hidden</span>
                              </div>
                              <div className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar">
                                  {inventory
                                    .filter(i => !customLayout.includes(i.id))
                                    .sort((a,b) => a.name.localeCompare(b.name))
                                    .map(item => (
                                      <div 
                                        key={item.id} 
                                        onClick={() => toggleLayoutItem(item.id)}
                                        className="p-3 border border-gray-100 rounded-lg hover:border-primary-300 hover:bg-primary-50 cursor-pointer flex justify-between items-center group transition-all"
                                      >
                                          <div>
                                            <div className="font-bold text-gray-700 text-sm">{item.name}</div>
                                            <div className="text-xs text-gray-400 uppercase">{item.type}</div>
                                          </div>
                                          <i className="fas fa-plus text-gray-300 group-hover:text-primary-500"></i>
                                      </div>
                                  ))}
                                  {inventory.filter(i => !customLayout.includes(i.id)).length === 0 && (
                                      <div className="text-center py-8 text-gray-400 text-xs italic">All items are visible on the grid</div>
                                  )}
                              </div>
                          </div>

                          {/* Center: Instructions / Arrow */}
                          <div className="flex flex-col justify-center items-center text-gray-300">
                              <i className="fas fa-exchange-alt text-xl"></i>
                          </div>

                          {/* Right: Grid Layout Order */}
                          <div className="flex-1 bg-white rounded-lg border border-primary-200 shadow-md flex flex-col overflow-hidden">
                              <div className="p-3 border-b border-primary-100 bg-primary-50 font-bold text-sm text-primary-800 flex justify-between items-center">
                                  <span>Grid Display Order</span>
                                  <span className="text-xs font-normal bg-primary-200 px-2 py-0.5 rounded-full text-primary-900">{customLayout.length} visible</span>
                              </div>
                              <div className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar relative">
                                  {customLayout.map((id, index) => {
                                      const item = inventory.find(i => i.id === id);
                                      if (!item) return null;
                                      return (
                                        <div key={id} className="p-2 border border-gray-200 rounded-lg bg-white flex items-center justify-between group hover:shadow-sm">
                                            <div className="flex items-center gap-3">
                                                <div className="bg-gray-100 text-gray-500 w-6 h-6 rounded flex items-center justify-center text-xs font-bold">
                                                    {index + 1}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-sm text-gray-800">{item.name}</div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1">
                                                <button 
                                                    onClick={(e) => { e.stopPropagation(); moveItem(index, 'up'); }}
                                                    disabled={index === 0}
                                                    className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-500 hover:text-gray-800 disabled:opacity-20"
                                                >
                                                    <i className="fas fa-chevron-up"></i>
                                                </button>
                                                <button 
                                                    onClick={(e) => { e.stopPropagation(); moveItem(index, 'down'); }}
                                                    disabled={index === customLayout.length - 1}
                                                    className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-500 hover:text-gray-800 disabled:opacity-20"
                                                >
                                                    <i className="fas fa-chevron-down"></i>
                                                </button>
                                                <div className="w-px h-4 bg-gray-200 mx-1"></div>
                                                <button 
                                                    onClick={(e) => { e.stopPropagation(); toggleLayoutItem(id); }}
                                                    className="w-7 h-7 flex items-center justify-center rounded hover:bg-red-50 text-gray-300 hover:text-red-500 transition-colors"
                                                >
                                                    <i className="fas fa-times"></i>
                                                </button>
                                            </div>
                                        </div>
                                      );
                                  })}
                                  {customLayout.length === 0 && (
                                      <div className="text-center py-8 text-red-400 text-xs italic">
                                          <i className="fas fa-exclamation-circle mb-2 block text-2xl"></i>
                                          Grid is empty. Nothing will be shown.
                                      </div>
                                  )}
                              </div>
                          </div>
                      </div>
                  ) : (
                      <div className="flex-1 p-8 bg-gray-50 flex flex-col gap-8">
                          {/* Display Settings UI */}
                          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm max-w-2xl mx-auto w-full">
                              <h4 className="font-bold text-gray-900 mb-6 flex items-center gap-2">
                                  <i className="fas fa-border-all text-primary-500"></i> Grid Configuration
                              </h4>
                              
                              <div className="space-y-6">
                                  <div>
                                      <label className="block text-sm font-bold text-gray-700 mb-3">
                                          Columns per Row
                                      </label>
                                      <div className="flex gap-3 overflow-x-auto pb-2">
                                          <button 
                                            onClick={() => setGridColumns(0)}
                                            className={`px-4 py-3 rounded-lg border-2 font-bold text-sm transition-all ${gridColumns === 0 ? 'border-primary-500 bg-primary-50 text-primary-700 shadow-sm' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'}`}
                                          >
                                            Auto (Responsive)
                                          </button>
                                          {[2, 3, 4, 5, 6].map(cols => (
                                              <button 
                                                key={cols}
                                                onClick={() => setGridColumns(cols)}
                                                className={`w-12 h-12 flex items-center justify-center rounded-lg border-2 font-bold text-lg transition-all ${gridColumns === cols ? 'border-primary-500 bg-primary-50 text-primary-700 shadow-sm' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'}`}
                                              >
                                                  {cols}
                                              </button>
                                          ))}
                                      </div>
                                  </div>

                                  <div className="border-t border-gray-100 pt-6">
                                      <label className="block text-sm font-bold text-gray-700 mb-3">
                                          Items per Page
                                      </label>
                                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                          <button 
                                            onClick={() => setItemsPerPage(0)}
                                            className={`py-3 rounded-lg border-2 font-bold text-sm transition-all ${itemsPerPage === 0 ? 'border-primary-500 bg-primary-50 text-primary-700 shadow-sm' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'}`}
                                          >
                                            Show All
                                          </button>
                                          {[12, 24, 48].map(num => (
                                              <button 
                                                key={num}
                                                onClick={() => setItemsPerPage(num)}
                                                className={`py-3 rounded-lg border-2 font-bold text-sm transition-all ${itemsPerPage === num ? 'border-primary-500 bg-primary-50 text-primary-700 shadow-sm' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'}`}
                                              >
                                                  {num} Items
                                              </button>
                                          ))}
                                      </div>
                                  </div>
                              </div>
                          </div>
                      </div>
                  )}

                  <div className="p-4 bg-white border-t border-gray-100 flex justify-end gap-3">
                      <button onClick={() => setIsCustomizeOpen(false)} className="px-4 py-2 text-gray-600 font-medium hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                      <button onClick={saveCustomization} className="bg-primary-600 text-white px-6 py-2 rounded-lg font-bold shadow hover:bg-primary-700 transition-all transform hover:-translate-y-0.5">
                          Save Configuration
                      </button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};
