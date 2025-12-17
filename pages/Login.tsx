
import React, { useState, useContext, useEffect } from 'react';
import { AuthContext } from '../services/AuthContext';
import { Logo } from '../components/Logo';
import { AppWalkthrough } from '../components/AppWalkthrough';

interface LoginProps {
  onBack: () => void;
}

export const Login: React.FC<LoginProps> = ({ onBack }) => {
  const { login } = useContext(AuthContext);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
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

      {/* --- Unified Global Background --- */}
      <div className="absolute inset-0 overflow-hidden">
         <div className="absolute inset-0 bg-gradient-to-br from-gray-800 via-gray-900 to-black z-0"></div>
         <div className="absolute -top-20 -left-20 w-96 h-96 bg-primary-600/20 rounded-full blur-[100px] animate-pulse"></div>
         <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-blue-600/10 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: '2s' }}></div>
         <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-[0.03]"></div>
      </div>

      <div className="container mx-auto px-4 relative z-10 flex flex-col lg:flex-row h-full items-center justify-between gap-12 lg:gap-0">
        
        {/* Left Side - Billboard (Widened for bigger impact) */}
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

        {/* Right Side - Floating Login Card (Narrowed slightly) */}
        <div className="w-full lg:w-1/3 flex justify-center lg:justify-end">
           <div className="w-full max-w-md bg-white/90 backdrop-blur-xl p-8 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-white/20 transform transition-all duration-500 hover:shadow-[0_25px_60px_rgba(234,88,12,0.15)] hover:-translate-y-1">
               <div className="text-center mb-8 group">
                  <div className="inline-flex items-center justify-center mb-4 transform transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">
                     <Logo className="w-48 h-20" showText={true} />
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Welcome Back</h2>
                  <p className="text-gray-500 mt-2 text-sm">Please sign in to access your dashboard</p>
               </div>

               <form onSubmit={handleSubmit} className="space-y-5">
                  {error && (
                    <div className="bg-red-50 text-red-600 text-sm p-4 rounded-xl flex items-center gap-2 animate-[shake_0.5s_ease-in-out] border border-red-100 shadow-sm">
                      <i className="fas fa-exclamation-circle"></i> {error}
                    </div>
                  )}
                  
                  <div className="group">
                     <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5 block group-hover:text-primary-600 transition-colors">Email Address</label>
                     <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400 group-focus-within:text-primary-500 transition-colors">
                           <i className="fas fa-envelope"></i>
                        </div>
                        <input 
                          type="email" 
                          required 
                          className="w-full pl-10 pr-4 py-3.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all duration-300 transform focus:scale-[1.02] focus:shadow-lg"
                          placeholder="you@example.com"
                          value={email}
                          onChange={e => setEmail(e.target.value)}
                        />
                     </div>
                  </div>
                  
                  <div className="group">
                     <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5 block group-hover:text-primary-600 transition-colors">Password</label>
                     <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400 group-focus-within:text-primary-500 transition-colors">
                           <i className="fas fa-lock"></i>
                        </div>
                        <input 
                          type="password" 
                          required 
                          className="w-full pl-10 pr-4 py-3.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all duration-300 transform focus:scale-[1.02] focus:shadow-lg"
                          placeholder="••••••••"
                          value={password}
                          onChange={e => setPassword(e.target.value)}
                        />
                     </div>
                  </div>

                  <div className="flex items-center justify-between text-sm pt-2">
                     <label className="flex items-center text-gray-500 cursor-pointer group">
                        <input type="checkbox" className="w-4 h-4 rounded text-primary-600 border-gray-300 focus:ring-primary-500 mr-2 transition-transform group-hover:scale-110" />
                        <span className="group-hover:text-gray-700 transition-colors">Remember me</span>
                     </label>
                     <a href="#" className="font-semibold text-primary-600 hover:text-primary-700 hover:underline">Forgot password?</a>
                  </div>

                  <button 
                    type="submit" 
                    disabled={isSubmitting}
                    className="w-full flex justify-center py-4 px-4 border border-transparent rounded-xl shadow-lg shadow-primary-600/30 text-sm font-bold text-white bg-gradient-to-r from-primary-600 to-primary-500 hover:to-primary-600 hover:shadow-primary-600/50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all duration-300 transform hover:-translate-y-0.5 active:scale-[0.98]"
                  >
                    {isSubmitting ? (
                       <span className="flex items-center gap-2">
                         <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                         Signing in...
                       </span>
                    ) : 'Sign In Dashboard'}
                  </button>
               </form>
               
               <div className="mt-8 border-t border-gray-100 pt-6">
                  <p className="text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4">
                     Fast Login (Demo)
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { label: 'Owner', email: 'owner@grilllabs.com' },
                      { label: 'Manager', email: 'manager@grilllabs.com' },
                      { label: 'Cashier', email: 'cashier@grilllabs.com' },
                      { label: 'Dev', email: 'developer@grilllabs.com', icon: 'fa-code' }
                    ].map(cred => (
                      <button 
                        key={cred.label}
                        onClick={() => { setEmail(cred.email); setPassword('demo123'); }}
                        className="flex flex-col items-center justify-center p-2 rounded-lg bg-gray-50 hover:bg-white hover:shadow-md transition-all duration-300 border border-transparent hover:border-gray-200 transform hover:-translate-y-1 group"
                      >
                         {cred.icon ? <i className={`fas ${cred.icon} text-gray-400 group-hover:text-primary-600 mb-1`}></i> : <span className="font-bold text-gray-700 text-xs group-hover:text-primary-600 transition-colors">{cred.label}</span>}
                         <span className="text-[9px] text-gray-400 mt-0.5">Login</span>
                      </button>
                    ))}
                  </div>
               </div>

               <div className="mt-6 text-center border-t border-gray-100 pt-4 flex flex-col items-center gap-1">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    v2.1 Beta Release
                  </span>
                  <p className="text-xs text-gray-300">
                    &copy; {new Date().getFullYear()} EGROGEN STUDIOS
                  </p>
               </div>
           </div>
        </div>
      </div>
    </div>
  );
};
