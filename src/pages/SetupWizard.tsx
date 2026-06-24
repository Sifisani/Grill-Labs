import React, { useState, useContext } from 'react';
import { db } from '@infra/db';
import { AuthContext } from '@ui/contexts/AuthContext';
import { Business, CostingMethod } from '@core/domain/types';
import { Logo } from '../components/Logo';

interface SetupWizardProps {
  onComplete: () => void;
}

export const SetupWizard: React.FC<SetupWizardProps> = ({ onComplete }) => {
  const { user } = useContext(AuthContext);
  const [selectedMethod, setSelectedMethod] = useState<CostingMethod | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCommit = async () => {
    if (!user || !selectedMethod) return;
    setIsSubmitting(true);

    try {
      const ownerId = user.ownerId || user.id;

      // 1. Get the user's business
      let businesses = db.getBusinesses(ownerId);
      let biz = businesses[0];

      // CTO FIX: Auto-Heal "Zombie" Accounts (Owner exists, but Business data is missing)
      if (!biz) {
          console.warn("SetupWizard: No business entity found for owner. Auto-creating recovery entity.");
          
          const newBizPayload = {
              name: `${user.firstName || 'My'} Butchery Enterprise`,
              address: 'Headquarters',
              contactNumber: user.phoneNumber || '',
              ownerId: ownerId,
              isSetupComplete: false
          };

          // Create Business
          const res = await db.write('businesses', newBizPayload);
          biz = res as Business;

          // Create Default Branch to prevent Dashboard errors
          await db.write('butcheries', {
              businessId: biz.id,
              name: 'Main Branch',
              location: 'Main St',
              ownerId: ownerId
          });
      }

      // 2. Update the business configuration
      await db.completeBusinessSetup(biz.id, {
        costingMethod: selectedMethod,
        tradingHours: biz.tradingHours || [], // Keep existing or empty
        butcheryName: biz.name // Keep existing
      });

      // 3. Proceed to App
      onComplete();
    } catch (err) {
      console.error("Setup failed:", err);
      alert("System Error: Could not save configuration. Please try again.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 animate-[fadeIn_0.5s]">
      <div className="max-w-5xl w-full">
        
        {/* Header */}
        <div className="text-center mb-12">
           <div className="inline-block p-4 bg-white rounded-[2rem] shadow-xl mb-6">
             <Logo className="w-16 h-16" showText={false} />
           </div>
           <h1 className="text-4xl md:text-5xl font-black text-slate-900 tracking-tight mb-4">Financial Core Logic</h1>
           <p className="text-slate-500 text-lg max-w-2xl mx-auto font-medium">
             Before we open the dashboard, Grill Labs needs to know how you value your meat stock. 
             This choice affects your <span className="text-primary-600 font-bold">Gross Profit</span> calculations.
           </p>
        </div>

        {/* The Choice Grid */}
        <div className="grid md:grid-cols-2 gap-8 mb-12">
            
            {/* AVCO Card */}
            <button 
              onClick={() => setSelectedMethod('AVCO')}
              className={`relative group text-left p-10 rounded-[3rem] border-2 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl ${selectedMethod === 'AVCO' ? 'bg-slate-900 border-slate-900 shadow-2xl scale-[1.02]' : 'bg-white border-white hover:border-blue-200 shadow-premium'}`}
            >
                <div className={`w-16 h-16 rounded-3xl flex items-center justify-center text-3xl mb-6 transition-colors ${selectedMethod === 'AVCO' ? 'bg-primary-600 text-white' : 'bg-blue-50 text-blue-500'}`}>
                    <i className="fas fa-calculator"></i>
                </div>
                <h3 className={`text-2xl font-black mb-2 ${selectedMethod === 'AVCO' ? 'text-white' : 'text-slate-900'}`}>AVCO Method</h3>
                <p className={`text-[10px] font-black uppercase tracking-widest mb-6 ${selectedMethod === 'AVCO' ? 'text-slate-400' : 'text-blue-500'}`}>Average Cost Valuation</p>
                
                <div className={`space-y-4 text-sm font-medium leading-relaxed ${selectedMethod === 'AVCO' ? 'text-slate-300' : 'text-slate-500'}`}>
                    <p>New stock prices are <strong>blended</strong> with existing stock values. The Cost Price changes gradually.</p>
                    <div className={`p-4 rounded-2xl ${selectedMethod === 'AVCO' ? 'bg-white/10' : 'bg-slate-50'}`}>
                       <span className={`block text-[10px] font-black uppercase tracking-widest mb-1 ${selectedMethod === 'AVCO' ? 'text-green-400' : 'text-green-600'}`}>Best For:</span>
                       Processing Butcheries (Mince, Wors, Sausages) where batches are mixed together.
                    </div>
                </div>
                
                {selectedMethod === 'AVCO' && (
                   <div className="absolute top-8 right-8 text-green-500 text-2xl animate-pop">
                       <i className="fas fa-check-circle"></i>
                   </div>
                )}
            </button>

            {/* FIFO Card */}
            <button 
              onClick={() => setSelectedMethod('FIFO')}
              className={`relative group text-left p-10 rounded-[3rem] border-2 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl ${selectedMethod === 'FIFO' ? 'bg-slate-900 border-slate-900 shadow-2xl scale-[1.02]' : 'bg-white border-white hover:border-green-200 shadow-premium'}`}
            >
                <div className={`w-16 h-16 rounded-3xl flex items-center justify-center text-3xl mb-6 transition-colors ${selectedMethod === 'FIFO' ? 'bg-green-500 text-white' : 'bg-green-50 text-green-500'}`}>
                    <i className="fas fa-layer-group"></i>
                </div>
                <h3 className={`text-2xl font-black mb-2 ${selectedMethod === 'FIFO' ? 'text-white' : 'text-slate-900'}`}>FIFO Method</h3>
                <p className={`text-[10px] font-black uppercase tracking-widest mb-6 ${selectedMethod === 'FIFO' ? 'text-slate-400' : 'text-green-500'}`}>First-In, First-Out</p>
                
                <div className={`space-y-4 text-sm font-medium leading-relaxed ${selectedMethod === 'FIFO' ? 'text-slate-300' : 'text-slate-500'}`}>
                    <p>The oldest stock is sold first. The Cost Price used for profit calculation is exactly what you paid for that specific batch.</p>
                    <div className={`p-4 rounded-2xl ${selectedMethod === 'FIFO' ? 'bg-white/10' : 'bg-slate-50'}`}>
                       <span className={`block text-[10px] font-black uppercase tracking-widest mb-1 ${selectedMethod === 'FIFO' ? 'text-green-400' : 'text-green-600'}`}>Best For:</span>
                       Retail Butcheries selling whole cuts (Steaks, Roasts) and pre-packed items.
                    </div>
                </div>

                {selectedMethod === 'FIFO' && (
                   <div className="absolute top-8 right-8 text-green-500 text-2xl animate-pop">
                       <i className="fas fa-check-circle"></i>
                   </div>
                )}
            </button>
        </div>

        {/* Action Bar */}
        <div className="text-center">
            <button 
                onClick={handleCommit}
                disabled={!selectedMethod || isSubmitting}
                className="bg-primary-600 text-white text-sm font-black uppercase tracking-[0.2em] py-6 px-16 rounded-[2rem] shadow-glow-orange hover:bg-primary-500 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:scale-100 disabled:shadow-none"
            >
                {isSubmitting ? (
                    <span><i className="fas fa-spinner fa-spin mr-3"></i> Configuring Database...</span>
                ) : (
                    <span>Confirm & Launch <i className="fas fa-rocket ml-3"></i></span>
                )}
            </button>
            <p className="mt-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                This setting locks the financial algorithm for your business entity.
            </p>
        </div>

      </div>
    </div>
  );
};