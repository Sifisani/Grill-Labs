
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
    <div className="min-h-screen bg-gray-900 relative overflow-hidden flex items-center justify-center font-sans">
      <button onClick={onBack} className="absolute top-6 left-6 z-50 text-white/60 hover:text-white flex items-center gap-3 transition-colors group">
        <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-primary-600 transition-all duration-300">
          <i className="fas fa-arrow-left text-sm group-hover:-translate-x-1 transition-transform"></i>
        </div>
        <span className="text-sm font-bold tracking-wide uppercase">Back to Home</span>
      </button>

      <div className="container mx-auto px-4 relative z-10 flex flex-col lg:flex-row h-full items-center justify-between gap-12 lg:gap-0">
        <div className="hidden lg:flex w-full lg:w-2/3 flex-col items-center justify-center">
           <div className="text-center">
             <h2 className="text-5xl font-extrabold text-white mb-6 tracking-tight">Access Your Console</h2>
             <p className="text-gray-400 text-lg max-w-md mx-auto mb-12">The most advanced butchery management system in Eswatini.</p>
             <AppWalkthrough />
           </div>
        </div>

        <div className="w-full lg:w-1/3 flex justify-center lg:justify-end">
           <div className="w-full max-w-md bg-white p-10 rounded-[2.5rem] shadow-2xl">
               <div className="text-center mb-10">
                  <Logo className="w-16 h-16 mx-auto mb-4" showText={false} />
                  <h2 className="text-2xl font-black text-slate-900">{view === 'forgot' ? 'Reset Account' : 'Welcome Back'}</h2>
                  <p className="text-slate-500 mt-2 text-sm">Authorized access only.</p>
               </div>

               {error && <div className="mb-6 bg-red-50 text-red-600 text-xs font-bold p-4 rounded-2xl border border-red-100">{error}</div>}
               {info && <div className="mb-6 bg-green-50 text-green-600 text-xs font-bold p-4 rounded-2xl border border-green-100">{info}</div>}

               {view === 'forgot' ? (
                 <form onSubmit={handleForgotSubmit} className="space-y-4">
                    <input type="email" required placeholder="Account Email" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" value={email} onChange={e => setEmail(e.target.value)} />
                    <button type="submit" disabled={isSubmitting} className="w-full py-5 bg-slate-950 text-white rounded-2xl font-black shadow-xl hover:bg-slate-900 transition-all uppercase tracking-widest text-xs">Send Link</button>
                    <button type="button" onClick={() => setView('login')} className="w-full text-center text-xs font-bold text-slate-400 hover:text-slate-950 py-2">Back to Login</button>
                 </form>
               ) : (
                 <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <input type="email" required placeholder="Email Address" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" value={email} onChange={e => setEmail(e.target.value)} />
                    <div className="relative">
                        <input type="password" required placeholder="Password" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" value={password} onChange={e => setPassword(e.target.value)} />
                        <button type="button" onClick={() => setView('forgot')} className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-primary-600 uppercase hover:underline">Forgot?</button>
                    </div>
                    <button type="submit" disabled={isSubmitting} className="w-full py-5 bg-slate-950 text-white rounded-2xl font-black shadow-xl hover:bg-slate-900 transition-all uppercase tracking-widest text-xs">Sign In</button>
                    <div className="pt-6 border-t border-slate-100 mt-6 text-center">
                        <p className="text-slate-400 text-xs font-bold mb-4">No account yet?</p>
                        <button type="button" onClick={onBack} className="text-primary-600 font-black text-xs uppercase tracking-widest hover:underline">Join via Registration Wizard</button>
                    </div>
                 </form>
               )}

               {/* Demo Access */}
               <div className="mt-10 grid grid-cols-2 gap-2 opacity-40 hover:opacity-100 transition-opacity">
                  {[{l:'Owner',e:'owner@grilllabs.com'}, {l:'Staff',e:'cashier@grilllabs.com'}].map(d => (
                    <button key={d.l} onClick={() => {setEmail(d.e); setPassword('demo123');}} className="py-2 bg-slate-50 rounded-xl text-[9px] font-black uppercase text-slate-500 hover:bg-slate-100">Demo {d.l}</button>
                  ))}
                  {showDevMode && <button onClick={() => {setEmail('developer@grilllabs.com'); setPassword('demo123');}} className="col-span-2 py-2 bg-slate-900 text-primary-400 rounded-xl text-[9px] font-black uppercase animate-pop">Developer Mode Active</button>}
               </div>

               <div className="mt-8 text-center text-[10px] font-black text-slate-300 uppercase tracking-widest cursor-default select-none" onClick={handleVersionClick}>
                  v2.1 Beta • Egrogen Studios
               </div>
           </div>
        </div>
      </div>
    </div>
  );
};
