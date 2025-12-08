
import React, { useState, useEffect, useContext } from 'react';
import { Logo } from '../components/Logo';
import { AuthContext } from '../services/AuthContext';
import { AppWalkthrough } from '../components/AppWalkthrough';

interface LandingPageProps {
  onNavigate: (page: 'landing' | 'login' | 'privacy' | 'terms' | 'support') => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const { register } = useContext(AuthContext);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [showSignupModal, setShowSignupModal] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);

  // Navigation & Scroll Effects
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
      setShowScrollTop(window.scrollY > 300);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSignup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsRegistering(true);
    const formData = new FormData(e.currentTarget);
    
    try {
      const res = await register({
        businessName: formData.get('businessName') as string,
        name: formData.get('name') as string,
        email: formData.get('email') as string,
        phone: formData.get('phone') as string,
        password: formData.get('password') as string
      });

      if (res.success) {
        setShowSignupModal(false);
      } else {
        alert(res.error || "Registration failed");
      }
    } catch (err) {
      console.error(err);
      alert("An error occurred during registration");
    } finally {
      setIsRegistering(false);
    }
  };

  // Mock Data for Marquee
  const trustedButcheries = [
      "Simunye Meats", "Big Bend Butchery", "Manzini Meat Market", "Eswatini Fresh", 
      "The Royal Cut", "Hlatikulu Processors", "Mbabane Prime Cuts", "Valley Livestock",
      "Lobamba Meat Co.", "Piggs Peak Pork", "Siteki Smokehouse"
  ];

  return (
    <div className="font-sans text-gray-300 bg-gray-900 selection:bg-primary-500 selection:text-white">
      {/* Sticky Navigation */}
      <nav className={`fixed top-0 w-full z-40 transition-all duration-300 ${isScrolled ? 'bg-gray-900/90 backdrop-blur-lg shadow-lg border-b border-gray-800 py-3' : 'bg-transparent py-5'}`}>
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3 cursor-pointer group" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              {/* White background specifically for logo legibility on dark theme */}
              <div className="bg-white rounded-lg p-1.5 shadow-lg shadow-primary-600/20 group-hover:scale-105 transition-transform duration-300">
                <Logo className="w-8 h-8" showText={false} />
              </div>
              <span className="font-logo text-2xl text-white tracking-wide">
                  <span className="text-primary-500">Grill</span>
                  <span className="text-blue-400 ml-1">Labs</span>
              </span>
            </div>
            
            <div className="hidden md:flex items-center space-x-8">
              {['features', 'costing-logic', 'pricing'].map((item) => (
                <button 
                  key={item}
                  onClick={() => scrollToSection(item)}
                  className="text-sm font-medium hover:text-primary-500 transition-colors capitalize text-gray-400 hover:scale-105 transform"
                >
                  {item.replace(/-/g, ' ')}
                </button>
              ))}
              <button 
                onClick={() => onNavigate('login')} 
                className="text-sm font-bold text-white hover:text-primary-400 transition-colors px-4 py-2"
              >
                Log In
              </button>
              <button 
                onClick={() => setShowSignupModal(true)}
                className="bg-gradient-to-r from-primary-600 to-primary-500 text-white px-6 py-2.5 rounded-full text-sm font-bold hover:shadow-lg hover:shadow-primary-600/30 transition-all hover:-translate-y-0.5"
              >
                Get Started Free
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section (Reimagined) */}
      <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden">
        {/* Ambient Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[600px] bg-primary-900/20 blur-[120px] rounded-full -z-10"></div>
        <div className="absolute bottom-0 right-0 w-[800px] h-[800px] bg-blue-900/10 blur-[100px] rounded-full -z-10"></div>

        <div className="container mx-auto px-4">
          <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-20">
            
            {/* Left: Text Content */}
            <div className="lg:w-1/2 text-center lg:text-left z-10">
               <div className="inline-flex items-center gap-2 bg-gray-800/50 backdrop-blur border border-gray-700 rounded-full px-4 py-1.5 mb-8 animate-[fadeIn_0.5s]">
                 <span className="flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary-500"></span>
                 </span>
                 <span className="text-xs font-bold text-gray-300 uppercase tracking-wide">Version 2.0 Beta Live</span>
               </div>
               
               <h1 className="text-5xl lg:text-7xl font-extrabold text-white leading-[1.1] mb-6 tracking-tight">
                 Manage Your <br/>
                 <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary-400 via-primary-500 to-yellow-500">
                    Butchery Empire
                 </span>
               </h1>
               
               <p className="text-lg text-gray-400 mb-10 leading-relaxed max-w-xl mx-auto lg:mx-0">
                 The all-in-one platform built for Eswatini businesses. Track stock by weight, manage cashiers, and visualize profits in real-time.
               </p>
               
               <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
                 <button 
                   onClick={() => setShowSignupModal(true)}
                   className="bg-white text-gray-900 hover:bg-gray-100 font-bold py-4 px-8 rounded-xl text-lg transition-all shadow-xl hover:shadow-white/20 hover:-translate-y-1 flex items-center justify-center gap-2"
                 >
                   <span>Start Free Trial</span>
                   <i className="fas fa-arrow-right"></i>
                 </button>
                 <button 
                   onClick={() => onNavigate('login')}
                   className="bg-gray-800/80 hover:bg-gray-800 text-white border border-gray-700 font-bold py-4 px-8 rounded-xl text-lg transition-all flex items-center justify-center gap-2"
                 >
                   <i className="fas fa-play text-primary-500 text-xs"></i>
                   <span>Demo Login</span>
                 </button>
               </div>

               <div className="mt-10 flex items-center justify-center lg:justify-start gap-4 text-sm text-gray-500 font-medium">
                  <div className="flex -space-x-2">
                     {[1,2,3,4].map(i => (
                        <div key={i} className="w-8 h-8 rounded-full border-2 border-gray-900 bg-gray-700 flex items-center justify-center text-xs text-white">
                           <i className="fas fa-user"></i>
                        </div>
                     ))}
                  </div>
                  <p>Join 25+ local businesses</p>
               </div>
            </div>

            {/* Right: App Walkthrough (The Hero Visual) */}
            <div className="lg:w-1/2 w-full relative perspective-1000">
               {/* Decorative Glow behind laptop */}
               <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-gradient-to-tr from-primary-600/20 to-blue-600/20 blur-[80px] rounded-full"></div>
               
               <div className="transform transition-transform duration-700 hover:scale-[1.02] hover:rotate-1">
                  <AppWalkthrough />
               </div>
            </div>
          </div>
        </div>
      </section>

      {/* Scrolling Marquee (Social Proof) */}
      <div className="bg-gray-800/50 border-y border-gray-800 py-6 overflow-hidden relative">
         <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-gray-900 to-transparent z-10"></div>
         <div className="absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-gray-900 to-transparent z-10"></div>
         
         <div className="flex w-[200%] animate-marquee">
            {[...trustedButcheries, ...trustedButcheries].map((name, i) => (
               <div key={i} className="flex-shrink-0 mx-8 flex items-center gap-2 opacity-50 hover:opacity-100 transition-opacity cursor-default">
                  <div className="w-2 h-2 rounded-full bg-primary-500"></div>
                  <span className="text-lg font-bold text-gray-300 uppercase tracking-widest">{name}</span>
               </div>
            ))}
         </div>
      </div>

      {/* Features Section */}
      <section id="features" className="py-24 bg-gray-900 relative">
        <div className="container mx-auto px-4">
          <div className="text-center mb-20">
            <h2 className="text-3xl md:text-5xl font-extrabold mb-6 text-white">Everything You Need.<br/>Nothing You Don't.</h2>
            <p className="text-xl text-gray-400 max-w-2xl mx-auto">
              We stripped away the complexity of enterprise software and built tools specifically for the African meat industry.
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
             {/* Feature 1 */}
             <div className="bg-gray-800/50 rounded-3xl p-8 border border-gray-700 hover:border-primary-500/50 transition-colors group">
                <div className="w-14 h-14 bg-gray-900 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-lg shadow-black/20">
                   <i className="fas fa-scale-balanced text-2xl text-primary-500"></i>
                </div>
                <h3 className="text-2xl font-bold text-white mb-3">Weight-Based Stock</h3>
                <p className="text-gray-400 leading-relaxed">
                   Stop guessing. Track carcasses and cuts by the kilogram. Stock levels auto-adjust with every gram sold at the POS.
                </p>
             </div>

             {/* Feature 2 */}
             <div className="bg-gray-800/50 rounded-3xl p-8 border border-gray-700 hover:border-blue-500/50 transition-colors group">
                <div className="w-14 h-14 bg-gray-900 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-lg shadow-black/20">
                   <i className="fas fa-bolt text-2xl text-blue-500"></i>
                </div>
                <h3 className="text-2xl font-bold text-white mb-3">Lightning Fast POS</h3>
                <p className="text-gray-400 leading-relaxed">
                   Designed for speed. Cashiers can process sales in seconds with Quick Cash buttons and intuitive touch interface.
                </p>
             </div>

             {/* Feature 3 */}
             <div className="bg-gray-800/50 rounded-3xl p-8 border border-gray-700 hover:border-green-500/50 transition-colors group">
                <div className="w-14 h-14 bg-gray-900 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-lg shadow-black/20">
                   <i className="fas fa-chart-pie text-2xl text-green-500"></i>
                </div>
                <h3 className="text-2xl font-bold text-white mb-3">Profit Analytics</h3>
                <p className="text-gray-400 leading-relaxed">
                   Know your margins. See exactly which cuts are making money and which ones are costing you.
                </p>
             </div>
          </div>
        </div>
      </section>

      {/* COSTING LOGIC SECTION */}
      <section id="costing-logic" className="py-24 bg-gray-800 relative border-t border-gray-700/50">
         <div className="container mx-auto px-4">
            <div className="text-center mb-12">
               <span className="text-primary-500 font-bold tracking-widest uppercase text-xs mb-2 block">Financial Precision</span>
               <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-6">Smart Valuation Strategies</h2>
               <p className="text-gray-400 max-w-3xl mx-auto text-lg leading-relaxed">
                  Accurate profit tracking starts with how you value your stock. Grill Labs is the only platform that lets you choose the method that fits your operational reality.
               </p>
            </div>

            <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
               
               {/* AVCO Card */}
               <div className="bg-gradient-to-b from-gray-700 to-gray-800 rounded-3xl p-8 border border-gray-600 relative overflow-hidden group hover:border-primary-500 transition-all hover:shadow-2xl hover:shadow-primary-500/10">
                  <div className="absolute top-0 right-0 bg-primary-600 text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl shadow-lg">RECOMMENDED</div>
                  <div className="flex items-start gap-4 mb-6">
                      <div className="w-16 h-16 bg-gray-900 rounded-2xl flex items-center justify-center shadow-xl shrink-0">
                        <i className="fas fa-balance-scale text-3xl text-primary-400"></i>
                      </div>
                      <div>
                          <h3 className="text-2xl font-bold text-white mb-1">Weighted Average (AVCO)</h3>
                          <p className="text-primary-400 font-medium text-sm">"The Stabilizer"</p>
                      </div>
                  </div>
                  
                  <p className="text-gray-300 text-sm mb-6 leading-relaxed">
                     <strong className="text-white">How it works:</strong> Every time you buy new stock at a different price, we mathematically blend it with your old stock to create a new average cost per kg.
                  </p>
                  
                  <div className="bg-gray-900/50 rounded-xl p-5 border border-gray-700/50 mb-6">
                     <p className="text-xs font-bold text-gray-500 uppercase mb-3 tracking-wider">Example Calculation</p>
                     <div className="flex justify-between items-center text-sm text-gray-300 mb-2">
                        <span>Current Stock:</span> <span className="font-mono">10kg @ R100</span>
                     </div>
                     <div className="flex justify-between items-center text-sm text-gray-300 mb-2 border-b border-gray-700 pb-2">
                        <span>New Purchase:</span> <span className="font-mono">10kg @ R120</span>
                     </div>
                     <div className="flex justify-between items-center text-primary-400 font-bold text-base mt-2">
                        <span>New Cost Price:</span> <span className="font-mono">R110.00 / kg</span>
                     </div>
                  </div>

                  <ul className="text-sm text-gray-400 space-y-2">
                     <li className="flex items-start gap-2">
                        <i className="fas fa-check-circle text-green-500 mt-1"></i>
                        <span>Best for meat cuts that are physically mixed together.</span>
                     </li>
                     <li className="flex items-start gap-2">
                        <i className="fas fa-check-circle text-green-500 mt-1"></i>
                        <span>Stabilizes profit margins against market price spikes.</span>
                     </li>
                  </ul>
               </div>

               {/* FIFO Card */}
               <div className="bg-gradient-to-b from-gray-700 to-gray-800 rounded-3xl p-8 border border-gray-600 relative overflow-hidden group hover:border-blue-500 transition-all hover:shadow-2xl hover:shadow-blue-500/10">
                  <div className="flex items-start gap-4 mb-6">
                      <div className="w-16 h-16 bg-gray-900 rounded-2xl flex items-center justify-center shadow-xl shrink-0">
                        <i className="fas fa-history text-3xl text-blue-400"></i>
                      </div>
                      <div>
                          <h3 className="text-2xl font-bold text-white mb-1">First-In, First-Out (FIFO)</h3>
                          <p className="text-blue-400 font-medium text-sm">"The Chronologist"</p>
                      </div>
                  </div>

                  <p className="text-gray-300 text-sm mb-6 leading-relaxed">
                     <strong className="text-white">How it works:</strong> We track every batch separately. The system assumes you sell your oldest stock first, preserving the exact cost price of each batch.
                  </p>
                  
                  <div className="bg-gray-900/50 rounded-xl p-5 border border-gray-700/50 mb-6">
                     <p className="text-xs font-bold text-gray-500 uppercase mb-3 tracking-wider">Example Calculation</p>
                     <div className="flex justify-between items-center text-sm text-gray-300 mb-2">
                        <span>Batch A (Old):</span> <span className="font-mono">10kg @ R100</span>
                     </div>
                     <div className="flex justify-between items-center text-sm text-gray-300 mb-2 border-b border-gray-700 pb-2">
                        <span>Batch B (New):</span> <span className="font-mono">10kg @ R120</span>
                     </div>
                     <div className="flex justify-between items-center text-blue-400 font-bold text-base mt-2">
                        <span>Next Sale Cost:</span> <span className="font-mono">R100.00 / kg</span>
                     </div>
                  </div>

                  <ul className="text-sm text-gray-400 space-y-2">
                     <li className="flex items-start gap-2">
                        <i className="fas fa-check-circle text-green-500 mt-1"></i>
                        <span>Best for packaged goods with expiry dates.</span>
                     </li>
                     <li className="flex items-start gap-2">
                        <i className="fas fa-check-circle text-green-500 mt-1"></i>
                        <span>Reflects the actual cash flow of rotating stock.</span>
                     </li>
                  </ul>
               </div>

            </div>
         </div>
      </section>

      {/* Testimonials */}
      <section className="py-24 bg-gray-900 relative overflow-hidden border-t border-gray-800">
         <div className="absolute top-0 right-0 w-96 h-96 bg-primary-900/10 rounded-full blur-3xl"></div>
         <div className="container mx-auto px-4 relative z-10">
            <div className="flex flex-col md:flex-row items-center justify-between gap-12">
               <div className="md:w-1/3">
                  <h2 className="text-3xl font-bold text-white mb-6">Built for Locals, <br/>By Locals.</h2>
                  <p className="text-gray-400 mb-8">
                     "We understand the unique challenges of running a business in Eswatini because we live here too."
                  </p>
                  <div className="flex items-center gap-4">
                     <div className="h-px bg-gray-600 w-12"></div>
                     <span className="text-sm font-bold text-primary-500 uppercase tracking-widest">Egrogen Studios</span>
                  </div>
               </div>
               
               <div className="md:w-2/3 grid gap-6">
                  <div className="bg-gray-800 p-6 rounded-2xl border border-gray-700 relative hover:border-primary-500/30 transition-colors">
                     <i className="fas fa-quote-right absolute top-6 right-6 text-gray-700 text-4xl"></i>
                     <p className="text-lg text-gray-300 italic mb-4 relative z-10">"Finally, a system that handles meat weight correctly. I used to lose money on every carcass breakdown. Grill Labs fixed that in week one."</p>
                     <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-700 rounded-full flex items-center justify-center font-bold text-white">M</div>
                        <div>
                           <div className="font-bold text-white">Musa Dlamini</div>
                           <div className="text-xs text-gray-500">Owner, Simunye Meats</div>
                        </div>
                     </div>
                  </div>
                  <div className="bg-gray-800 p-6 rounded-2xl border border-gray-700 relative ml-0 md:ml-8 hover:border-primary-500/30 transition-colors">
                     <i className="fas fa-quote-right absolute top-6 right-6 text-gray-700 text-4xl"></i>
                     <p className="text-lg text-gray-300 italic mb-4 relative z-10">"The POS is so simple my new cashiers learned it in 5 minutes. No more calculation errors."</p>
                     <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-700 rounded-full flex items-center justify-center font-bold text-white">S</div>
                        <div>
                           <div className="font-bold text-white">Sarah Khoza</div>
                           <div className="text-xs text-gray-500">Manager, Valley Livestock</div>
                        </div>
                     </div>
                  </div>
               </div>
            </div>
         </div>
      </section>

      {/* CTA / Pricing */}
      <section id="pricing" className="py-24 relative overflow-hidden">
         <div className="absolute inset-0 bg-primary-600"></div>
         <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
         
         <div className="container mx-auto px-4 relative z-10 text-center">
            <h2 className="text-4xl md:text-5xl font-extrabold text-white mb-6">Ready to Modernize?</h2>
            <p className="text-xl text-primary-100 mb-10 max-w-2xl mx-auto">
               Join the Grill Labs Beta program today. It is completely free for early adopters.
            </p>
            <button 
               onClick={() => setShowSignupModal(true)}
               className="bg-white text-primary-600 font-bold py-4 px-12 rounded-full text-lg shadow-2xl hover:shadow-black/20 hover:scale-105 transition-all"
            >
               Create Free Account
            </button>
            <p className="mt-6 text-sm text-primary-200 font-medium">No credit card required • Cancel anytime</p>
         </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-950 text-gray-500 py-16 border-t border-gray-900">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="bg-gray-800 p-2 rounded-xl">
                 <Logo className="w-6 h-6" showText={false} />
              </div>
              <div>
                 <span className="font-logo text-xl text-white tracking-wide block">
                    <span className="text-primary-500">Grill</span>
                    <span className="text-blue-400 ml-1">Labs</span>
                 </span>
                 <span className="text-xs">by Egrogen Studios</span>
              </div>
            </div>
            
            <div className="flex gap-8 text-sm font-medium">
               <a 
                 href="#" 
                 onClick={(e) => { e.preventDefault(); onNavigate('privacy'); }}
                 className="hover:text-white transition-colors"
               >
                 Privacy Policy
               </a>
               <a 
                 href="#" 
                 onClick={(e) => { e.preventDefault(); onNavigate('terms'); }}
                 className="hover:text-white transition-colors"
               >
                 Terms of Service
               </a>
               <a 
                 href="#" 
                 onClick={(e) => { e.preventDefault(); onNavigate('support'); }}
                 className="hover:text-white transition-colors"
               >
                 Support
               </a>
            </div>

            <div className="text-right text-xs">
              <p>&copy; {new Date().getFullYear()} EGROGEN (PTY) LTD.</p>
              <p className="mt-1">Big Bend, Eswatini</p>
            </div>
          </div>
        </div>
      </footer>

      {/* Scroll Top */}
      <button 
        onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}
        className={`fixed bottom-6 right-6 bg-primary-600 text-white p-4 rounded-full shadow-xl hover:bg-primary-700 transition-all z-50 ${showScrollTop ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10 pointer-events-none'}`}
      >
        <i className="fas fa-arrow-up"></i>
      </button>

      {/* Signup Modal */}
      {showSignupModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-gray-900 rounded-2xl p-8 max-w-md w-full shadow-2xl transform transition-all border border-gray-800">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-2xl font-bold text-white">Join the Beta</h3>
              <button onClick={() => setShowSignupModal(false)} className="text-gray-400 hover:text-white">
                <i className="fas fa-times text-xl"></i>
              </button>
            </div>
            
            <form onSubmit={handleSignup} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Business Name</label>
                <input name="businessName" required type="text" className="w-full px-4 py-2 bg-gray-800 border border-gray-700 text-white rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Your Name</label>
                <input name="name" required type="text" className="w-full px-4 py-2 bg-gray-800 border border-gray-700 text-white rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Email Address</label>
                <input name="email" required type="email" className="w-full px-4 py-2 bg-gray-800 border border-gray-700 text-white rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Phone Number</label>
                <input name="phone" required type="tel" className="w-full px-4 py-2 bg-gray-800 border border-gray-700 text-white rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Password</label>
                <input name="password" required type="password" minLength={6} className="w-full px-4 py-2 bg-gray-800 border border-gray-700 text-white rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none" />
              </div>
              
              <button 
                type="submit" 
                disabled={isRegistering}
                className="w-full bg-primary-600 text-white font-bold py-3 rounded-lg hover:bg-primary-700 transition-all mt-2 shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isRegistering ? 'Creating Account...' : 'Get Started Free'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
