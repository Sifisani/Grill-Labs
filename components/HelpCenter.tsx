import React, { useState } from 'react';

interface HelpCenterProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpCenter: React.FC<HelpCenterProps> = ({ isOpen, onClose }) => {
  const [activeSection, setActiveSection] = useState<string | null>('start');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] overflow-hidden pointer-events-auto">
      <div className="absolute inset-0 bg-gray-900/50 backdrop-blur-sm transition-opacity" onClick={onClose} />
      
      <div className="absolute inset-y-0 right-0 w-full max-w-md bg-white shadow-2xl transform transition-transform duration-300 flex flex-col animate-[slideInRight_0.3s]">
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-5 flex justify-between items-center shrink-0 border-b border-gray-800">
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-lg">
                 <i className="fas fa-book-open"></i>
             </div>
             <div>
                <h2 className="text-lg font-bold">Operator Manual</h2>
                <p className="text-[10px] opacity-70 uppercase tracking-widest font-black">SOP & Documentation v2.1</p>
             </div>
           </div>
           <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"><i className="fas fa-times"></i></button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50 scrollbar-hide">
           {/* Section 1 */}
           <Section 
             id="start" 
             title="1. Getting Started" 
             icon="fa-rocket"
             isActive={activeSection === 'start'} 
             onClick={() => setActiveSection(activeSection === 'start' ? null : 'start')}
           >
              <ul className="space-y-4 text-sm text-slate-600 leading-relaxed list-disc pl-4">
                  <li><strong>Registration:</strong> Enter Owner Name, Business Name, and Primary Branch.</li>
                  <li><strong>Financial Logic:</strong> Choose <strong>AVCO</strong> (Average Cost - best for processing) or <strong>FIFO</strong> (First-In First-Out - best for retail cuts). <span className="text-red-500 font-bold">Critical:</span> This setting locks your profit calculations.</li>
              </ul>
           </Section>

           {/* Section 2 */}
           <Section 
             id="dashboard" 
             title="2. Dashboard & Monitoring" 
             icon="fa-chart-pie"
             isActive={activeSection === 'dashboard'} 
             onClick={() => setActiveSection(activeSection === 'dashboard' ? null : 'dashboard')}
           >
              <p className="text-sm text-slate-600 mb-2">Your Mission Control center.</p>
              <ul className="space-y-2 text-sm text-slate-600 list-disc pl-4">
                  <li><strong>Projections:</strong> AI forecasts monthly revenue based on current pace.</li>
                  <li><strong>Market Pulse:</strong> Live beef/pork prices from regional reports.</li>
                  <li><strong>Activity Audit:</strong> Real-time feed of staff actions.</li>
                  <li><strong>Multi-Branch:</strong> Toggle between shops using the sidebar list.</li>
              </ul>
           </Section>

           {/* Section 3 */}
           <Section 
             id="inventory" 
             title="3. Inventory Engine" 
             icon="fa-boxes"
             isActive={activeSection === 'inventory'} 
             onClick={() => setActiveSection(activeSection === 'inventory' ? null : 'inventory')}
           >
              <p className="text-sm text-slate-600 mb-2">The ledger for all assets.</p>
              <ul className="space-y-2 text-sm text-slate-600 list-disc pl-4">
                  <li><strong>Add SKU:</strong> Click "New SKU Entry". Set Name, Category, UOM (kg/unit).</li>
                  <li><strong>Pricing:</strong> Enter Cost Price (what you pay) and Selling Price. System calculates Margin %.</li>
                  <li><strong>Stock Levels:</strong> Set Min Alert levels to get low-stock warnings.</li>
                  <li><strong>Audit Trail:</strong> View forensic logs of all stock changes.</li>
              </ul>
           </Section>

           {/* Section 4 */}
           <Section 
             id="pos" 
             title="4. Point of Sale (POS)" 
             icon="fa-cash-register"
             isActive={activeSection === 'pos'} 
             onClick={() => setActiveSection(activeSection === 'pos' ? null : 'pos')}
           >
              <p className="text-sm text-slate-600 mb-2">Designed for speed and touchscreens.</p>
              <ol className="space-y-2 text-sm text-slate-600 list-decimal pl-4">
                  <li><strong>Select Item:</strong> Tap grid. For weighted items, enter kg (e.g. 1.254).</li>
                  <li><strong>Cart:</strong> Review items in sidebar.</li>
                  <li><strong>Checkout:</strong> Click "Checkout Terminal".</li>
                  <li><strong>Payment:</strong> Select Cash (with quick buttons) or Card.</li>
                  <li><strong>Receipt:</strong> Print thermal slip or email digital copy.</li>
              </ol>
           </Section>

           {/* Section 5 */}
           <Section 
             id="analytics" 
             title="5. Financial Intelligence" 
             icon="fa-chart-line"
             isActive={activeSection === 'analytics'} 
             onClick={() => setActiveSection(activeSection === 'analytics' ? null : 'analytics')}
           >
              <ul className="space-y-2 text-sm text-slate-600 list-disc pl-4">
                  <li><strong>Profit Mix:</strong> See which category drives actual profit.</li>
                  <li><strong>Leaderboard:</strong> Top 10 high-margin items.</li>
                  <li><strong>Ledger:</strong> Raw transaction history table.</li>
              </ul>
           </Section>

           {/* Section 6 */}
           <Section 
             id="users" 
             title="6. User Management" 
             icon="fa-users"
             isActive={activeSection === 'users'} 
             onClick={() => setActiveSection(activeSection === 'users' ? null : 'users')}
           >
              <p className="text-sm text-slate-600 mb-2"><strong>Owner Access Only.</strong></p>
              <ul className="space-y-2 text-sm text-slate-600 list-disc pl-4">
                  <li><strong>Cashier:</strong> POS & View Inventory only. No cost prices visible.</li>
                  <li><strong>Manager:</strong> Can manage stock and view sales history.</li>
                  <li><strong>Permissions:</strong> Toggle specific rights per user.</li>
              </ul>
           </Section>
           
           {/* Section 7 */}
           <Section 
             id="tech" 
             title="7. Technical Capabilities" 
             icon="fa-microchip"
             isActive={activeSection === 'tech'} 
             onClick={() => setActiveSection(activeSection === 'tech' ? null : 'tech')}
           >
              <ul className="space-y-2 text-sm text-slate-600 list-disc pl-4">
                  <li><strong>Offline Resilience:</strong> Continue working if internet drops. Syncs on reconnection.</li>
                  <li><strong>Atomic Transactions:</strong> Sales and Stock updates happen simultaneously to prevent data drift.</li>
                  <li><strong>PWA:</strong> Install on Home Screen for native app experience.</li>
              </ul>
           </Section>
        </div>
        
        <div className="p-4 bg-white border-t border-gray-100 text-center">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Grill Labs Help Center</p>
        </div>
      </div>
    </div>
  );
};

const Section = ({ id, title, icon, children, isActive, onClick }: any) => (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm transition-all duration-300">
        <button onClick={onClick} className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-50 transition-colors">
            <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-colors ${isActive ? 'bg-primary-100 text-primary-600' : 'bg-slate-100 text-slate-400'}`}>
                    <i className={`fas ${icon}`}></i>
                </div>
                <span className={`font-bold text-sm transition-colors ${isActive ? 'text-slate-900' : 'text-slate-600'}`}>{title}</span>
            </div>
            <i className={`fas fa-chevron-down transition-transform duration-300 text-xs text-slate-300 ${isActive ? 'rotate-180 text-primary-500' : ''}`}></i>
        </button>
        <div className={`transition-all duration-300 ease-in-out overflow-hidden ${isActive ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}`}>
            <div className="px-4 pb-4 pt-0">
                <div className="border-t border-gray-100 pt-3">
                    {children}
                </div>
            </div>
        </div>
    </div>
);