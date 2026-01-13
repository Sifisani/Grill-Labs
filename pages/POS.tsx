
import React, { useState, useEffect, useContext, useRef } from 'react';
import { db } from '../services/db';
import { InventoryItem, Butchery, Sale } from '../types';
import { AuthContext } from '../services/AuthContext';
import { Toast } from '../components/Toast';

interface POSProps {
  selectedButcheryId: string;
  onSelectButchery?: (id: string) => void;
}

interface CartItem extends InventoryItem {
  qty: number;
}

const QuantityInput = ({ value, onChange, onBlurRemove, step }: any) => {
  const [localVal, setLocalVal] = useState(value.toString());
  useEffect(() => {
    const rounded = Math.round(value * 1000) / 1000;
    if (parseFloat(localVal) !== rounded) setLocalVal(rounded.toString());
  }, [value]);

  return (
    <input 
      type="number" step={step} value={localVal}
      onChange={e => { setLocalVal(e.target.value); const n = parseFloat(e.target.value); if(!isNaN(n) && n>=0) onChange(n); }}
      onBlur={() => { const n = parseFloat(localVal); if(isNaN(n) || n<=0) onBlurRemove(); else onChange(Math.round(n*1000)/1000); }}
      className="w-20 text-center font-black text-slate-900 bg-white border-y border-slate-200 py-2 focus:ring-0 outline-none text-base h-12"
    />
  );
};

export const POS: React.FC<POSProps> = ({ selectedButcheryId }) => {
  const { user } = useContext(AuthContext);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [amountTendered, setAmountTendered] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card'>('cash');
  const [toast, setToast] = useState<any>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [status, setStatus] = useState<any>(null);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [isEmailing, setIsEmailing] = useState(false);

  const receiptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const load = () => {
      setInventory(db.getInventory(selectedButcheryId));
      setStatus(db.getTradingStatus(selectedButcheryId));
    };
    load();
    return db.subscribe(load);
  }, [selectedButcheryId]);

  const total = cart.reduce((acc, item) => acc + (item.pricePerUnit * item.qty), 0);
  const isBlocked = status?.status === 'closed' || !selectedButcheryId;

  const addToCart = (item: InventoryItem) => {
    if (isBlocked) return;
    if (item.currentStockLevel <= 0) { setToast({ msg: 'Out of Stock!', type: 'error' }); return; }
    
    setCart(prev => {
      const exists = prev.find(c => c.id === item.id);
      const isUnit = item.unitOfMeasure === 'unit';
      const step = isUnit ? 1 : 0.5;
      if (exists) {
        const next = Math.round((exists.qty + step)*1000)/1000;
        if (next > item.currentStockLevel) { setToast({msg:'Stock limit reached', type:'error'}); return prev; }
        return prev.map(c => c.id === item.id ? { ...c, qty: next } : c);
      }
      return [...prev, { ...item, qty: step }];
    });
  };

  const updateQty = (id: string, n: number, allowRemove = true) => {
    const qty = Math.round(n * 1000) / 1000;
    if (qty <= 0 && allowRemove) { setCart(p => p.filter(c => c.id !== id)); return; }
    const item = inventory.find(i => i.id === id);
    if (item && qty > item.currentStockLevel) return;
    setCart(p => p.map(c => c.id === id ? { ...c, qty } : c));
  };

  const finalizeSale = async () => {
    if (!user) return;
    const name = user.firstName ? `${user.firstName} ${user.lastName?.charAt(0)}.` : user.email.split('@')[0];
    const saleData = {
      butcheryId: selectedButcheryId,
      cashierId: user.id,
      cashierName: name,
      cashierRole: user.role,
      totalAmount: total,
      amountTendered: parseFloat(amountTendered) || total,
      changeGiven: (parseFloat(amountTendered) || total) - total,
      paymentMethod,
      items: cart.map(c => ({ inventoryItemId: c.id, quantity: c.qty, priceAtSale: c.pricePerUnit, costPrice: c.costPrice, name: c.name, type: c.type, id: '' }))
    };

    const sale = await db.createSale(saleData);
    setLastSale(sale);
    setCart([]); 
    setAmountTendered(''); 
    setShowConfirmModal(false); 
    setIsMobileCartOpen(false);
    setShowSuccessModal(true);
    setToast({ msg: 'Sale Successful', type: 'success' });
  };

  const handlePrintReceipt = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow || !receiptRef.current) return;

    const html = `
      <html>
        <head>
          <title>Receipt - Grill Labs</title>
          <style>
            @page { size: 80mm auto; margin: 0; }
            body { font-family: 'Courier New', Courier, monospace; width: 80mm; padding: 10mm; font-size: 12px; line-height: 1.2; color: black; }
            .center { text-align: center; }
            .bold { font-weight: bold; }
            .divider { border-top: 1px dashed #000; margin: 5mm 0; }
            .flex { display: flex; justify-content: space-between; }
            .logo { font-size: 20px; font-weight: 900; margin-bottom: 2mm; }
            .item-row { margin-bottom: 2mm; }
            @media print { body { width: 80mm; } }
          </style>
        </head>
        <body>${receiptRef.current.innerHTML}</body>
        <script>window.onload = () => { window.print(); window.close(); }</script>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleEmailReceipt = () => {
      if (!emailInput) return;
      setIsEmailing(true);
      setTimeout(() => {
          setIsEmailing(false);
          setToast({ msg: 'Digital Receipt Sent!', type: 'success' });
          setEmailInput('');
      }, 1500);
  };

  const renderCart = (isMobile = false) => (
    <div className={`flex flex-col h-full ${isMobile ? 'bg-white' : 'bg-white border-l border-slate-100 shadow-2xl'}`}>
        <div className="p-8 border-b border-slate-50">
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">Active Order</h2>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">{cart.length} items in tray</p>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar-hide">
            {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-300 opacity-50 space-y-4">
                    <i className="fas fa-shopping-basket text-6xl"></i>
                    <p className="font-bold text-sm text-center">Tap inventory items <br/> to start building order</p>
                </div>
            ) : cart.map((item) => (
                <div key={item.id} className="p-5 rounded-3xl bg-slate-50 border border-slate-100 animate-pop">
                    <div className="flex items-start justify-between mb-4">
                        <div className="min-w-0 flex-1 mr-4">
                            <p className="font-black text-slate-800 truncate text-lg">{item.name}</p>
                            <p className="text-[10px] font-bold text-primary-600 uppercase tracking-widest">R{item.pricePerUnit} per {item.unitOfMeasure === 'unit' ? 'unit' : 'kg'}</p>
                        </div>
                        <button onClick={() => updateQty(item.id, 0)} className="text-slate-300 hover:text-red-500 transition-colors">
                            <i className="fas fa-times-circle"></i>
                        </button>
                    </div>

                    <div className="flex flex-wrap gap-2 mb-4">
                        {item.unitOfMeasure !== 'unit' && (
                            <>
                                <button onClick={() => updateQty(item.id, item.qty + 0.5)} className="bg-white border border-slate-200 px-3 py-1 rounded-lg text-[10px] font-black text-slate-500 hover:border-primary-500 hover:text-primary-600 transition-all">+0.5kg</button>
                                <button onClick={() => updateQty(item.id, item.qty + 1.0)} className="bg-white border border-slate-200 px-3 py-1 rounded-lg text-[10px] font-black text-slate-500 hover:border-primary-500 hover:text-primary-600 transition-all">+1kg</button>
                            </>
                        )}
                        {item.unitOfMeasure === 'unit' && (
                            <button onClick={() => updateQty(item.id, item.qty + 1)} className="bg-white border border-slate-200 px-3 py-1 rounded-lg text-[10px] font-black text-slate-500 hover:border-primary-500 hover:text-primary-600 transition-all">+1 Unit</button>
                        )}
                    </div>

                    <div className="flex items-center justify-between">
                        <div className="flex items-center bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden h-12">
                            <button onClick={() => updateQty(item.id, item.qty - (item.unitOfMeasure==='unit'?1:0.1))} className="w-12 h-full hover:bg-slate-50 transition-colors border-r border-slate-50"><i className="fas fa-minus text-[10px]"></i></button>
                            <QuantityInput value={item.qty} onChange={(n:any)=>updateQty(item.id, n, false)} onBlurRemove={()=>updateQty(item.id, 0, true)} step={item.unitOfMeasure==='unit'?'1':'0.001'} />
                            <button onClick={() => updateQty(item.id, item.qty + (item.unitOfMeasure==='unit'?1:0.1))} className="w-12 h-full hover:bg-slate-50 transition-colors border-l border-slate-50"><i className="fas fa-plus text-[10px]"></i></button>
                        </div>
                        <div className="text-right">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Subtotal</p>
                            <p className="font-black text-slate-900 text-lg">R{(item.pricePerUnit * item.qty).toFixed(2)}</p>
                        </div>
                    </div>
                </div>
            ))}
        </div>
        <div className="p-8 bg-slate-50 border-t border-slate-100 space-y-6">
            <div className="flex justify-between items-end">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Payable Amount</span>
                <span className="text-4xl font-black text-slate-900 tracking-tighter">R{total.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
            </div>
            <div className="flex p-1.5 bg-slate-200 rounded-2xl">
                <button onClick={()=>setPaymentMethod('cash')} className={`flex-1 py-3 text-xs font-black rounded-xl transition-all ${paymentMethod==='cash'?'bg-white text-slate-900 shadow-sm':'text-slate-500'}`}>CASH</button>
                <button onClick={()=>setPaymentMethod('card')} className={`flex-1 py-3 text-xs font-black rounded-xl transition-all ${paymentMethod==='card'?'bg-white text-slate-900 shadow-sm':'text-slate-500'}`}>CARD</button>
            </div>
            <button onClick={()=>setShowConfirmModal(true)} disabled={cart.length===0 || isBlocked} className="w-full bg-slate-950 text-white font-black py-5 rounded-[1.5rem] shadow-premium hover:bg-slate-900 active:scale-95 transition-all disabled:opacity-50">COMPLETE SALE</button>
        </div>
    </div>
  );

  return (
    <div className="h-[calc(100vh-140px)] flex gap-8">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className="flex-1 flex flex-col min-w-0">
          <div className="mb-8 flex flex-col sm:flex-row gap-6 animate-slide-up">
              <div className="flex-1 relative group">
                  <i className="fas fa-search absolute left-6 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary-500 transition-colors"></i>
                  <input placeholder="Search cuts, drinks or snacks..." className="w-full bg-white border-none rounded-[1.5rem] py-4 pl-14 pr-6 shadow-premium outline-none ring-1 ring-slate-100 focus:ring-2 focus:ring-primary-500 transition-all font-bold text-slate-700" value={search} onChange={e=>setSearch(e.target.value)} />
              </div>
              <div className="flex bg-slate-100 p-1.5 rounded-2xl h-14 shrink-0">
                  <button className="px-6 rounded-xl text-[10px] font-black bg-white shadow-sm text-primary-600 uppercase">Catalog View</button>
                  <button className="px-6 rounded-xl text-[10px] font-black text-slate-500 uppercase">Favorites</button>
              </div>
          </div>
          
          <div className="flex-1 overflow-y-auto scrollbar-hide">
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-20">
                  {inventory.filter(i=>i.name.toLowerCase().includes(search.toLowerCase())).map((item, idx) => (
                      <button key={item.id} onClick={()=>addToCart(item)} disabled={isBlocked || item.currentStockLevel<=0} className="bg-white p-2.5 rounded-[2.5rem] shadow-premium border border-slate-50 hover:border-primary-300 transition-all group relative overflow-hidden flex flex-col animate-slide-up" style={{animationDelay:`${idx*20}ms`}}>
                          <div className="aspect-square rounded-[2rem] bg-slate-50 overflow-hidden relative mb-4">
                              {item.imageUrl ? (
                                  <img src={item.imageUrl} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" alt="" />
                              ) : (
                                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-200 bg-gradient-to-br from-slate-50 to-slate-100">
                                      <i className={`fas ${item.unitOfMeasure === 'unit' ? 'fa-box' : 'fa-drumstick-bite'} text-4xl mb-2 opacity-30`}></i>
                                      <span className="text-[10px] font-black uppercase tracking-widest opacity-30">{item.type}</span>
                                  </div>
                              )}
                              
                              {/* Stock Badge Overlay */}
                              <div className="absolute top-4 right-4 bg-white/90 backdrop-blur px-3 py-1.5 rounded-2xl shadow-sm border border-white/50">
                                  <p className="text-[10px] font-black text-slate-900 leading-none">
                                      {item.currentStockLevel.toFixed(1)}
                                      <span className="text-[8px] ml-0.5 text-slate-400 uppercase">{item.unitOfMeasure === 'unit' ? 'ea' : 'kg'}</span>
                                  </p>
                              </div>

                              {item.currentStockLevel <= 5 && (
                                  <div className="absolute bottom-4 left-4 bg-red-500 text-white text-[8px] font-black px-2 py-1 rounded-lg animate-pulse uppercase tracking-widest">Critical</div>
                              )}
                          </div>
                          <div className="px-4 pb-5">
                              <p className="text-[10px] font-black text-primary-600 uppercase tracking-widest mb-1">{item.type}</p>
                              <h4 className="font-black text-slate-800 text-lg leading-tight truncate group-hover:text-primary-600 transition-colors mb-2">{item.name}</h4>
                              <div className="flex items-center justify-between mt-auto">
                                <p className="font-black text-slate-900 text-xl">R{item.pricePerUnit.toFixed(0)}</p>
                                <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-primary-600 group-hover:text-white transition-all"><i className="fas fa-plus text-[10px]"></i></div>
                              </div>
                          </div>
                      </button>
                  ))}
              </div>
          </div>
      </div>

      <div className="hidden lg:block w-[450px] shrink-0 h-full">{renderCart(false)}</div>
      
      {/* Mobile Floating Cart Trigger */}
      <button onClick={()=>setIsMobileCartOpen(true)} className="lg:hidden fixed bottom-10 right-10 w-20 h-20 bg-primary-600 text-white rounded-full shadow-glow-orange z-50 flex items-center justify-center text-2xl transition-transform active:scale-90">
          <div className="relative">
              <i className="fas fa-shopping-basket"></i>
              {cart.length > 0 && <span className="absolute -top-3 -right-3 bg-white text-primary-600 text-[10px] font-black w-6 h-6 flex items-center justify-center rounded-full border-2 border-primary-600">{cart.length}</span>}
          </div>
      </button>

      {isMobileCartOpen && <div className="fixed inset-0 z-[60] bg-white animate-slide-up"><div className="absolute top-8 right-8 z-[70]"><button onClick={()=>setIsMobileCartOpen(false)} className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-900"><i className="fas fa-times"></i></button></div>{renderCart(true)}</div>}

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-md z-[100] flex items-center justify-center p-6 animate-[fadeIn_0.2s]">
          <div className="bg-white rounded-[3rem] p-12 max-w-sm w-full shadow-2xl animate-pop text-center">
            <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-4xl mx-auto mb-8 shadow-inner"><i className="fas fa-receipt"></i></div>
            <h3 className="text-3xl font-black mb-2 tracking-tight">Process Payment?</h3>
            <p className="text-slate-500 font-medium mb-10">Process transaction for <span className="text-slate-950 font-black">R{total.toLocaleString()}</span> via {paymentMethod.toUpperCase()}?</p>
            
            {paymentMethod === 'cash' && (
                <div className="mb-8">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Amount Tendered</label>
                    <input 
                        type="number" 
                        value={amountTendered} 
                        onChange={e => setAmountTendered(e.target.value)} 
                        placeholder={`R${total.toFixed(2)}`}
                        className="w-full bg-slate-50 border-none rounded-2xl py-4 px-6 text-center text-2xl font-black text-slate-900 focus:ring-2 focus:ring-primary-500 outline-none"
                    />
                    {amountTendered && parseFloat(amountTendered) > total && (
                        <p className="mt-4 text-sm font-bold text-green-600 bg-green-50 py-2 rounded-xl">Change: R{(parseFloat(amountTendered) - total).toFixed(2)}</p>
                    )}
                </div>
            )}

            <div className="flex gap-4">
                <button onClick={()=>setShowConfirmModal(false)} className="flex-1 py-4 font-black text-slate-400 hover:text-slate-900 transition-colors uppercase text-xs">Cancel</button>
                <button onClick={finalizeSale} className="flex-1 py-4 bg-slate-950 text-white rounded-2xl font-black shadow-premium hover:bg-black transition-all">CONFIRM</button>
            </div>
          </div>
        </div>
      )}

      {/* Success & Receipt Modal */}
      {showSuccessModal && lastSale && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xl z-[110] flex items-center justify-center p-6 animate-[fadeIn_0.3s]">
              <div className="grid grid-cols-1 md:grid-cols-2 max-w-4xl w-full bg-white rounded-[3rem] shadow-2xl overflow-hidden animate-pop">
                  
                  {/* Left Side: Receipt Preview */}
                  <div className="bg-slate-50 p-8 flex flex-col items-center justify-center border-r border-slate-100">
                      <div ref={receiptRef} className="bg-white p-8 w-full max-w-[300px] shadow-lg border border-slate-200 font-mono text-[11px] leading-relaxed text-black">
                          <div className="center">
                              <p className="logo">GRILL LABS</p>
                              <p className="bold">DEMO BUTCHERY BRANCH</p>
                              <p>123 MAIN ST, MANZINI</p>
                              <p>TEL: +268 7600 0000</p>
                          </div>
                          <div className="divider"></div>
                          <p>DATE: {new Date(lastSale.timestamp).toLocaleString()}</p>
                          <p>SALE ID: #{lastSale.id.slice(-6).toUpperCase()}</p>
                          <p>CASHIER: {lastSale.cashierName}</p>
                          <div className="divider"></div>
                          {lastSale.items.map((item, i) => (
                              <div key={i} className="item-row">
                                  <p className="bold uppercase">{item.name}</p>
                                  <div className="flex">
                                      <span>{item.quantity.toFixed(2)} x R{item.priceAtSale.toFixed(2)}</span>
                                      <span className="bold">R{(item.quantity * item.priceAtSale).toFixed(2)}</span>
                                  </div>
                              </div>
                          ))}
                          <div className="divider"></div>
                          <div className="flex bold" style={{ fontSize: '16px', margin: '4mm 0' }}>
                              <span>TOTAL</span>
                              <span>R{lastSale.totalAmount.toFixed(2)}</span>
                          </div>
                          <div className="flex">
                              <span>PAID ({lastSale.paymentMethod.toUpperCase()})</span>
                              <span>R{lastSale.amountTendered.toFixed(2)}</span>
                          </div>
                          <div className="flex">
                              <span>CHANGE</span>
                              <span>R{lastSale.changeGiven.toFixed(2)}</span>
                          </div>
                          <div className="divider"></div>
                          <div className="center">
                              <p className="bold">THANK YOU FOR YOUR PATRONAGE</p>
                              <p>SYSTEM BY GRILL LABS</p>
                          </div>
                      </div>
                  </div>

                  {/* Right Side: Actions */}
                  <div className="p-12 flex flex-col">
                      <div className="mb-10">
                          <div className="w-16 h-16 bg-green-500 text-white rounded-2xl flex items-center justify-center text-2xl mb-6 shadow-lg shadow-green-500/30">
                              <i className="fas fa-check-double"></i>
                          </div>
                          <h2 className="text-4xl font-black text-slate-900 tracking-tight mb-2">Sale Complete</h2>
                          <p className="text-slate-500 font-medium leading-relaxed">Transaction saved successfully. What would you like to do with the receipt?</p>
                      </div>

                      <div className="space-y-4 flex-1">
                          <button 
                            onClick={handlePrintReceipt}
                            className="w-full flex items-center justify-between p-5 bg-white border-2 border-slate-100 rounded-[1.5rem] hover:border-primary-500 hover:bg-primary-50 transition-all group"
                          >
                              <div className="flex items-center gap-4">
                                  <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-primary-600 group-hover:text-white transition-all"><i className="fas fa-print"></i></div>
                                  <div className="text-left">
                                      <p className="font-black text-slate-800">Print Paper Slip</p>
                                      <p className="text-[10px] font-bold text-slate-400 uppercase">Auto-formatted for 80mm</p>
                                  </div>
                              </div>
                              <i className="fas fa-chevron-right text-slate-200 group-hover:text-primary-500 transition-colors"></i>
                          </button>

                          <div className="p-5 bg-white border-2 border-slate-100 rounded-[1.5rem] focus-within:border-primary-500 transition-all">
                              <p className="font-black text-slate-800 mb-4">Email Digital Receipt</p>
                              <div className="flex gap-2">
                                  <input 
                                    type="email" 
                                    placeholder="customer@email.com"
                                    value={emailInput}
                                    onChange={e => setEmailInput(e.target.value)}
                                    className="flex-1 bg-slate-50 border-none rounded-xl px-4 py-3 outline-none text-sm font-bold"
                                  />
                                  <button 
                                    onClick={handleEmailReceipt}
                                    disabled={!emailInput || isEmailing}
                                    className="bg-slate-950 text-white px-6 rounded-xl font-black text-xs hover:bg-primary-600 transition-all disabled:opacity-50"
                                  >
                                      {isEmailing ? <i className="fas fa-spinner fa-spin"></i> : 'SEND'}
                                  </button>
                              </div>
                          </div>
                      </div>

                      <button 
                        onClick={() => setShowSuccessModal(false)}
                        className="w-full mt-10 py-5 bg-slate-950 text-white rounded-[1.5rem] font-black shadow-premium hover:bg-slate-900 transition-all uppercase tracking-widest text-xs"
                      >
                          New Transaction <i className="fas fa-arrow-right ml-2"></i>
                      </button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};
