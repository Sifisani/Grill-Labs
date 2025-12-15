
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

  // Digital Receipt State
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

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

  const isSystemClosed = tradingStatus?.status === 'closed';
  const isBranchMissing = tradingStatus?.message === 'Branch not found';
  const canOverride = user?.role === 'owner' || user?.role === 'manager';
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

    // Capture cashier details
    const cashierName = user.firstName 
        ? `${user.firstName} ${user.lastName ? user.lastName.charAt(0) + '.' : ''}` 
        : user.email.split('@')[0];

    db.createSale({
      butcheryId: selectedButcheryId,
      cashierId: user.id,
      cashierName: cashierName,
      cashierRole: user.role,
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
        id: '' 
      })),
      customerEmail: customerEmail || undefined,
      customerPhone: customerPhone || undefined
    });
    setCart([]);
    setAmountTendered('');
    setPaymentMethod('cash');
    setCustomerEmail('');
    setCustomerPhone('');
    setShowConfirmModal(false);
    setIsMobileCartOpen(false); 
    setToast({ msg: 'Sale completed successfully!', type: 'success' });
    setTradingStatus(db.getTradingStatus(selectedButcheryId));
  };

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

  // --- Cart Component ---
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
                  <button 
                    onClick={() => removeFromCart(item.id)}
                    className="mr-2 text-gray-400 hover:text-red-500 hover:bg-red-50 w-8 h-8 flex items-center justify-center rounded-full transition-colors btn-interactive"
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
            <button onClick={() => setPaymentMethod('cash')} className={`flex-1 py-2 text-sm font-bold rounded-md transition-all duration-300 btn-interactive ${paymentMethod === 'cash' ? 'bg-white text-primary-600 shadow-md' : 'text-gray-500 hover:text-gray-700'}`}>
              <i className="fas fa-money-bill-wave mr-2"></i> Cash
            </button>
            <button onClick={() => setPaymentMethod('card')} className={`flex-1 py-2 text-sm font-bold rounded-md transition-all duration-300 btn-interactive ${paymentMethod === 'card' ? 'bg-white text-primary-600 shadow-md' : 'text-gray-500 hover:text-gray-700'}`}>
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
            {paymentMethod === 'cash' && (
              <div className="flex gap-2 mt-2 overflow-x-auto pb-1 scrollbar-hide">
                {[10, 20, 50, 100, 200].map(val => (
                  <button key={val} onClick={() => setAmountTendered(val.toString())} className="flex-shrink-0 bg-white border border-gray-200 px-3 py-1.5 rounded-lg text-xs font-bold text-gray-600 hover:bg-primary-50 hover:text-primary-600 hover:border-primary-200 transition-colors">R{val}</button>
                ))}
              </div>
            )}
          </div>

          {amountTendered && paymentMethod === 'cash' && (
            <div className="flex justify-between items-center p-3 rounded-lg bg-green-50 border border-green-100 animate-[pop_0.3s]">
              <span className="font-medium text-green-800">Change Due</span>
              <span className={`font-bold text-lg ${change < 0 ? 'text-red-500' : 'text-green-600'}`}>R{Math.max(0, change).toFixed(2)}</span>
            </div>
          )}

          <button onClick={handleCheckout} disabled={cart.length === 0 || isBlocked} className="btn-interactive w-full bg-gradient-to-r from-primary-600 to-primary-500 text-white py-4 rounded-xl font-bold text-lg shadow-lg shadow-primary-500/30 hover:shadow-primary-600/50 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none">Complete Sale</button>
        </div>
    </div>
  );

  return (
    <div className="h-[calc(100vh-140px)] flex flex-col md:flex-row gap-6 relative">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {isBlocked && (
        <div className="absolute inset-0 z-20 bg-gray-100 bg-opacity-80 backdrop-blur-sm flex flex-col items-center justify-center rounded-xl border border-red-200 animate-[fadeIn_0.5s]">
            <div className="bg-white p-8 rounded-2xl shadow-2xl text-center max-w-md border-t-4 border-red-500 animate-pop">
                {isBranchMissing ? (
                    <>
                        <div className="w-20 h-20 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-6"><i className="fas fa-store-slash text-3xl text-orange-600"></i></div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">No Branch Selected</h2>
                        {onSelectButchery && availableButcheries.length > 0 && (
                            <div className="mt-4 w-full">
                                <select className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 font-bold" onChange={(e) => onSelectButchery(e.target.value)} value={selectedButcheryId || ""}>
                                    <option value="" disabled>Select a branch...</option>
                                    {availableButcheries.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                </select>
                            </div>
                        )}
                    </>
                ) : (
                    <>
                        <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6"><i className="fas fa-lock text-3xl text-red-600"></i></div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">Sales Closed</h2>
                        <p className="text-gray-500 mb-4">{tradingStatus?.message}</p>
                        {canOverride && (
                            <button onClick={() => setForceOpen(true)} className="w-full btn-interactive bg-red-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg hover:bg-red-700 flex items-center justify-center gap-2"><i className="fas fa-unlock"></i> Force Open (Manager Override)</button>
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
               <input type="text" placeholder="Search products..." className="w-full pl-10 pr-10 py-3 rounded-xl border border-gray-200 shadow-sm focus:ring-2 focus:ring-primary-500 outline-none transition-all focus:scale-[1.01]" value={search} onChange={e => setSearch(e.target.value)} />
               <svg className="w-5 h-5 text-gray-400 absolute left-3 top-3.5 group-focus-within:text-primary-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
               {search && <button onClick={() => setSearch('')} className="absolute right-3 top-3 text-gray-400 hover:text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-full w-6 h-6 flex items-center justify-center transition-all animate-[pop_0.2s]"><i className="fas fa-times text-xs"></i></button>}
            </div>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar flex flex-col pb-24 md:pb-0">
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
                  className={`text-left bg-white rounded-xl shadow-sm border border-gray-100 flex flex-col h-40 justify-between animate-pop group disabled:cursor-not-allowed transform transition-all active:scale-95 active:ring-2 active:ring-primary-500 hover:shadow-md hover:border-primary-200 relative overflow-hidden ${isOutOfStock ? 'opacity-60 bg-gray-50' : ''}`}
                >
                  {/* Image Background */}
                  {item.imageUrl && (
                      <div className="absolute inset-0 z-0 opacity-20 group-hover:opacity-30 transition-opacity">
                          <img src={item.imageUrl} alt="" className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-500" />
                      </div>
                  )}
                  
                  <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-bl from-primary-50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none rounded-tr-xl z-10"></div>
                  
                  <div className="flex justify-between items-start w-full relative z-10 p-4">
                     <span className="text-[10px] font-bold uppercase text-primary-700 bg-white/90 backdrop-blur px-2 py-0.5 rounded-full shadow-sm">{item.type}</span>
                     <span className={`text-xs font-bold px-2 py-0.5 rounded-full shadow-sm ${item.currentStockLevel <= 0 ? 'text-white bg-red-500' : 'text-gray-700 bg-white/90'}`}>
                        {item.currentStockLevel <= 0 ? 'OUT' : `${item.currentStockLevel}${item.unitOfMeasure === 'unit' ? '' : 'kg'}`}
                     </span>
                  </div>
                  
                  <div className="p-4 relative z-10 bg-gradient-to-t from-white via-white/80 to-transparent pt-6">
                      <h3 className="font-bold text-gray-900 group-hover:text-primary-700 transition-colors line-clamp-1 leading-tight">{item.name}</h3>
                      <p className="text-lg font-bold text-gray-900">R{item.pricePerUnit.toFixed(2)}<span className="text-xs text-gray-400 font-normal">/unit</span></p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="hidden md:flex w-96 bg-white rounded-2xl shadow-xl flex-col overflow-hidden border border-gray-100 transform transition-transform">
         <CartContent />
      </div>

      {isMobileCartOpen && (
          <div className="md:hidden fixed inset-0 z-50 bg-white animate-[slideUp_0.3s_ease-out]">
              <CartContent isMobile={true} />
          </div>
      )}

      {/* Confirmation Modal with Digital Receipt */}
      {showConfirmModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-pop">
            <div className="p-6">
              <div className="text-center mb-6">
                <h3 className="text-xl font-bold text-gray-900">Confirm {paymentMethod === 'card' ? 'Card' : 'Cash'} Sale</h3>
                <p className="text-gray-500 text-sm">Review transaction details</p>
              </div>
              
              <div className="bg-primary-50 rounded-lg p-4 mb-4 space-y-2 border border-primary-100">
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

              {/* Digital Receipt Section */}
              <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-100">
                  <h4 className="text-xs font-bold text-gray-500 uppercase mb-3 flex items-center gap-2">
                      <i className="fas fa-receipt"></i> Digital Receipt (Optional)
                  </h4>
                  <div className="space-y-3">
                      <input 
                        type="email" 
                        placeholder="Customer Email" 
                        className="w-full text-sm p-2 border border-gray-300 rounded outline-none focus:border-primary-500"
                        value={customerEmail}
                        onChange={e => setCustomerEmail(e.target.value)}
                      />
                      <input 
                        type="tel" 
                        placeholder="Customer Phone (SMS)" 
                        className="w-full text-sm p-2 border border-gray-300 rounded outline-none focus:border-primary-500"
                        value={customerPhone}
                        onChange={e => setCustomerPhone(e.target.value)}
                      />
                  </div>
              </div>

              <div className="flex gap-3">
                <button onClick={() => setShowConfirmModal(false)} className="btn-interactive flex-1 px-4 py-3 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50">Cancel</button>
                <button onClick={finalizeSale} className="btn-interactive flex-1 px-4 py-3 bg-primary-600 text-white rounded-lg font-bold shadow-lg">Confirm & Send</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
