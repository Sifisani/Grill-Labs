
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
    <div className="min-h-screen bg-gray-900 relative overflow-hidden flex items-center justify-center font-sans">
      <button onClick={onBack} className="absolute top-6 left-6 z-50 text-white/60 hover:text-white flex items-center gap-3 transition-colors group">
        <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-primary-600 transition-all duration-300">
          <i className="fas fa-arrow-left text-sm group-hover:-translate-x-1 transition-transform"></i>
        </div>
        <span className="text-sm font-bold tracking-wide uppercase">Back to Home</span>
      </button>

      <div className="container mx-auto px-4 relative z-10 flex flex-col lg:flex-row h-full items-center justify-center gap-12 lg:gap-20">
        
        {/* Left Side: Product Context & Demo Trigger */}
        <div className="hidden lg:flex w-full lg:w-1/2 flex-col items-start justify-center">
             <div className="mb-12">
                <h2 className="text-5xl font-extrabold text-white mb-6 tracking-tight">System Access</h2>
                <p className="text-gray-400 text-lg max-w-md mb-8 leading-relaxed">Enter your credentials to manage your butchery enterprise or explore our sandbox environment.</p>
                
                <div className="bg-gradient-to-br from-gray-800 to-gray-900 p-8 rounded-[2rem] border border-white/5 shadow-2xl w-full max-w-md group">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="w-12 h-12 bg-primary-600/20 text-primary-500 rounded-2xl flex items-center justify-center text-xl">
                            <i className="fas fa-flask"></i>
                        </div>
                        <div>
                            <h3 className="text-white font-bold">Reviewer Sandbox</h3>
                            <p className="text-gray-500 text-xs font-medium">Explore pre-loaded data & features</p>
                        </div>
                    </div>
                    <div className="space-y-3">
                        <button 
                            onClick={() => handleDemoAccess('owner')}
                            disabled={isSubmitting}
                            className="w-full py-4 bg-white text-gray-900 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-primary-50 transition-all flex items-center justify-center gap-3"
                        >
                            Explore as Owner <i className="fas fa-crown text-primary-600"></i>
                        </button>
                        <button 
                            onClick={() => handleDemoAccess('cashier')}
                            disabled={isSubmitting}
                            className="w-full py-4 bg-gray-800 text-white border border-white/5 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-gray-700 transition-all"
                        >
                            Try POS as Staff
                        </button>
                    </div>
                </div>
             </div>
             <AppWalkthrough />
        </div>

        {/* Right Side: Real Login Form */}
        <div className="w-full lg:w-1/3 flex justify-center lg:justify-end">
           <div className="w-full max-w-md bg-white p-10 rounded-[2.5rem] shadow-2xl relative">
               <div className="text-center mb-10">
                  <Logo className="w-16 h-16 mx-auto mb-4" showText={false} />
                  <h2 className="text-2xl font-black text-slate-900">{view === 'forgot' ? 'Reset Account' : 'Partner Login'}</h2>
                  <p className="text-slate-500 mt-2 text-sm">Enterprise Cloud v2.0</p>
               </div>

               {error && <div className="mb-6 bg-red-50 text-red-600 text-xs font-bold p-4 rounded-2xl border border-red-100 animate-pop">{error}</div>}
               {info && <div className="mb-6 bg-green-50 text-green-600 text-xs font-bold p-4 rounded-2xl border border-green-100 animate-pop">{info}</div>}

               {view === 'forgot' ? (
                 <form onSubmit={handleForgotSubmit} className="space-y-4">
                    <input type="email" required placeholder="Account Email" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" value={email} onChange={e => setEmail(e.target.value)} />
                    <button type="submit" disabled={isSubmitting} className="w-full py-5 bg-slate-950 text-white rounded-2xl font-black shadow-xl hover:bg-slate-900 transition-all uppercase tracking-widest text-xs">{isSubmitting ? 'Processing...' : 'Send Reset Link'}</button>
                    <button type="button" onClick={() => setView('login')} className="w-full text-center text-xs font-bold text-slate-400 hover:text-slate-950 py-2">Back to Login</button>
                 </form>
               ) : (
                 <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <input type="email" required placeholder="Email Address" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" value={email} onChange={e => setEmail(e.target.value)} />
                    <div className="relative">
                        <input type="password" required placeholder="Password" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" value={password} onChange={e => setPassword(e.target.value)} />
                        <button type="button" onClick={() => setView('forgot')} className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-primary-600 uppercase hover:underline">Forgot?</button>
                    </div>
                    <button type="submit" disabled={isSubmitting} className="w-full py-5 bg-slate-950 text-white rounded-2xl font-black shadow-xl hover:bg-slate-900 transition-all uppercase tracking-widest text-xs">
                        {isSubmitting ? <i className="fas fa-spinner fa-spin"></i> : 'AUTHENTICATE'}
                    </button>
                    <div className="pt-6 border-t border-slate-100 mt-6 text-center">
                        <p className="text-slate-400 text-xs font-bold mb-4">New Partner?</p>
                        <button type="button" onClick={onBack} className="text-primary-600 font-black text-xs uppercase tracking-widest hover:underline">Start Registration Wizard</button>
                    </div>
                 </form>
               )}

               {showDevMode && (
                 <div className="mt-8">
                    <button onClick={() => {setEmail('developer@grilllabs.com'); setPassword('demo123');}} className="w-full py-3 bg-slate-900 text-primary-400 rounded-xl text-[9px] font-black uppercase animate-pop">Enable Developer Bypass</button>
                 </div>
               )}

               <div className="mt-8 text-center text-[10px] font-black text-slate-300 uppercase tracking-widest cursor-default select-none" onClick={handleVersionClick}>
                  v2.1 Beta • Egrogen Studios
               </div>
           </div>
           
           {/* Mobile-only demo links */}
           <div className="lg:hidden fixed bottom-6 left-0 right-0 px-6">
                <button 
                    onClick={() => handleDemoAccess('owner')}
                    className="w-full py-3 bg-white/10 backdrop-blur-md text-white border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest"
                >
                    Quick Demo Access
                </button>
           </div>
        </div>
      </div>
    </div>
  );
};
