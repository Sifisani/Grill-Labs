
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
  const [status, setStatus] = useState<any>(null);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);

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

  const finalizeSale = () => {
    if (!user) return;
    const name = user.firstName ? `${user.firstName} ${user.lastName?.charAt(0)}.` : user.email.split('@')[0];
    db.createSale({
      butcheryId: selectedButcheryId,
      cashierId: user.id,
      cashierName: name,
      cashierRole: user.role,
      totalAmount: total,
      amountTendered: parseFloat(amountTendered) || total,
      changeGiven: (parseFloat(amountTendered) || total) - total,
      paymentMethod,
      items: cart.map(c => ({ inventoryItemId: c.id, quantity: c.qty, priceAtSale: c.pricePerUnit, costPrice: c.costPrice, name: c.name, type: c.type, id: '' }))
    });
    setCart([]); setAmountTendered(''); setShowConfirmModal(false); setIsMobileCartOpen(false);
    setToast({ msg: 'Sale Successful', type: 'success' });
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
                    <p className="font-bold text-sm">Select cuts from the grid</p>
                </div>
            ) : cart.map((item) => (
                <div key={item.id} className="p-5 rounded-3xl bg-slate-50 border border-slate-100 flex items-center justify-between animate-pop">
                    <div className="min-w-0 flex-1 mr-4">
                        <p className="font-black text-slate-800 truncate">{item.name}</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">R{item.pricePerUnit} x {item.qty}{item.unitOfMeasure === 'unit' ? 'ea' : 'kg'}</p>
                    </div>
                    <div className="flex items-center bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden h-10">
                        <button onClick={() => updateQty(item.id, item.qty - (item.unitOfMeasure==='unit'?1:0.1))} className="w-10 h-full hover:bg-slate-50 transition-colors"><i className="fas fa-minus text-[10px]"></i></button>
                        <QuantityInput value={item.qty} onChange={(n:any)=>updateQty(item.id, n, false)} onBlurRemove={()=>updateQty(item.id, 0, true)} step={item.unitOfMeasure==='unit'?'1':'0.001'} />
                        <button onClick={() => updateQty(item.id, item.qty + (item.unitOfMeasure==='unit'?1:0.1))} className="w-10 h-full hover:bg-slate-50 transition-colors"><i className="fas fa-plus text-[10px]"></i></button>
                    </div>
                </div>
            ))}
        </div>
        <div className="p-8 bg-slate-50 border-t border-slate-100 space-y-6">
            <div className="flex justify-between items-end">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Grand Total</span>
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
          <div className="mb-8 flex gap-4 animate-slide-up">
              <div className="flex-1 relative group">
                  <i className="fas fa-search absolute left-6 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary-500 transition-colors"></i>
                  <input placeholder="Scan or search products..." className="w-full bg-white border-none rounded-3xl py-4 pl-14 pr-6 shadow-premium outline-none ring-1 ring-slate-100 focus:ring-2 focus:ring-primary-500 transition-all font-medium" value={search} onChange={e=>setSearch(e.target.value)} />
              </div>
          </div>
          
          <div className="flex-1 overflow-y-auto scrollbar-hide">
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-20">
                  {inventory.filter(i=>i.name.toLowerCase().includes(search.toLowerCase())).map((item, idx) => (
                      <button key={item.id} onClick={()=>addToCart(item)} disabled={isBlocked || item.currentStockLevel<=0} className="bg-white p-2 rounded-[2rem] shadow-premium border border-slate-50 hover:border-primary-200 transition-all group relative overflow-hidden flex flex-col animate-slide-up" style={{animationDelay:`${idx*20}ms`}}>
                          <div className="aspect-square rounded-[1.5rem] bg-slate-50 overflow-hidden relative mb-4">
                              {item.imageUrl ? <img src={item.imageUrl} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" alt="" /> : <div className="w-full h-full flex items-center justify-center text-slate-200 text-3xl"><i className="fas fa-drumstick-bite"></i></div>}
                              <div className="absolute top-3 right-3 bg-white/80 backdrop-blur text-[9px] font-black px-3 py-1 rounded-full text-slate-900 border border-white/50">{item.currentStockLevel.toFixed(1)}{item.unitOfMeasure==='unit'?'':'kg'}</div>
                          </div>
                          <div className="px-3 pb-4">
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{item.type}</p>
                              <h4 className="font-black text-slate-900 text-lg leading-tight truncate group-hover:text-primary-600 transition-colors">{item.name}</h4>
                              <p className="font-black text-slate-900 mt-2">R{item.pricePerUnit}<span className="text-[10px] text-slate-400 font-bold ml-1">/{item.unitOfMeasure==='unit'?'ea':'kg'}</span></p>
                          </div>
                      </button>
                  ))}
              </div>
          </div>
      </div>

      <div className="hidden lg:block w-[400px] shrink-0 h-full">{renderCart(false)}</div>
      
      <button onClick={()=>setIsMobileCartOpen(true)} className="lg:hidden fixed bottom-10 right-10 w-20 h-20 bg-primary-600 text-white rounded-full shadow-glow-orange z-50 flex items-center justify-center text-2xl transition-transform active:scale-90">
          <div className="relative">
              <i className="fas fa-shopping-basket"></i>
              {cart.length > 0 && <span className="absolute -top-3 -right-3 bg-white text-primary-600 text-[10px] font-black w-6 h-6 flex items-center justify-center rounded-full border-2 border-primary-600">{cart.length}</span>}
          </div>
      </button>

      {isMobileCartOpen && <div className="fixed inset-0 z-[60] bg-white animate-slide-up"><div className="absolute top-8 right-8 z-[70]"><button onClick={()=>setIsMobileCartOpen(false)} className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-900"><i className="fas fa-times"></i></button></div>{renderCart(true)}</div>}

      {showConfirmModal && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-md z-[100] flex items-center justify-center p-6 animate-[fadeIn_0.2s]">
          <div className="bg-white rounded-[3rem] p-12 max-w-sm w-full shadow-2xl animate-pop text-center">
            <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-3xl mx-auto mb-8"><i className="fas fa-receipt"></i></div>
            <h3 className="text-2xl font-black mb-2">Finalize Sale?</h3>
            <p className="text-slate-500 font-medium mb-10">Process transaction for <span className="text-slate-900 font-bold">R{total.toLocaleString()}</span> via {paymentMethod.toUpperCase()}?</p>
            <div className="flex gap-4">
                <button onClick={()=>setShowConfirmModal(false)} className="flex-1 py-4 font-black text-slate-400 hover:text-slate-900 transition-colors">CANCEL</button>
                <button onClick={finalizeSale} className="flex-1 py-4 bg-slate-950 text-white rounded-2xl font-black shadow-premium">CONFIRM</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
