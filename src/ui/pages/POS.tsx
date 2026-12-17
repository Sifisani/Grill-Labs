import React, { useState, useEffect, useContext, useRef, useMemo } from 'react';
import { db } from '@infra/db';
import { InventoryItem, Butchery, Sale } from '@core/domain/types';
import { useAuthStore } from '@infra/store/authStore';
import { Toast } from '../components/Toast';
import { catalogService } from '@infra/services/catalogService';

interface POSProps {
  selectedButcheryId: string;
  onSelectButchery?: (id: string) => void;
}

interface CartItem extends InventoryItem {
  qty: number;
}

export const POS: React.FC<POSProps> = ({ selectedButcheryId }) => {
  const { user } = useAuthStore();
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  
  // Modals
  const [weightModal, setWeightModal] = useState<InventoryItem | null>(null);
  const [tempWeight, setTempWeight] = useState('');
  const [paymentModal, setPaymentModal] = useState(false);
  const [amountTendered, setAmountTendered] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card'>('cash');
  const [successModal, setSuccessModal] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);

  const [toast, setToast] = useState<any>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handlePrintReceipt = () => {
      if (!lastSale) return;

      const printWindow = window.open('', '', 'height=600,width=400');
      if (!printWindow) return;

      const receiptHtml = `
          <html>
          <head>
              <title>Receipt #${lastSale.id.slice(-6)}</title>
              <style>
                  body { font-family: 'Courier New', monospace; font-size: 12px; margin: 0; padding: 10px; width: 80mm; }
                  .header { text-align: center; margin-bottom: 10px; border-bottom: 1px dashed #000; padding-bottom: 10px; }
                  .title { font-weight: bold; font-size: 16px; margin: 0; }
                  .subtitle { font-size: 10px; text-transform: uppercase; }
                  .meta { font-size: 10px; margin-bottom: 10px; }
                  .item { display: flex; justify-content: space-between; margin-bottom: 5px; }
                  .total { border-top: 1px dashed #000; margin-top: 10px; padding-top: 10px; font-weight: bold; font-size: 14px; display: flex; justify-content: space-between; }
                  .footer { text-align: center; margin-top: 20px; font-size: 10px; }
                  @media print { @page { margin: 0; } body { margin: 0; } }
              </style>
          </head>
          <body>
              <div class="header">
                  <p class="title">GRILL LABS</p>
                  <p class="subtitle">Precision Meat Management</p>
              </div>
              <div class="meta">
                  <p>TX: #${lastSale.id.slice(-8).toUpperCase()}</p>
                  <p>DATE: ${new Date(lastSale.timestamp).toLocaleString()}</p>
                  <p>CASHIER: ${lastSale.cashierName}</p>
              </div>
              <div class="items">
                  ${lastSale.items.map(item => `
                      <div class="item">
                          <span>${item.quantity.toFixed(3)} x ${item.name}</span>
                          <span>R${(item.quantity * item.priceAtSale).toFixed(2)}</span>
                      </div>
                  `).join('')}
              </div>
              <div class="total">
                  <span>TOTAL</span>
                  <span>R${lastSale.totalAmount.toFixed(2)}</span>
              </div>
              <div class="item" style="margin-top:5px; font-size:10px;">
                  <span>TENDERED</span>
                  <span>R${lastSale.amountTendered.toFixed(2)}</span>
              </div>
              <div class="item" style="font-size:10px;">
                  <span>CHANGE</span>
                  <span>R${lastSale.changeGiven.toFixed(2)}</span>
              </div>
              <div class="footer">
                  <p>THANK YOU FOR YOUR PATRONAGE</p>
                  <p>Powered by Grill Labs</p>
              </div>
              <script>
                  window.onload = function() { window.print(); window.close(); }
              </script>
          </body>
          </html>
      `;

      printWindow.document.write(receiptHtml);
      printWindow.document.close();
  };

  useEffect(() => {
    const load = () => {
      setInventory(db.getInventory(selectedButcheryId));
    };
    load();
    return db.subscribe(load);
  }, [selectedButcheryId]);

  const total = useMemo(() => Math.round(cart.reduce((acc, item) => acc + (item.sellingPrice * item.qty), 0) * 100) / 100, [cart]);

  const categories = useMemo(() => ['All', ...catalogService.getTypes()], []);

  const filteredInventory = useMemo(() => {
    return inventory.filter(i => {
      const itemName = i.name || '';
      const itemCat = i.category || 'Other';
      const matchesSearch = itemName.toLowerCase().includes(search.toLowerCase());
      const matchesCat = activeCategory === 'All' || itemCat === activeCategory;
      return matchesSearch && matchesCat;
    });
  }, [inventory, search, activeCategory]);

  const handleItemClick = (item: InventoryItem) => {
    if (item.currentStock <= 0) {
      setToast({ msg: 'Critical: Zero Stock Available', type: 'error' });
      return;
    }

    if (item.unit === 'unit') {
      addToCart(item, 1);
    } else {
      setWeightModal(item);
      setTempWeight('');
    }
  };

  const addToCart = (item: InventoryItem, qty: number) => {
    setCart(prev => {
      const existing = prev.find(c => c.id === item.id);
      if (existing) {
        const newQty = existing.qty + qty;
        if (newQty > item.currentStock) {
            setToast({ msg: 'Warning: Exceeds physical stock', type: 'warning' });
            return prev; // Do not add if exceeds stock
        }
        return prev.map(c => c.id === item.id ? { ...c, qty: newQty } : c);
      }
      return [...prev, { ...item, qty }];
    });
    setWeightModal(null);
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(c => c.id !== id));
  };

  const finalizeSale = async () => {
    if (!user || cart.length === 0) return;
    setIsProcessing(true);
    
    const cashierName = user.firstName ? `${user.firstName} ${user.lastName?.charAt(0)}.` : user.email.split('@')[0];
    
    const saleData = {
      butcheryId: selectedButcheryId,
      cashierId: user.id,
      cashierName,
      cashierRole: user.role,
      ownerId: user.ownerId || user.id, // CTO: Critical for Cloud Sync
      totalAmount: total,
      amountTendered: parseFloat(amountTendered) || total,
      changeGiven: Math.round(Math.max(0, (parseFloat(amountTendered) || total) - total) * 100) / 100,
      paymentMethod,
      items: cart.map(c => ({ 
        inventoryItemId: c.id, 
        quantity: c.qty, 
        priceAtSale: c.sellingPrice, 
        costPrice: c.costPrice, 
        name: c.name, 
        category: c.category 
      }))
    };

    try {
      // Use the new atomic transaction method
      const sale = await db.createSale(saleData);
      setLastSale(sale);
      setCart([]);
      setPaymentModal(false);
      setSuccessModal(true);
      setToast({ msg: 'Transaction Vaulted Successfully', type: 'success' });
    } catch (err: any) {
      console.error(err);
      setToast({ msg: `Transaction Failed: ${err.message || 'System Error'}`, type: 'error' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleQuickCash = (amt: number) => {
      setAmountTendered(amt.toString());
  };

  if (!selectedButcheryId) {
      return (
          <div className="h-[calc(100vh-140px)] flex flex-col items-center justify-center bg-white rounded-[3.5rem] shadow-premium border border-slate-100 animate-slide-up">
              <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 text-4xl mb-6">
                  <i className="fas fa-store-slash"></i>
              </div>
              <h2 className="text-2xl font-black text-slate-900">No Branch Selected</h2>
              <p className="text-slate-500 font-medium mt-2 mb-8">Please select a butchery branch from the Dashboard to open the POS.</p>
              <button onClick={() => window.location.href = '/'} className="px-8 py-4 bg-slate-900 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-primary-600 transition-colors">
                  Go to Dashboard
              </button>
          </div>
      );
  }

  return (
    <div className="h-[calc(100vh-140px)] flex gap-6 animate-slide-up">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      {/* LEFT: Inventory Grid */}
      <div className="flex-1 flex flex-col min-w-0 bg-white rounded-[3.5rem] shadow-premium border border-slate-100 overflow-hidden">
        
        {/* Search & Categories */}
        <div className="p-8 border-b border-slate-50 space-y-6 shrink-0">
            <div className="relative group">
                <i className="fas fa-search absolute left-6 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-primary-500 transition-colors"></i>
                <input 
                    placeholder="Quick search by name or tag..." 
                    className="w-full bg-slate-50 border-none rounded-2xl py-4 pl-14 pr-6 font-bold text-slate-800 outline-none ring-2 ring-transparent focus:ring-primary-500 transition-all"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
            </div>
            
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-2">
                {categories.map(cat => (
                    <button 
                        key={cat}
                        onClick={() => setActiveCategory(cat)}
                        className={`px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all ${activeCategory === cat ? 'bg-slate-950 text-white shadow-lg scale-105' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'}`}
                    >
                        {cat}
                    </button>
                ))}
            </div>
        </div>

        {/* Item Grid */}
        <div className="flex-1 overflow-y-auto p-8 scrollbar-hide">
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredInventory.map(item => (
                    <button 
                        key={item.id}
                        onClick={() => handleItemClick(item)}
                        disabled={item.currentStock <= 0}
                        className={`group flex flex-col text-left transition-all active:scale-95 ${item.currentStock <= 0 ? 'opacity-50 grayscale cursor-not-allowed' : ''}`}
                    >
                        <div className={`aspect-square rounded-[2rem] flex flex-col items-center justify-center relative mb-4 shadow-sm group-hover:shadow-xl transition-all ${catalogService.getColorClasses(item.category)}`}>
                             <i className={`fas ${catalogService.getIcon(item.category)} text-4xl mb-2 opacity-40 group-hover:opacity-100 transition-opacity`}></i>
                             <div className={`absolute top-4 right-4 px-2 py-1 rounded-xl text-[8px] font-black border border-white ${item.currentStock < 5 ? 'bg-red-500 text-white animate-pulse' : 'bg-white/90 text-slate-900'}`}>
                                 {item.currentStock.toFixed(1)}{item.unit === 'kg' ? 'kg' : 'ea'}
                             </div>
                        </div>
                        <div className="px-2">
                            <p className="font-black text-slate-800 text-sm leading-tight truncate">{item.name}</p>
                            <p className="text-lg font-black text-primary-600 mt-1">R{item.sellingPrice.toFixed(0)}</p>
                        </div>
                    </button>
                ))}
            </div>
        </div>
      </div>

      {/* RIGHT: Cart Sidebar */}
      <div className="w-[450px] shrink-0 bg-slate-900 rounded-[3.5rem] shadow-2xl flex flex-col overflow-hidden text-white relative">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary-600/10 blur-[100px] pointer-events-none"></div>
          
          <div className="p-10 border-b border-white/5 shrink-0 flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-black tracking-tight">Active Tray</h2>
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mt-1">{cart.length} Asset Lines</p>
              </div>
              <button onClick={() => setCart([])} className="w-10 h-10 rounded-2xl bg-white/5 hover:bg-red-500/20 hover:text-red-400 transition-all flex items-center justify-center">
                  <i className="fas fa-trash-alt text-xs"></i>
              </button>
          </div>

          <div className="flex-1 overflow-y-auto p-8 space-y-4 scrollbar-hide">
              {cart.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-700 opacity-50 space-y-6">
                      <i className="fas fa-shopping-basket text-6xl"></i>
                      <p className="font-black text-xs uppercase tracking-[0.2em] text-center">Ready for next <br/>customer input</p>
                  </div>
              ) : cart.map(item => (
                  <div key={item.id} className="bg-white/5 p-5 rounded-3xl border border-white/5 group animate-pop">
                      <div className="flex justify-between items-start mb-2">
                        <div className="truncate pr-4">
                            <p className="font-black text-sm truncate">{item.name}</p>
                            <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">{item.qty.toFixed(3)}{item.unit} @ R{item.sellingPrice}/unit</p>
                        </div>
                        <p className="font-black text-primary-500">R{(item.qty * item.sellingPrice).toFixed(2)}</p>
                      </div>
                      <div className="flex justify-between items-center">
                          <div className="flex gap-2">
                              <button onClick={() => removeFromCart(item.id)} className="text-[8px] font-black uppercase text-red-500 hover:text-red-400">Remove</button>
                          </div>
                          <div className={`w-2 h-2 rounded-full ${item.qty > item.currentStock ? 'bg-red-500 animate-pulse' : 'bg-green-500'}`}></div>
                      </div>
                  </div>
              ))}
          </div>

          <div className="p-10 bg-black/40 border-t border-white/5 space-y-8 shrink-0">
              <div className="flex justify-between items-end">
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Total Payable</span>
                  <span className="text-5xl font-black tracking-tighter text-white">R{total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
              <button 
                  onClick={() => setPaymentModal(true)}
                  disabled={cart.length === 0}
                  className="w-full bg-primary-600 text-white font-black py-6 rounded-[2rem] shadow-premium hover:bg-primary-500 hover:-translate-y-1 transition-all active:scale-95 disabled:opacity-30 uppercase tracking-[0.2em] text-xs"
              >
                  Checkout Terminal <i className="fas fa-chevron-right ml-2"></i>
              </button>
          </div>
      </div>

      {/* MODAL: Weight Precision Entry */}
      {weightModal && (
          <div className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-xl flex items-center justify-center p-6 animate-[fadeIn_0.2s]">
              <div className="bg-white rounded-[4rem] p-12 max-w-lg w-full shadow-2xl animate-pop text-center relative overflow-hidden">
                  <div className={`absolute top-0 inset-x-0 h-2 ${catalogService.getColorClasses(weightModal.category)}`}></div>
                  <h3 className="text-3xl font-black text-slate-900 mb-2">{weightModal.name}</h3>
                  <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mb-8">Scale Input Required (kg)</p>
                  
                  <div className="bg-slate-50 rounded-3xl p-8 mb-8 border border-slate-100">
                      <input 
                          autoFocus
                          type="number" 
                          step="0.001"
                          placeholder="0.000"
                          className="w-full bg-transparent border-none text-center text-6xl font-black text-slate-900 focus:ring-0 outline-none placeholder-slate-200"
                          value={tempWeight}
                          onChange={e => setTempWeight(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && tempWeight && addToCart(weightModal, parseFloat(tempWeight))}
                      />
                      <p className="text-primary-600 font-black text-xl mt-4">
                        {tempWeight ? `R${(parseFloat(tempWeight) * weightModal.sellingPrice).toFixed(2)}` : 'R0.00'}
                      </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                      <button onClick={() => setWeightModal(null)} className="py-5 font-black text-slate-400 uppercase text-xs tracking-widest">Abort</button>
                      <button 
                        onClick={() => tempWeight && addToCart(weightModal, parseFloat(tempWeight))}
                        className="py-5 bg-slate-950 text-white rounded-2xl font-black shadow-lg hover:bg-primary-600 transition-all uppercase tracking-widest text-xs"
                      >
                        Add to Tray
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* MODAL: Payment Processing */}
      {paymentModal && (
          <div className="fixed inset-0 z-[130] bg-slate-950/90 backdrop-blur-2xl flex items-center justify-center p-6 animate-[fadeIn_0.3s]">
              <div className="bg-white rounded-[4rem] p-16 max-w-4xl w-full shadow-2xl animate-pop grid grid-cols-1 md:grid-cols-2 gap-12">
                  
                  <div className="space-y-8">
                      <div>
                          <h3 className="text-4xl font-black text-slate-900 tracking-tight mb-2">Checkout</h3>
                          <p className="text-slate-500 font-medium">Finalize order and process payment.</p>
                      </div>

                      <div className="bg-slate-50 rounded-[2.5rem] p-10 border border-slate-100">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Grand Total</p>
                          <p className="text-6xl font-black text-slate-900 tracking-tighter">R{total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                      </div>

                      <div className="space-y-4">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Payment Modality</p>
                        <div className="grid grid-cols-2 gap-4">
                            <button onClick={() => setPaymentMethod('cash')} className={`p-6 rounded-3xl border-2 transition-all flex flex-col items-center gap-2 ${paymentMethod === 'cash' ? 'bg-primary-50 border-primary-500 text-primary-600' : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'}`}>
                                <i className="fas fa-money-bill-wave text-2xl"></i>
                                <span className="font-black text-xs uppercase tracking-widest">CASH</span>
                            </button>
                            <button onClick={() => setPaymentMethod('card')} className={`p-6 rounded-3xl border-2 transition-all flex flex-col items-center gap-2 ${paymentMethod === 'card' ? 'bg-primary-50 border-primary-500 text-primary-600' : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'}`}>
                                <i className="fas fa-credit-card text-2xl"></i>
                                <span className="font-black text-xs uppercase tracking-widest">CARD</span>
                            </button>
                        </div>
                      </div>
                  </div>

                  <div className="flex flex-col justify-between">
                      {paymentMethod === 'cash' ? (
                          <div className="space-y-8">
                             <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 ml-2">Amount Tendered</label>
                                <input 
                                    autoFocus
                                    className="w-full bg-slate-50 border-none rounded-2xl py-6 px-10 text-4xl font-black text-slate-900 focus:ring-2 focus:ring-primary-500 outline-none shadow-inner"
                                    placeholder={`R${total.toFixed(0)}`}
                                    value={amountTendered}
                                    onChange={e => setAmountTendered(e.target.value)}
                                />
                             </div>

                             <div className="grid grid-cols-3 gap-3">
                                {[50, 100, 200, 500].map(amt => (
                                    <button 
                                        key={amt} 
                                        onClick={() => handleQuickCash(amt)}
                                        className="py-4 bg-white border border-slate-200 rounded-xl font-black text-slate-600 hover:bg-slate-50 transition-colors"
                                    >
                                        R{amt}
                                    </button>
                                ))}
                                <button onClick={() => setAmountTendered(total.toString())} className="col-span-2 py-4 bg-slate-100 rounded-xl font-black text-slate-800 uppercase text-[10px] tracking-widest">Exact Amount</button>
                             </div>

                             {amountTendered && parseFloat(amountTendered) >= total && (
                                 <div className="bg-green-500 text-white p-6 rounded-[2rem] flex justify-between items-center shadow-lg animate-pop">
                                     <span className="text-[10px] font-black uppercase tracking-widest">Return Change:</span>
                                     <span className="text-3xl font-black">R{(parseFloat(amountTendered) - total).toFixed(2)}</span>
                                 </div>
                             )}
                          </div>
                      ) : (
                          <div className="flex-1 flex flex-col items-center justify-center text-center p-10 border-2 border-dashed border-slate-200 rounded-[3rem] bg-slate-50">
                              <i className="fas fa-credit-card text-6xl text-slate-300 mb-6"></i>
                              <p className="text-slate-500 font-bold">Please process the transaction <br/> on your physical card terminal.</p>
                          </div>
                      )}

                      <div className="pt-10 flex gap-4">
                          <button onClick={() => setPaymentModal(false)} className="flex-1 py-5 font-black text-slate-400 uppercase text-xs">Abort</button>
                          <button 
                            onClick={finalizeSale}
                            disabled={isProcessing || (paymentMethod === 'cash' && (!amountTendered || parseFloat(amountTendered) < total))}
                            className="flex-[2] py-6 bg-slate-950 text-white rounded-[2rem] font-black shadow-premium hover:bg-primary-600 transition-all uppercase tracking-widest text-xs disabled:opacity-20 flex items-center justify-center gap-3"
                          >
                            {isProcessing ? <i className="fas fa-spinner fa-spin"></i> : null}
                            {isProcessing ? 'SYNCING...' : 'COMMIT TRANSACTION'}
                          </button>
                      </div>
                  </div>
              </div>
          </div>
      )}

      {/* MODAL: Success & Receipt */}
      {successModal && lastSale && (
           <div className="fixed inset-0 z-[200] bg-slate-950/95 backdrop-blur-3xl flex items-center justify-center p-6 animate-[fadeIn_0.3s]">
               <div className="bg-white rounded-[4rem] max-w-5xl w-full shadow-2xl overflow-hidden flex flex-col md:flex-row animate-pop">
                    <div className="bg-slate-50 p-12 flex flex-col items-center justify-center border-r border-slate-100 md:w-1/2">
                         <div className="bg-white p-10 w-full max-w-[320px] shadow-2xl border border-slate-200 font-mono text-[11px] text-black leading-relaxed">
                             <div className="text-center mb-6">
                                <h4 className="text-2xl font-black mb-1">GRILL LABS</h4>
                                <p className="text-[8px] uppercase tracking-widest opacity-50">Precision Meat Management</p>
                             </div>
                             <div className="border-t border-dashed border-slate-300 my-4"></div>
                             <p>TX: #{lastSale.id.slice(-8).toUpperCase()}</p>
                             <p>TIME: {new Date(lastSale.timestamp).toLocaleString()}</p>
                             <p>STAFF: {lastSale.cashierName}</p>
                             <div className="border-t border-dashed border-slate-300 my-4"></div>
                             {lastSale.items.map((it, idx) => (
                                 <div key={idx} className="mb-2">
                                     <p className="font-bold">{it.name}</p>
                                     <div className="flex justify-between">
                                         <span>{it.quantity.toFixed(3)} x R{it.priceAtSale.toFixed(2)}</span>
                                         <span>R{(it.quantity * it.priceAtSale).toFixed(2)}</span>
                                     </div>
                                 </div>
                             ))}
                             <div className="border-t border-dashed border-slate-300 my-4"></div>
                             <div className="flex justify-between font-black text-lg">
                                 <span>TOTAL</span>
                                 <span>R{lastSale.totalAmount.toFixed(2)}</span>
                             </div>
                             <p className="text-center mt-8 text-[10px] font-bold">THANK YOU FOR YOUR PATRONAGE</p>
                         </div>
                    </div>
                    <div className="p-16 flex flex-col md:w-1/2">
                        <div className="w-20 h-20 bg-green-500 text-white rounded-3xl flex items-center justify-center text-3xl mb-8 shadow-lg shadow-green-500/20">
                            <i className="fas fa-check-double"></i>
                        </div>
                        <h2 className="text-4xl font-black text-slate-900 tracking-tight mb-4">Transaction Vaulted</h2>
                        <p className="text-slate-500 font-medium mb-12">Stock levels deducted and revenue logged via secure atomic transaction.</p>
                        
                        <div className="space-y-4 flex-1">
                            <button onClick={handlePrintReceipt} className="w-full flex items-center gap-6 p-6 bg-slate-50 rounded-3xl border border-slate-100 hover:border-primary-500 hover:bg-primary-50 transition-all group">
                                <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center group-hover:bg-primary-600 group-hover:text-white transition-all"><i className="fas fa-print"></i></div>
                                <div className="text-left">
                                    <p className="font-black text-slate-900">Print Paper Receipt</p>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase">Standard 80mm Thermal</p>
                                </div>
                            </button>
                            <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 focus-within:border-primary-500 transition-all">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Digital Copy</p>
                                <div className="flex gap-2">
                                    <input placeholder="customer@email.com" className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-3 outline-none font-bold" />
                                    <button className="bg-slate-950 text-white px-6 rounded-xl font-black text-xs uppercase tracking-widest">Send</button>
                                </div>
                            </div>
                        </div>

                        <button 
                            onClick={() => setSuccessModal(false)}
                            className="w-full mt-12 py-6 bg-slate-950 text-white rounded-[2rem] font-black shadow-premium hover:bg-slate-800 transition-all uppercase tracking-[0.3em] text-[10px]"
                        >
                            Next Transaction <i className="fas fa-plus ml-3"></i>
                        </button>
                    </div>
               </div>
           </div>
      )}
    </div>
  );
};