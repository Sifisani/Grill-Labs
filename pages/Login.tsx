
import React, { useState, useContext, useEffect, useRef } from 'react';
import { AuthContext } from '../services/AuthContext';
import { Logo } from '../components/Logo';
import { AppWalkthrough } from '../components/AppWalkthrough';

interface LoginProps {
  onBack: () => void;
}

export const Login: React.FC<LoginProps> = ({ onBack }) => {
  const { login, register } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('login');
  
  // Hidden Dev Mode State
  const [showDevMode, setShowDevMode] = useState(false);
  const clickCount = useRef(0);
  // Fix: Using any for the timer ref to avoid NodeJS namespace missing errors in standard browser React environments
  const resetTimer = useRef<any>(null);

  // Login State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // Signup State
  const [signupData, setSignupData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    businessName: ''
  });

  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleVersionClick = () => {
    clickCount.current += 1;
    
    // Clear existing timer
    if (resetTimer.current) clearTimeout(resetTimer.current);
    
    // Set timer to reset count after 2 seconds of inactivity
    resetTimer.current = setTimeout(() => {
      clickCount.current = 0;
    }, 2000);

    if (clickCount.current >= 3) {
      setShowDevMode(true);
      clickCount.current = 0;
      if (resetTimer.current) clearTimeout(resetTimer.current);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      const res = await login(email, password);
      if (!res.success) {
        setError(res.error || 'Login failed');
      }
    } catch (err) {
      setError('An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      const res = await register({
        ...signupData,
        name: `${signupData.firstName} ${signupData.lastName}`,
        userPhone: '', 
        businessAddress: '',
        businessPostal: '',
        businessPhone: ''
      });
      if (!res.success) {
        setError(res.error || 'Registration failed');
      }
    } catch (err) {
      setError('An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateSignupField = (field: string, value: string) => {
    setSignupData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="min-h-screen bg-gray-900 relative overflow-hidden flex items-center justify-center">
      
      {/* Back Button */}
      <button 
        onClick={onBack}
        className="absolute top-6 left-6 z-50 text-white/60 hover:text-white flex items-center gap-3 transition-colors group"
      >
        <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-primary-600 transition-all duration-300 backdrop-blur-sm border border-white/5">
          <i className="fas fa-arrow-left text-sm group-hover:-translate-x-1 transition-transform"></i>
        </div>
        <span className="text-sm font-bold tracking-wide">Back to Home</span>
      </button>

      {/* --- Global Background --- */}
      <div className="absolute inset-0 overflow-hidden">
         <div className="absolute inset-0 bg-gradient-to-br from-gray-800 via-gray-900 to-black z-0"></div>
         <div className="absolute -top-20 -left-20 w-96 h-96 bg-primary-600/20 rounded-full blur-[100px] animate-pulse"></div>
         <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-blue-600/10 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: '2s' }}></div>
         <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-[0.03]"></div>
      </div>

      <div className="container mx-auto px-4 relative z-10 flex flex-col lg:flex-row h-full items-center justify-between gap-12 lg:gap-0">
        
        {/* Left Side - Billboard */}
        <div className="hidden lg:flex w-full lg:w-2/3 flex-col items-center justify-center">
           <div className="relative w-full max-w-5xl text-center transform hover:scale-[1.005] transition-transform duration-700">
             <div className="mb-8">
               <h2 className="text-4xl xl:text-5xl font-extrabold text-white mb-4 tracking-tight drop-shadow-lg">
                 Manage Your Butchery <br/>
                 <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary-400 to-primary-600">Like A Pro</span>
               </h2>
               <p className="text-gray-400 text-lg max-w-xl mx-auto drop-shadow">
                 The all-in-one platform for inventory, sales, and analytics. Built for Eswatini businesses.
               </p>
             </div>
             
             <AppWalkthrough />
             
             <div className="mt-8 flex justify-center gap-2">
               {[0, 1, 2, 3].map(i => (
                 <div key={i} className="w-2 h-2 rounded-full bg-white/20"></div>
               ))}
             </div>
           </div>
        </div>

        {/* Right Side - Floating Card with Tabs */}
        <div className="w-full lg:w-1/3 flex justify-center lg:justify-end">
           <div className="w-full max-w-md bg-white/95 backdrop-blur-xl p-8 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-white/20 transform transition-all duration-500 hover:shadow-[0_25px_60px_rgba(234,88,12,0.15)]">
               
               <div className="text-center mb-6">
                  <Logo className="w-24 h-10 mx-auto mb-4" showText={false} />
                  <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
                    {activeTab === 'login' ? 'Welcome Back' : 'Join Grill Labs'}
                  </h2>
                  <p className="text-gray-500 mt-1 text-sm">
                    {activeTab === 'login' ? 'Sign in to your dashboard' : 'Start your 14-day free trial'}
                  </p>
               </div>

               {/* Tab Switcher */}
               <div className="flex p-1 bg-gray-100 rounded-2xl mb-6 relative z-10">
                  <button 
                    onClick={() => { setActiveTab('login'); setError(''); }}
                    className={`flex-1 py-2 text-sm font-bold rounded-xl transition-all duration-300 ${activeTab === 'login' ? 'bg-white text-primary-600 shadow-md scale-[1.02]' : 'text-gray-500 hover:text-gray-700'}`}
                  >
                    Login
                  </button>
                  <button 
                    onClick={() => { setActiveTab('signup'); setError(''); }}
                    className={`flex-1 py-2 text-sm font-bold rounded-xl transition-all duration-300 ${activeTab === 'signup' ? 'bg-white text-primary-600 shadow-md scale-[1.02]' : 'text-gray-500 hover:text-gray-700'}`}
                  >
                    Create Account
                  </button>
               </div>

               {error && (
                 <div className="mb-6 bg-red-50 text-red-600 text-sm p-4 rounded-xl flex items-center gap-2 animate-[shake_0.5s_ease-in-out] border border-red-100 shadow-sm">
                   <i className="fas fa-exclamation-circle"></i> {error}
                 </div>
               )}

               {activeTab === 'login' ? (
                 <form onSubmit={handleLoginSubmit} className="space-y-4 animate-[fadeIn_0.3s]">
                    <div className="group">
                       <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5 ml-1 block">Email Address</label>
                       <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 group-focus-within:text-primary-500">
                             <i className="fas fa-envelope text-xs"></i>
                          </div>
                          <input 
                            type="email" 
                            required 
                            className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all duration-300"
                            placeholder="you@example.com"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                          />
                       </div>
                    </div>
                    
                    <div className="group">
                       <div className="flex justify-between items-center mb-1.5 px-1">
                          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Password</label>
                          <a href="#" className="text-[10px] font-bold text-primary-600 hover:underline">Forgot?</a>
                       </div>
                       <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 group-focus-within:text-primary-500">
                             <i className="fas fa-lock text-xs"></i>
                          </div>
                          <input 
                            type="password" 
                            required 
                            className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all duration-300"
                            placeholder="••••••••"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                          />
                       </div>
                    </div>

                    <button 
                      type="submit" 
                      disabled={isSubmitting}
                      className="w-full flex justify-center py-4 px-4 border border-transparent rounded-xl shadow-lg shadow-primary-600/30 text-sm font-bold text-white bg-gradient-to-r from-primary-600 to-primary-500 hover:to-primary-600 hover:shadow-primary-600/50 transition-all duration-300 transform hover:-translate-y-0.5"
                    >
                      {isSubmitting ? 'Verifying...' : 'Sign In'}
                    </button>
                 </form>
               ) : (
                 <form onSubmit={handleSignupSubmit} className="space-y-3 animate-[fadeIn_0.3s]">
                    <div className="grid grid-cols-2 gap-3">
                       <div className="group">
                          <label className="text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1 block">First Name</label>
                          <input 
                            required 
                            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-primary-500 outline-none transition-all"
                            value={signupData.firstName}
                            onChange={e => updateSignupField('firstName', e.target.value)}
                          />
                       </div>
                       <div className="group">
                          <label className="text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1 block">Last Name</label>
                          <input 
                            required 
                            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-primary-500 outline-none transition-all"
                            value={signupData.lastName}
                            onChange={e => updateSignupField('lastName', e.target.value)}
                          />
                       </div>
                    </div>

                    <div className="group">
                       <label className="text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1 block">Business Name</label>
                       <input 
                         required 
                         className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-primary-500 outline-none transition-all"
                         placeholder="e.g. Mbabane Meats"
                         value={signupData.businessName}
                         onChange={e => updateSignupField('businessName', e.target.value)}
                       />
                    </div>

                    <div className="group">
                       <label className="text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1 block">Email Address</label>
                       <input 
                         type="email" 
                         required 
                         className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-primary-500 outline-none transition-all"
                         placeholder="you@email.com"
                         value={signupData.email}
                         onChange={e => updateSignupField('email', e.target.value)}
                       />
                    </div>

                    <div className="group">
                       <label className="text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1 block">Password</label>
                       <input 
                         type="password" 
                         required 
                         minLength={6}
                         className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-primary-500 outline-none transition-all"
                         placeholder="Min. 6 chars"
                         value={signupData.password}
                         onChange={e => setSignupData(prev => ({ ...prev, password: e.target.value }))}
                       />
                    </div>

                    <button 
                      type="submit" 
                      disabled={isSubmitting}
                      className="w-full flex justify-center py-4 px-4 border border-transparent rounded-xl shadow-lg shadow-primary-600/30 text-sm font-bold text-white bg-gradient-to-r from-primary-600 to-primary-500 hover:to-primary-600 transition-all duration-300 transform hover:-translate-y-0.5 mt-2"
                    >
                      {isSubmitting ? 'Registering...' : 'Create Account'}
                    </button>
                    <p className="text-[10px] text-gray-400 text-center px-4 mt-2">
                       By clicking create account, you agree to our Terms of Service and Privacy Policy.
                    </p>
                 </form>
               )}
               
               {/* Demo Shortcuts */}
               {activeTab === 'login' && (
                 <div className="mt-8 border-t border-gray-100 pt-6 animate-[fadeIn_0.5s]">
                    <p className="text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4">
                       Quick Demo Access
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: 'Owner', email: 'owner@grilllabs.com' },
                        { label: 'Manager', email: 'manager@grilllabs.com' },
                        { label: 'Staff', email: 'cashier@grilllabs.com' }
                      ].map(cred => (
                        <button 
                          key={cred.label}
                          type="button"
                          onClick={() => { setEmail(cred.email); setPassword('demo123'); }}
                          className="flex flex-col items-center justify-center p-2 rounded-lg bg-gray-50 hover:bg-white hover:shadow-md transition-all duration-300 border border-transparent hover:border-gray-200 group"
                        >
                           <span className="font-bold text-gray-700 text-[10px] group-hover:text-primary-600 transition-colors">{cred.label}</span>
                           <span className="text-[8px] text-gray-400 mt-0.5">Auto-fill</span>
                        </button>
                      ))}

                      {/* Hidden Dev Mode Button */}
                      {showDevMode && (
                        <button 
                          onClick={() => { setEmail('developer@grilllabs.com'); setPassword('demo123'); }}
                          className="flex flex-col items-center justify-center p-2 rounded-lg bg-gray-900 text-white hover:bg-black transition-all duration-300 border border-transparent animate-pop group col-span-3 mt-2"
                        >
                           <div className="flex items-center gap-2">
                              <i className="fas fa-code text-primary-400 text-xs"></i>
                              <span className="font-bold text-[10px]">Developer Access Activated</span>
                           </div>
                           <span className="text-[8px] text-gray-400">Click to login as dev</span>
                        </button>
                      )}
                    </div>
                 </div>
               )}

               <div className="mt-6 text-center border-t border-gray-100 pt-4 flex flex-col items-center gap-1 opacity-60">
                  <span 
                    onClick={handleVersionClick}
                    className="text-[10px] font-bold text-gray-400 uppercase tracking-wider cursor-default select-none hover:text-gray-500 transition-colors"
                  >
                    v2.1 Beta Release
                  </span>
                  <p className="text-[10px] text-gray-400">
                    &copy; {new Date().getFullYear()} EGROGEN STUDIOS
                  </p>
               </div>
           </div>
        </div>
      </div>
    </div>
  );
};
