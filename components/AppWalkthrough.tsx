
import React, { useState, useEffect } from 'react';

// --- Realistic Mini Views for the Animation ---

const RealLookDashboard = () => (
  <div className="p-4 bg-gray-50 h-full flex flex-col font-sans select-none">
    <div className="flex justify-between items-end mb-4">
      <div>
        <div className="h-2 w-24 bg-gray-800 rounded mb-1.5"></div>
        <div className="h-1.5 w-36 bg-gray-400 rounded"></div>
      </div>
      <div className="bg-primary-600 h-7 px-3 rounded text-[10px] text-white flex items-center justify-center font-bold shadow-sm">
        + New Business
      </div>
    </div>

    {/* Stats Row */}
    <div className="grid grid-cols-3 gap-3 mb-4">
      <div className="bg-white p-3 rounded-lg border border-gray-100 shadow-sm">
        <div className="text-[9px] text-gray-400 font-bold uppercase">Today's Sales</div>
        <div className="text-base font-bold text-gray-800 mt-1">R4,250.00</div>
        <div className="mt-1.5 h-1.5 w-full bg-green-100 rounded overflow-hidden">
           <div className="h-full w-3/4 bg-green-500 rounded"></div>
        </div>
      </div>
      <div className="bg-white p-3 rounded-lg border border-gray-100 shadow-sm">
        <div className="text-[9px] text-gray-400 font-bold uppercase">Low Stock</div>
        <div className="text-base font-bold text-red-600 mt-1">3 Items</div>
        <div className="mt-1.5 h-1.5 w-full bg-red-100 rounded overflow-hidden">
           <div className="h-full w-1/3 bg-red-500 rounded"></div>
        </div>
      </div>
      <div className="bg-white p-3 rounded-lg border border-gray-100 shadow-sm">
        <div className="text-[9px] text-gray-400 font-bold uppercase">Branches</div>
        <div className="text-base font-bold text-blue-600 mt-1">2 Active</div>
        <div className="mt-1.5 h-1.5 w-full bg-blue-100 rounded overflow-hidden">
           <div className="h-full w-full bg-blue-500 rounded"></div>
        </div>
      </div>
    </div>

    {/* Chart Section */}
    <div className="bg-white p-3 rounded-lg border border-gray-100 shadow-sm flex-1 flex flex-col mb-3">
       <div className="text-[10px] font-bold text-gray-700 mb-2">Weekly Revenue Overview</div>
       <div className="flex-1 flex items-end justify-between gap-2 px-2 pb-2 border-b border-gray-100">
          {[35, 55, 40, 70, 50, 85, 60].map((h, i) => (
            <div key={i} className="w-full bg-primary-500 hover:bg-primary-600 rounded-t transition-all duration-500" style={{ height: `${h}%` }}></div>
          ))}
       </div>
       <div className="flex justify-between text-[8px] text-gray-400 mt-1 px-1">
          <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
       </div>
    </div>

    {/* List Section */}
    <div className="bg-white p-2 rounded-lg border border-gray-100 shadow-sm">
       <div className="flex justify-between items-center mb-2">
          <div className="text-[10px] font-bold text-gray-700">Recent Activity</div>
       </div>
       {[1, 2].map(i => (
         <div key={i} className="flex justify-between items-center py-1.5 border-b border-gray-50 text-[9px]">
            <span className="text-gray-600">Sale #102{i} completed</span>
            <span className="font-bold text-green-600">+ R350.00</span>
         </div>
       ))}
    </div>
  </div>
);

const RealLookInventory = () => (
  <div className="p-4 bg-gray-50 h-full flex flex-col font-sans select-none">
    <div className="flex justify-between items-center mb-4">
      <div>
        <div className="text-base font-bold text-gray-800">Inventory</div>
        <div className="text-[9px] text-gray-500">Manage stock & prices</div>
      </div>
      <div className="bg-primary-600 h-7 px-3 rounded text-[10px] text-white flex items-center justify-center font-bold shadow-sm">
        + Add Item
      </div>
    </div>

    <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden flex-1">
      <div className="bg-gray-50 px-4 py-2.5 border-b border-gray-100 flex text-[8px] font-bold text-gray-500 uppercase tracking-wider">
        <div className="w-1/3">Item Details</div>
        <div className="w-1/6 text-center">Type</div>
        <div className="w-1/6 text-right">Stock</div>
        <div className="w-1/6 text-right">Price</div>
        <div className="w-1/6 text-center">Status</div>
      </div>
      {[
        { name: 'T-Bone Steak', type: 'Beef', stock: '45.5 kg', price: 'R189', status: 'In Stock', color: 'green' },
        { name: 'Pork Chops', type: 'Pork', stock: '8.5 kg', price: 'R119', status: 'Low Stock', color: 'red' },
        { name: 'Chicken Breast', type: 'Chicken', stock: '67.2 kg', price: 'R79', status: 'In Stock', color: 'green' },
        { name: 'Boerewors', type: 'Sausage', stock: '34.0 kg', price: 'R89', status: 'In Stock', color: 'green' },
        { name: 'Coca Cola 330ml', type: 'Drinks', stock: '120 ea', price: 'R15', status: 'In Stock', color: 'green' },
      ].map((item, i) => (
        <div key={i} className="px-4 py-3 border-b border-gray-50 flex items-center text-[10px] hover:bg-gray-50">
          <div className="w-1/3 font-bold text-gray-700">{item.name}</div>
          <div className="w-1/6 text-center"><span className="bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded text-[8px]">{item.type}</span></div>
          <div className={`w-1/6 text-right font-medium ${item.color === 'red' ? 'text-red-600' : 'text-gray-600'}`}>{item.stock}</div>
          <div className="w-1/6 text-right text-gray-800 font-bold">{item.price}</div>
          <div className="w-1/6 text-center">
            <span className={`px-2 py-0.5 rounded-full text-[7px] font-bold uppercase ${item.color === 'green' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
              {item.status}
            </span>
          </div>
        </div>
      ))}
    </div>
  </div>
);

const RealLookPOS = () => (
  <div className="h-full flex font-sans bg-gray-100 overflow-hidden select-none">
    {/* Product Grid Area */}
    <div className="flex-1 p-3 flex flex-col">
      <div className="mb-3 flex gap-2">
        <div className="flex-1 bg-white border border-gray-200 rounded px-3 py-1.5 text-[10px] text-gray-400 flex items-center">
          <i className="fas fa-search mr-2"></i> Search products...
        </div>
        <div className="bg-green-100 text-green-700 px-3 py-1.5 rounded text-[9px] font-bold flex items-center">Open</div>
      </div>
      
      <div className="grid grid-cols-3 gap-3 overflow-hidden content-start">
        {[
          { name: 'T-Bone', price: 'R189', type: 'Beef' },
          { name: 'Chops', price: 'R119', type: 'Pork' },
          { name: 'Wors', price: 'R89', type: 'Sausage' },
          { name: 'Wings', price: 'R65', type: 'Chicken' },
          { name: 'Mince', price: 'R79', type: 'Beef' },
          { name: 'Coke', price: 'R15', type: 'Drinks' },
        ].map((item, i) => (
          <div key={i} className="bg-white p-3 rounded border border-gray-200 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group">
            <div className="absolute top-0 right-0 bg-gray-100 text-[7px] px-1.5 py-0.5 rounded-bl text-gray-500 uppercase">{item.type}</div>
            <div className="font-bold text-[11px] text-gray-800 leading-tight mt-1">{item.name}</div>
            <div className="font-bold text-[12px] text-primary-600 mt-auto">{item.price}<span className="text-[8px] text-gray-400 font-normal">/kg</span></div>
          </div>
        ))}
      </div>
    </div>

    {/* Cart Sidebar */}
    <div className="w-1/3 bg-white border-l border-gray-200 flex flex-col h-full shadow-lg z-10">
      <div className="p-3 bg-gray-50 border-b border-gray-100">
        <div className="font-bold text-[11px] text-gray-800">Current Sale</div>
      </div>
      <div className="flex-1 p-3 space-y-2 overflow-hidden">
        <div className="flex justify-between items-center text-[9px] bg-gray-50 p-2 rounded border border-gray-100">
           <div>
             <div className="font-bold text-gray-700">T-Bone Steak</div>
             <div className="text-gray-400">1.5kg @ R189</div>
           </div>
           <div className="font-bold">R283.50</div>
        </div>
        <div className="flex justify-between items-center text-[9px] bg-gray-50 p-2 rounded border border-gray-100">
           <div>
             <div className="font-bold text-gray-700">Coca Cola</div>
             <div className="text-gray-400">2 ea @ R15</div>
           </div>
           <div className="font-bold">R30.00</div>
        </div>
      </div>
      <div className="p-3 bg-gray-50 border-t border-gray-200">
         <div className="flex justify-between text-[10px] font-bold text-gray-800 mb-2">
            <span>Total</span>
            <span>R313.50</span>
         </div>
         <div className="w-full bg-primary-600 text-white text-[10px] font-bold py-2 rounded text-center shadow">
            PAY / COMPLETE
         </div>
      </div>
    </div>
  </div>
);

const RealLookHistory = () => (
  <div className="p-4 bg-gray-50 h-full flex flex-col font-sans select-none">
    <div className="mb-4">
       <div className="text-base font-bold text-gray-800">Sales History</div>
       <div className="flex gap-1 mt-1.5">
          {['Day', 'Week', 'Month'].map((t, i) => (
             <div key={t} className={`px-3 py-0.5 rounded text-[9px] font-bold ${i===1 ? 'bg-primary-100 text-primary-700' : 'bg-white border border-gray-200 text-gray-500'}`}>{t}</div>
          ))}
       </div>
    </div>

    {/* KPI Row */}
    <div className="grid grid-cols-4 gap-2 mb-4">
       {[
          { label: 'Revenue', val: 'R15k', color: 'text-gray-800' },
          { label: 'Profit', val: 'R4.2k', color: 'text-green-600' },
          { label: 'Margin', val: '28%', color: 'text-blue-600' },
          { label: 'Orders', val: '142', color: 'text-gray-800' },
       ].map((stat, i) => (
          <div key={i} className="bg-white p-2 rounded border border-gray-100 shadow-sm text-center">
             <div className="text-[8px] text-gray-400 uppercase">{stat.label}</div>
             <div className={`text-[11px] font-bold ${stat.color}`}>{stat.val}</div>
          </div>
       ))}
    </div>

    {/* Split: Chart & Table */}
    <div className="flex gap-3 flex-1 overflow-hidden">
       <div className="w-1/3 bg-white p-2 rounded border border-gray-100 shadow-sm flex flex-col justify-end items-center gap-1">
          <div className="text-[8px] font-bold text-gray-400 w-full mb-1">Sales by Type</div>
          {/* Pie Chart Simulation */}
          <div className="relative w-20 h-20 rounded-full border-[8px] border-primary-500 border-r-blue-500 border-b-green-500 border-l-yellow-500"></div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 w-full mt-2">
             {['Beef', 'Pork', 'Chicken', 'Other'].map(l => <div key={l} className="text-[7px] text-gray-500 flex items-center"><div className="w-1.5 h-1.5 rounded-full bg-gray-300 mr-1"></div>{l}</div>)}
          </div>
       </div>

       <div className="flex-1 bg-white rounded border border-gray-100 shadow-sm overflow-hidden flex flex-col">
          <div className="bg-gray-50 px-3 py-1.5 text-[8px] font-bold text-gray-500 flex uppercase">
             <div className="w-1/3">Time</div>
             <div className="w-1/3 text-center">Items</div>
             <div className="w-1/3 text-right">Total</div>
          </div>
          {[
             { time: '14:30', items: '3', total: 'R450.00' },
             { time: '14:15', items: '1', total: 'R89.00' },
             { time: '13:55', items: '5', total: 'R1,200.00' },
             { time: '13:40', items: '2', total: 'R150.00' },
             { time: '13:10', items: '4', total: 'R320.00' },
          ].map((row, i) => (
             <div key={i} className="px-3 py-2 border-b border-gray-50 flex text-[9px] text-gray-700">
                <div className="w-1/3">{row.time}</div>
                <div className="w-1/3 text-center">{row.items}</div>
                <div className="w-1/3 text-right font-bold">{row.total}</div>
             </div>
          ))}
       </div>
    </div>
  </div>
);

export const AppWalkthrough = () => {
  const [step, setStep] = useState(0);
  const steps = [
    { name: 'Dashboard', component: <RealLookDashboard />, desc: 'Real-time Business Overview' },
    { name: 'Inventory', component: <RealLookInventory />, desc: 'Smart Stock Management' },
    { name: 'Point of Sale', component: <RealLookPOS />, desc: 'Fast & Easy Checkout' },
    { name: 'Analytics', component: <RealLookHistory />, desc: 'Detailed Sales Insights' }
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setStep((prev) => (prev + 1) % steps.length);
    }, 4000); 
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative w-full max-w-3xl mx-auto transform hover:scale-[1.01] transition-transform duration-500">
      {/* Laptop Frame */}
      <div className="bg-gray-800 rounded-t-2xl p-4 pb-0 shadow-2xl border border-gray-700">
        <div className="bg-gray-900 rounded-t-lg p-2 pb-0 ring-1 ring-white/10">
          <div className="h-2 flex justify-center items-center mb-2 space-x-1">
             <div className="w-1 h-1 bg-gray-700 rounded-full"></div>
             <div className="w-1.5 h-1.5 bg-black rounded-full border border-gray-600"></div>
          </div>
          
          {/* Laptop Screen - Aspect Ratio 16/10 for bigger view */}
          <div className="bg-white aspect-[16/10] w-full rounded-t overflow-hidden relative">
            <div className="h-8 bg-primary-600 flex items-center px-4 justify-between border-b border-primary-700">
               <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-400"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-yellow-400"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-green-400"></div>
               </div>
               <div className="h-4 w-48 bg-primary-700 rounded-md opacity-50"></div>
               <div className="w-12 flex justify-end gap-1">
                  <div className="w-3 h-3 bg-primary-500 rounded-full"></div>
               </div>
            </div>
            
            <div className="relative h-[calc(100%-2rem)] bg-gray-50 overflow-hidden group-hover:cursor-default">
               {steps.map((s, i) => (
                 <div 
                   key={i}
                   className={`absolute inset-0 transition-all duration-700 transform ${
                     i === step 
                       ? 'opacity-100 translate-x-0' 
                       : i < step 
                         ? 'opacity-0 -translate-x-10 scale-95' 
                         : 'opacity-0 translate-x-10 scale-95'
                   }`}
                 >
                   {s.component}
                 </div>
               ))}
            </div>

            <div className="absolute bottom-6 left-0 right-0 text-center pointer-events-none">
              <span className="inline-block bg-black/80 backdrop-blur text-white text-xs font-bold px-4 py-2 rounded-full shadow-lg transition-all duration-300 border border-white/10 tracking-wide uppercase">
                {steps[step].desc}
              </span>
            </div>
          </div>
        </div>
      </div>
      {/* Laptop Base */}
      <div className="bg-gray-700 h-5 rounded-b-xl shadow-xl border-t border-gray-600 mx-6 flex justify-center relative">
         <div className="w-32 h-2 bg-gray-600 rounded-b-md absolute top-0"></div>
      </div>
      
      {/* Reflection/Glow */}
      <div className="absolute -bottom-12 left-12 right-12 h-10 bg-black/30 blur-2xl rounded-[100%]"></div>
    </div>
  );
};
