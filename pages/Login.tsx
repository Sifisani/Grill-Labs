
import React, { useState, useContext, useRef } from 'react';
import { AuthContext } from '../services/AuthContext';
import { Logo } from '../components/Logo';
import { AppWalkthrough } from '../components/AppWalkthrough';

interface LoginProps {
  onBack: () => void;
}

export const Login: React.FC<LoginProps> = ({ onBack }) => {
  const { login, forgotPassword } = useContext(AuthContext);
  const [view, setView] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Hidden Dev Mode State
  const [showDevMode, setShowDevMode] = useState(false);
  const clickCount = useRef(0);
  const resetTimer = useRef<any>(null);

  const handleVersionClick = () => {
    clickCount.current += 1;
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => { clickCount.current = 0; }, 2000);
    if (clickCount.current >= 3) {
      setShowDevMode(true);
      clickCount.current = 0;
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      const res = await login(email, password);
      if (!res.success) setError(res.error || 'Login failed');
    } catch (err) {
      setError('An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoAccess = async (role: 'owner' | 'cashier') => {
      setError('');
      setIsSubmitting(true);
      try {
          const demoEmail = `${role}@grilllabs.com`;
          const res = await login(demoEmail, 'demo123');
          if (!res.success) setError(res.error || 'Demo access failed');
      } catch (err) {
          setError('Demo system unavailable');
      } finally {
          setIsSubmitting(false);
      }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      const res = await forgotPassword(email);
      if (res.success) setInfo('Password reset instructions sent to your email.');
      else setError(res.error || 'Failed to send reset email');
    } catch (err) {
      setError('An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 relative overflow-hidden flex items-center justify-center font-sans p-6">
      
      {/* BACKGROUND LAYER: Ultra-Wide & Sharp "Product Stage" */}
      <div className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none p-4 md:p-8">
        <div className="w-full max-w-[94vw] opacity-[0.35] transform scale-105 md:scale-100 transition-all duration-1000 ease-in-out">
          <AppWalkthrough />
        </div>
      </div>

      {/* TOP NAVIGATION LAYER */}
      <div className="absolute top-0 left-0 right-0 p-6 md:p-10 flex justify-between items-start z-50">
        <button onClick={onBack} className="text-white/60 hover:text-white flex items-center gap-3 transition-all group px-5 py-2.5 rounded-full hover:bg-white/10 backdrop-blur-md border border-white/10 shadow-lg">
          <i className="fas fa-arrow-left text-sm group-hover:-translate-x-1 transition-transform"></i>
          <span className="text-[10px] font-black tracking-[0.2em] uppercase">Gateway</span>
        </button>

        {/* Floating Sandbox Access */}
        <div className="hidden md:flex items-center gap-2 bg-slate-900/80 backdrop-blur-2xl border border-white/10 p-2 rounded-[1.25rem] shadow-2xl animate-slide-up">
            <div className="px-4 py-1 border-r border-white/10 mr-1">
                <p className="text-[9px] font-black text-primary-500 uppercase tracking-widest leading-none mb-1">Sandbox</p>
                <p className="text-[10px] text-white/70 font-medium">Evaluator Access</p>
            </div>
            <div className="flex gap-1.5">
                <button 
                    onClick={() => handleDemoAccess('owner')}
                    className="px-5 py-2.5 bg-white text-slate-900 rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-primary-500 hover:text-white transition-all shadow-glow-orange"
                >
                    Owner
                </button>
                <button 
                    onClick={() => handleDemoAccess('cashier')}
                    className="px-5 py-2.5 bg-slate-800 text-white border border-white/5 rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-slate-700 transition-all"
                >
                    Staff
                </button>
            </div>
        </div>
      </div>

      {/* HERO LAYER: The Centered, Floating Login Card */}
      <div className="relative z-20 w-full max-w-xl animate-pop mt-12 md:mt-0">
           <div className="w-full bg-white/95 backdrop-blur-[40px] p-10 md:p-16 rounded-[3.5rem] shadow-[0_60px_150px_-30px_rgba(0,0,0,1)] relative overflow-hidden border border-white/40 animate-float">
               {/* Ambient accent */}
               <div className="absolute top-0 right-0 w-80 h-80 bg-primary-500/10 blur-[80px] -mr-40 -mt-40"></div>
               
               <div className="text-center mb-10 relative z-10">
                  <div className="bg-slate-950 inline-block p-5 rounded-[2rem] mb-8 shadow-2xl scale-110 border border-white/10">
                    <Logo className="w-12 h-12" showText={false} />
                  </div>
                  <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-3 uppercase">System Access</h1>
                  <p className="text-slate-400 font-bold tracking-[0.15em] text-[10px] uppercase">Enterprise Operating Environment v2.1</p>
               </div>

               {error && <div className="mb-8 bg-red-50 text-red-600 text-sm font-bold p-5 rounded-2xl border border-red-100 flex items-center gap-4 animate-slide-up">
                  <i className="fas fa-shield-virus text-lg"></i>
                  <span>{error}</span>
               </div>}

               {info && <div className="mb-8 bg-green-50 text-green-600 text-sm font-bold p-5 rounded-2xl border border-green-100 flex items-center gap-4 animate-slide-up">
                  <i className="fas fa-check-circle text-lg"></i>
                  <span>{info}</span>
               </div>}

               {view === 'forgot' ? (
                 <form onSubmit={handleForgotSubmit} className="space-y-6 relative z-10">
                    <div className="group">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-2 group-focus-within:text-primary-600 transition-colors">Account Email</label>
                        <input type="email" required placeholder="name@business.com" className="w-full bg-slate-50 border-none rounded-2xl px-8 py-5 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-800 transition-all" value={email} onChange={e => setEmail(e.target.value)} />
                    </div>
                    <button type="submit" disabled={isSubmitting} className="w-full py-6 bg-slate-950 text-white rounded-2xl font-black shadow-premium hover:bg-primary-600 transition-all uppercase tracking-widest text-xs">
                        {isSubmitting ? <i className="fas fa-spinner fa-spin"></i> : 'INITIATE RESET'}
                    </button>
                    <button type="button" onClick={() => setView('login')} className="w-full text-center text-[10px] font-black text-slate-400 hover:text-slate-950 py-2 uppercase tracking-[0.2em]">Return to Credentials</button>
                 </form>
               ) : (
                 <form onSubmit={handleLoginSubmit} className="space-y-6 relative z-10">
                    <div className="group">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-2 group-focus-within:text-primary-600 transition-colors">Operator Identity</label>
                        <input type="email" required placeholder="Email Address" className="w-full bg-slate-50 border-none rounded-2xl px-8 py-5 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-800 transition-all" value={email} onChange={e => setEmail(e.target.value)} />
                    </div>
                    <div className="group">
                        <div className="flex justify-between items-center mb-2 ml-2">
                             <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest group-focus-within:text-primary-600 transition-colors">Secure Key</label>
                             <button type="button" onClick={() => setView('forgot')} className="text-[9px] font-black text-primary-600 uppercase hover:underline tracking-widest">Forgot?</button>
                        </div>
                        <input type="password" required placeholder="••••••••" className="w-full bg-slate-50 border-none rounded-2xl px-8 py-5 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-800 transition-all" value={password} onChange={e => setPassword(e.target.value)} />
                    </div>
                    
                    <button type="submit" disabled={isSubmitting} className="w-full py-6 bg-slate-950 text-white rounded-3xl font-black shadow-[0_20px_40px_-10px_rgba(0,0,0,0.3)] hover:bg-primary-600 hover:shadow-glow-orange transition-all uppercase tracking-[0.3em] text-xs">
                        {isSubmitting ? <i className="fas fa-spinner fa-spin"></i> : 'AUTHENTICATE'}
                    </button>

                    <div className="pt-8 border-t border-slate-100 mt-10 text-center">
                        <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-6">New Operator?</p>
                        <button type="button" onClick={onBack} className="bg-slate-50 text-slate-900 border border-slate-200 px-10 py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-white hover:shadow-sm transition-all">Launch Registration Wizard</button>
                    </div>
                 </form>
               )}

               {showDevMode && (
                 <div className="mt-8 animate-pop">
                    <button onClick={() => {setEmail('developer@grilllabs.com'); setPassword('demo123');}} className="w-full py-4 bg-amber-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg">Developer Bypass Active</button>
                 </div>
               )}

               <div className="mt-12 text-center text-[10px] font-black text-slate-200 uppercase tracking-[0.4em] cursor-default select-none hover:text-primary-500 transition-colors" onClick={handleVersionClick}>
                  GRILL LABS &bull; CLOUD 2.1
               </div>
           </div>
           
           {/* Mobile-only demo links */}
           <div className="lg:hidden mt-8 flex flex-col gap-3">
                <button 
                    onClick={() => handleDemoAccess('owner')}
                    className="w-full py-4 bg-white/10 backdrop-blur-md text-white border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest"
                >
                    Reviewer Demo Access
                </button>
           </div>
      </div>

      {/* Corner Attribution */}
      <div className="absolute bottom-8 right-8 z-50 text-white/30 text-[10px] font-black uppercase tracking-widest hidden md:block">
         Proudly Eswatini &bull; Egrogen Studios
      </div>
    </div>
  );
};
