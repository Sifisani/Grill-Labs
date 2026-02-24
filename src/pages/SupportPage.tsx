
import React from 'react';
import { Logo } from '../components/Logo';

interface SupportPageProps {
  onBack: () => void;
}

export const SupportPage: React.FC<SupportPageProps> = ({ onBack }) => {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 font-sans">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-30">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2 cursor-pointer" onClick={onBack}>
            <Logo className="w-8 h-8" />
            <span className="font-bold text-xl text-gray-900">Grill Labs</span>
          </div>
          <button 
            onClick={onBack}
            className="text-sm font-medium text-gray-500 hover:text-primary-600 transition-colors flex items-center gap-2"
          >
            <i className="fas fa-arrow-left"></i> Back to Home
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="container mx-auto px-4 py-12 max-w-4xl">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 md:p-12 text-center md:text-left">
          <div className="flex flex-col md:flex-row items-start justify-between gap-8">
            <div className="flex-1">
                <span className="text-primary-600 font-bold tracking-widest uppercase text-xs mb-2 block">We're here to help</span>
                <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4">Contact Support</h1>
                <p className="text-gray-500 mb-8 text-lg leading-relaxed">
                    Need assistance with the Grill Labs platform? Our dedicated support team is ready to help you resolve issues and answer your questions.
                </p>

                <div className="space-y-6">
                    {/* Email */}
                    <div className="flex items-start gap-4 p-4 rounded-xl bg-gray-50 border border-gray-100 hover:border-primary-200 transition-colors group">
                        <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-primary-600 shadow-sm group-hover:scale-110 transition-transform">
                            <i className="fas fa-envelope text-xl"></i>
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-900">Email Us</h3>
                            <p className="text-sm text-gray-500 mb-1">For general inquiries and technical support</p>
                            <a href="mailto:sifisani@egrogen.com" className="text-primary-600 font-bold hover:underline">sifisani@egrogen.com</a>
                        </div>
                    </div>

                    {/* Phone */}
                    <div className="flex items-start gap-4 p-4 rounded-xl bg-gray-50 border border-gray-100 hover:border-primary-200 transition-colors group">
                        <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-primary-600 shadow-sm group-hover:scale-110 transition-transform">
                            <i className="fas fa-phone text-xl"></i>
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-900">Call Us</h3>
                            <p className="text-sm text-gray-500 mb-1">Mon-Fri from 8am to 5pm</p>
                            <a href="tel:+26876867580" className="text-primary-600 font-bold hover:underline">+268 7686 7580</a>
                        </div>
                    </div>

                    {/* Address */}
                    <div className="flex items-start gap-4 p-4 rounded-xl bg-gray-50 border border-gray-100 hover:border-primary-200 transition-colors group">
                        <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-primary-600 shadow-sm group-hover:scale-110 transition-transform">
                            <i className="fas fa-map-marker-alt text-xl"></i>
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-900">Visit Us / Mail</h3>
                            <p className="text-sm text-gray-500 mb-1">Headquarters</p>
                            <p className="text-gray-800 font-medium">
                                P.O. Box 228<br/>
                                Matata<br/>
                                Eswatini
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Visual / Illustration Side */}
            <div className="hidden md:flex w-1/3 flex-col items-center justify-center bg-primary-50 rounded-2xl p-8 border border-primary-100">
                <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center mb-6 shadow-md animate-[bounce_3s_infinite]">
                    <i className="fas fa-headset text-4xl text-primary-500"></i>
                </div>
                <h3 className="font-bold text-gray-900 text-center mb-2">Priority Support</h3>
                <p className="text-center text-sm text-gray-600 mb-6">
                    Our beta partners get direct access to our engineering team.
                </p>
                <div className="w-full h-1 bg-gray-200 rounded-full overflow-hidden">
                    <div className="w-2/3 h-full bg-primary-500"></div>
                </div>
                <p className="text-xs text-gray-400 mt-2">Response time: &lt; 24h</p>
            </div>
          </div>
        </div>

        {/* Financial Intelligence Guide */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 md:p-12 mt-8">
            <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 bg-primary-50 rounded-xl flex items-center justify-center text-primary-600">
                    <i className="fas fa-chart-line"></i>
                </div>
                <h2 className="text-2xl font-black text-gray-900">Financial Intelligence Guide</h2>
            </div>
            
            <div className="grid md:grid-cols-2 gap-8">
                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                    <div className="flex justify-between items-start mb-4">
                        <h3 className="font-black text-slate-900 text-lg">Total Revenue</h3>
                        <span className="bg-green-100 text-green-700 text-[10px] font-black uppercase px-2 py-1 rounded">Top Line</span>
                    </div>
                    <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                        The raw income generated from all sales before any expenses are deducted. This represents the total value of meat and products sold to customers.
                    </p>
                    <div className="bg-white p-3 rounded-xl border border-slate-200 font-mono text-xs text-slate-500">
                        ∑ (Item Price × Quantity Sold)
                    </div>
                </div>

                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                    <div className="flex justify-between items-start mb-4">
                        <h3 className="font-black text-slate-900 text-lg">Gross Profit</h3>
                        <span className="bg-blue-100 text-blue-700 text-[10px] font-black uppercase px-2 py-1 rounded">Real Value</span>
                    </div>
                    <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                        The money left after subtracting the Cost of Goods Sold (COGS). This pays for your rent, staff, and electricity.
                    </p>
                    <div className="bg-white p-3 rounded-xl border border-slate-200 font-mono text-xs text-slate-500">
                        Total Revenue - (Item Cost × Quantity Sold)
                    </div>
                </div>

                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                    <div className="flex justify-between items-start mb-4">
                        <h3 className="font-black text-slate-900 text-lg">Profit Margin</h3>
                        <span className="bg-amber-100 text-amber-700 text-[10px] font-black uppercase px-2 py-1 rounded">Efficiency</span>
                    </div>
                    <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                        The percentage of revenue that you keep as profit. A higher margin means your pricing strategy is healthy relative to your supplier costs.
                    </p>
                    <div className="bg-white p-3 rounded-xl border border-slate-200 font-mono text-xs text-slate-500">
                        (Gross Profit ÷ Total Revenue) × 100
                    </div>
                </div>

                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                    <div className="flex justify-between items-start mb-4">
                        <h3 className="font-black text-slate-900 text-lg">Avg Basket Size</h3>
                        <span className="bg-purple-100 text-purple-700 text-[10px] font-black uppercase px-2 py-1 rounded">Customer Value</span>
                    </div>
                    <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                        The average amount a customer spends in a single visit. Use this to track if upselling strategies (like "add spice?") are working.
                    </p>
                    <div className="bg-white p-3 rounded-xl border border-slate-200 font-mono text-xs text-slate-500">
                        Total Revenue ÷ Number of Transactions
                    </div>
                </div>
            </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-gray-100 py-8 text-center text-sm text-gray-500">
        <p>&copy; {new Date().getFullYear()} EGROGEN STUDIOS. All rights reserved.</p>
      </footer>
    </div>
  );
};
