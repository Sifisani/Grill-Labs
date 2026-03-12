import React from 'react';

interface HelpCenterProps {
  onOpenChat: () => void;
}

export const HelpCenter: React.FC<HelpCenterProps> = ({ onOpenChat }) => {
  return (
    <div className="space-y-8 animate-slide-up pb-20">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <h2 className="text-4xl font-black text-slate-900 tracking-tight">Help Center</h2>
          <div className="flex items-center gap-3 mt-1">
             <span className="text-slate-400 font-bold text-xs uppercase tracking-widest">Support & Documentation</span>
             <span className="w-1 h-1 rounded-full bg-slate-300"></span>
             <span className="text-primary-600 font-black text-xs uppercase tracking-widest">Priority Access</span>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid lg:grid-cols-3 gap-8">
        
        {/* Left Column: Contact & Support Channels */}
        <div className="lg:col-span-1 space-y-6">
            <div className="bg-white rounded-[2.5rem] p-8 shadow-premium border border-slate-100">
                <div className="w-16 h-16 bg-primary-50 rounded-2xl flex items-center justify-center text-primary-600 text-2xl mb-6 shadow-sm">
                    <i className="fas fa-headset"></i>
                </div>
                <h3 className="text-xl font-black text-slate-900 mb-2">Priority Support</h3>
                <p className="text-slate-500 text-sm font-medium mb-8 leading-relaxed">
                    As a valued partner, you have direct access to our engineering team. We typically respond within 24 hours.
                </p>
                
                <div className="space-y-4">
                    <button onClick={onOpenChat} className="w-full flex items-center gap-4 p-4 rounded-2xl bg-primary-600 hover:bg-primary-500 text-white transition-colors group shadow-lg shadow-primary-900/20">
                        <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center text-white shadow-sm transition-colors">
                            <i className="fas fa-comments"></i>
                        </div>
                        <div className="text-left">
                            <div className="text-[10px] font-black uppercase tracking-widest opacity-70">Live Support</div>
                            <div className="font-bold text-sm">Open Chat Console</div>
                        </div>
                    </button>

                    <a href="mailto:sifisani@egrogen.com" className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 hover:bg-primary-50 hover:text-primary-700 transition-colors group border border-slate-100">
                        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-400 group-hover:text-primary-500 shadow-sm transition-colors">
                            <i className="fas fa-envelope"></i>
                        </div>
                        <div>
                            <div className="text-[10px] font-black uppercase tracking-widest opacity-50">Email Engineering</div>
                            <div className="font-bold text-sm">sifisani@egrogen.com</div>
                        </div>
                    </a>

                    <a href="tel:+26876867580" className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 hover:bg-primary-50 hover:text-primary-700 transition-colors group border border-slate-100">
                        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-400 group-hover:text-primary-500 shadow-sm transition-colors">
                            <i className="fas fa-phone"></i>
                        </div>
                        <div>
                            <div className="text-[10px] font-black uppercase tracking-widest opacity-50">Direct Line</div>
                            <div className="font-bold text-sm">+268 7686 7580</div>
                        </div>
                    </a>

                    <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-400 shadow-sm">
                            <i className="fas fa-map-marker-alt"></i>
                        </div>
                        <div>
                            <div className="text-[10px] font-black uppercase tracking-widest opacity-50">HQ Location</div>
                            <div className="font-bold text-sm">Matata, Eswatini</div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-slate-900 rounded-[2.5rem] p-8 shadow-2xl text-white relative overflow-hidden">
                <div className="relative z-10">
                    <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4">System Status</div>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                        <span className="font-black text-xl">All Systems Operational</span>
                    </div>
                    <div className="space-y-3 text-xs font-mono text-slate-400">
                        <div className="flex justify-between"><span>Database</span><span className="text-green-400">ONLINE</span></div>
                        <div className="flex justify-between"><span>API Gateway</span><span className="text-green-400">ONLINE</span></div>
                        <div className="flex justify-between"><span>Auth Services</span><span className="text-green-400">ONLINE</span></div>
                    </div>
                </div>
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary-600/20 blur-3xl -mr-10 -mt-10"></div>
            </div>
        </div>

        {/* Right Column: Knowledge Base */}
        <div className="lg:col-span-2 space-y-8">
            
            {/* Financial Intelligence Guide */}
            <div className="bg-white rounded-[2.5rem] p-8 md:p-10 shadow-premium border border-slate-100">
                <div className="flex items-center gap-4 mb-8">
                    <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600 text-xl shadow-sm">
                        <i className="fas fa-chart-line"></i>
                    </div>
                    <div>
                        <h3 className="text-2xl font-black text-slate-900">Financial Intelligence Guide</h3>
                        <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Understanding your dashboard metrics</p>
                    </div>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                    <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 hover:border-slate-200 transition-colors group">
                        <div className="flex justify-between items-start mb-4">
                            <h4 className="font-black text-slate-900 text-lg group-hover:text-primary-600 transition-colors">Total Revenue</h4>
                            <span className="bg-green-100 text-green-700 text-[9px] font-black uppercase px-2 py-1 rounded-lg">Top Line</span>
                        </div>
                        <p className="text-xs text-slate-500 mb-4 leading-relaxed font-medium">
                            The raw income generated from all sales before any expenses are deducted. This represents the total value of meat and products sold to customers.
                        </p>
                        <div className="bg-white p-4 rounded-xl border border-slate-200 font-mono text-[10px] text-slate-500 shadow-sm">
                            ∑ (Item Price × Quantity Sold)
                        </div>
                    </div>

                    <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 hover:border-slate-200 transition-colors group">
                        <div className="flex justify-between items-start mb-4">
                            <h4 className="font-black text-slate-900 text-lg group-hover:text-primary-600 transition-colors">Gross Profit</h4>
                            <span className="bg-blue-100 text-blue-700 text-[9px] font-black uppercase px-2 py-1 rounded-lg">Real Value</span>
                        </div>
                        <p className="text-xs text-slate-500 mb-4 leading-relaxed font-medium">
                            The money left after subtracting the Cost of Goods Sold (COGS). This pays for your rent, staff, and electricity.
                        </p>
                        <div className="bg-white p-4 rounded-xl border border-slate-200 font-mono text-[10px] text-slate-500 shadow-sm">
                            Total Revenue - (Item Cost × Quantity Sold)
                        </div>
                    </div>

                    <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 hover:border-slate-200 transition-colors group">
                        <div className="flex justify-between items-start mb-4">
                            <h4 className="font-black text-slate-900 text-lg group-hover:text-primary-600 transition-colors">Profit Margin</h4>
                            <span className="bg-amber-100 text-amber-700 text-[9px] font-black uppercase px-2 py-1 rounded-lg">Efficiency</span>
                        </div>
                        <p className="text-xs text-slate-500 mb-4 leading-relaxed font-medium">
                            The percentage of revenue that you keep as profit. A higher margin means your pricing strategy is healthy relative to your supplier costs.
                        </p>
                        <div className="bg-white p-4 rounded-xl border border-slate-200 font-mono text-[10px] text-slate-500 shadow-sm">
                            (Gross Profit ÷ Total Revenue) × 100
                        </div>
                    </div>

                    <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 hover:border-slate-200 transition-colors group">
                        <div className="flex justify-between items-start mb-4">
                            <h4 className="font-black text-slate-900 text-lg group-hover:text-primary-600 transition-colors">Avg Basket Size</h4>
                            <span className="bg-purple-100 text-purple-700 text-[9px] font-black uppercase px-2 py-1 rounded-lg">Customer Value</span>
                        </div>
                        <p className="text-xs text-slate-500 mb-4 leading-relaxed font-medium">
                            The average amount a customer spends in a single visit. Use this to track if upselling strategies (like "add spice?") are working.
                        </p>
                        <div className="bg-white p-4 rounded-xl border border-slate-200 font-mono text-[10px] text-slate-500 shadow-sm">
                            Total Revenue ÷ Number of Transactions
                        </div>
                    </div>
                </div>
            </div>

            {/* FAQ Section */}
            <div className="bg-white rounded-[2.5rem] p-8 md:p-10 shadow-premium border border-slate-100">
                <div className="flex items-center gap-4 mb-8">
                    <div className="w-12 h-12 bg-orange-50 rounded-2xl flex items-center justify-center text-orange-600 text-xl shadow-sm">
                        <i className="fas fa-question"></i>
                    </div>
                    <div>
                        <h3 className="text-2xl font-black text-slate-900">Common Questions</h3>
                        <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Quick answers for operators</p>
                    </div>
                </div>

                <div className="space-y-4">
                    {[
                        { q: "How do I add a new inventory item?", a: "Navigate to the Inventory tab and click the 'New SKU Entry' button. Fill in the details including cost price and selling price to enable margin tracking." },
                        { q: "Can I use this on multiple devices?", a: "Yes. Grill Labs is cloud-based. You can log in from any tablet, laptop, or phone. Data syncs automatically." },
                        { q: "What happens if I lose internet connection?", a: "The app will continue to work in offline mode. Sales will be stored locally and synced once connection is restored." },
                        { q: "How is the 'Low Stock' alert calculated?", a: "You set a 'Min Alert' level for each item. When stock drops below this number, the item is flagged in red on your dashboard." }
                    ].map((faq, i) => (
                        <div key={i} className="border-b border-slate-100 last:border-0 pb-4 last:pb-0">
                            <h5 className="font-black text-slate-900 mb-2 text-sm">{faq.q}</h5>
                            <p className="text-xs text-slate-500 font-medium leading-relaxed">{faq.a}</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};
