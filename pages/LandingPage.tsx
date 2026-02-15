import React, { useState, useEffect, useContext } from 'react';
import { Logo } from '../components/Logo';
import { AuthContext, AuthContextType } from '../services/AuthContext';
import { AppWalkthrough } from '../components/AppWalkthrough';

interface LandingPageProps {
  onNavigate: (page: 'landing' | 'login' | 'privacy' | 'terms' | 'support') => void;
}

const FAQItem: React.FC<{ question: string; answer: string }> = ({ question, answer }) => {
    const [isOpen, setIsOpen] = useState(false);
    return (
        <div className="border-b border-slate-800">
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className="w-full py-6 flex justify-between items-center text-left focus:outline-none group"
            >
                <span className={`text-lg font-bold transition-colors ${isOpen ? 'text-primary-500' : 'text-slate-300 group-hover:text-white'}`}>
                    {question}
                </span>
                <span className={`ml-6 flex-shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180 text-primary-500' : 'text-slate-500'}`}>
                    <i className="fas fa-chevron-down"></i>
                </span>
            </button>
            <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isOpen ? 'max-h-96 opacity-100 pb-6' : 'max-h-0 opacity-0'}`}>
                <p className="text-slate-400 leading-relaxed font-medium">
                    {answer}
                </p>
            </div>
        </div>
    );
};

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const { register } = useContext(AuthContext) as AuthContextType;
  const [isScrolled, setIsScrolled] = useState(false);
  const [showSignupModal, setShowSignupModal] = useState(false);
  
  // Wizard State
  const [step, setStep] = useState(1);
  const [isRegistering, setIsRegistering] = useState(false);
  const [formData, setFormData] = useState({
      firstName: '', lastName: '', email: '', password: '',
      businessName: '', businessAddress: '', primaryBranchName: ''
  });

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const updateField = (field: string, value: string) => {
      setFormData(prev => ({ ...prev, [field]: value }));
  };

  // CTO FIX: Prevent App Opening after Step 1 by validating each step and GATING the register call.
  const handleNextStep = (e: React.FormEvent) => {
      e.preventDefault();
      
      if (step === 1) {
          if (!formData.firstName || !formData.lastName || !formData.email || !formData.password) {
              alert("Please complete Identity Verification.");
              return;
          }
          if (formData.password.length < 6) {
              alert("Password must be at least 6 characters.");
              return;
          }
      }

      if (step === 2) {
          if (!formData.businessName || !formData.primaryBranchName) {
              alert("Business name and branch name are required for Infrastructure Config.");
              return;
          }
      }

      setStep(prev => prev + 1);
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsRegistering(true);
    try {
      // register function triggers AuthContext state change, which re-renders App.tsx
      const res = await register({
        ...formData,
        name: `${formData.firstName} ${formData.lastName}`,
        userPhone: '', 
        businessPostal: '',
        businessPhone: ''
      });

      if (res.success) {
        setShowSignupModal(false);
      } else {
        alert(res.error || "Registration failed. Email may be already registered.");
        setIsRegistering(false);
      }
    } catch (err) {
      alert("A system error occurred. Please try again.");
      setIsRegistering(false);
    }
  };

  const trustedButcheries = [
      "Simunye Meats", "Big Bend Butchery", "Manzini Meat Market", "Eswatini Fresh", 
      "The Royal Cut", "Mbabane Prime Cuts", "Valley Livestock"
  ];

  return (
    <div className="bg-[#0f172a] text-slate-300 selection:bg-primary-500 selection:text-white overflow-x-hidden">
      {/* Dynamic Nav */}
      <nav className={`fixed top-0 w-full z-50 transition-all duration-500 ${isScrolled ? 'bg-slate-950/90 backdrop-blur-xl border-b border-white/5 py-3 shadow-2xl' : 'bg-transparent py-6'}`}>
        <div className="container mx-auto px-6 max-w-7xl flex justify-between items-center">
          <div className="flex items-center gap-3 cursor-pointer group" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <div className="bg-white rounded-xl p-2 shadow-glow-orange group-hover:scale-110 transition-transform">
              <Logo className="w-8 h-8" showText={false} />
            </div>
            <span className="font-logo text-3xl text-white tracking-wide">
                <span className="text-primary-500">Grill</span>
                <span className="text-blue-400 ml-1">Labs</span>
            </span>
          </div>
          
          <div className="hidden lg:flex items-center space-x-10">
            {['features', 'costing', 'pricing', 'faq'].map((item) => (
                <button key={item} onClick={() => scrollToSection(item)} className="text-sm font-black hover:text-primary-400 transition-colors uppercase tracking-widest text-slate-400">
                  {item}
                </button>
            ))}
            <div className="h-6 w-px bg-slate-800"></div>
            <button onClick={() => onNavigate('login')} className="text-sm font-black text-white hover:text-primary-400 transition-colors uppercase tracking-widest">Log In</button>
            <button onClick={() => { setShowSignupModal(true); setStep(1); }} className="bg-primary-600 hover:bg-primary-500 text-white px-8 py-3 rounded-full text-sm font-black shadow-glow-orange btn-interactive">START FREE TRIAL</button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="mesh-bg relative min-h-screen flex items-center pt-20 overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-[0.03] pointer-events-none"></div>
        <div className="container mx-auto px-6 max-w-7xl relative z-10">
           <div className="flex flex-col lg:flex-row items-center gap-20">
              <div className="lg:w-1/2 text-center lg:text-left">
                  <div className="inline-flex items-center gap-2 bg-primary-500/10 border border-primary-500/20 rounded-full px-4 py-1.5 mb-8">
                    <span className="text-[10px] font-black text-primary-400 uppercase tracking-[0.2em]">v2.0 Enterprise Cloud</span>
                  </div>
                  <h1 className="text-6xl lg:text-8xl font-extrabold text-white leading-[1.05] mb-8 tracking-tighter">
                    Precision <br/>
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary-400 to-yellow-500">
                        Butchery Tech
                    </span>
                  </h1>
                  <p className="text-xl text-slate-400 mb-12 max-w-xl mx-auto lg:mx-0 leading-relaxed font-medium">
                    The enterprise operating system for modern meat businesses. Built for Eswatini, designed for global scale.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-5 justify-center lg:justify-start">
                    <button onClick={() => { setShowSignupModal(true); setStep(1); }} className="bg-white text-slate-950 font-black py-5 px-10 rounded-2xl text-lg hover:-translate-y-1 transition-all shadow-2xl flex items-center justify-center gap-3">
                        Launch My Butchery <i className="fas fa-rocket text-primary-600"></i>
                    </button>
                    <button onClick={() => onNavigate('login')} className="bg-slate-900 text-white border border-slate-800 font-black py-5 px-10 rounded-2xl text-lg hover:bg-slate-800 transition-all flex items-center justify-center gap-3">
                        Watch Demo <i className="fas fa-play text-xs text-primary-500"></i>
                    </button>
                  </div>
              </div>
              <div className="lg:w-1/2 w-full perspective-1000">
                  <div className="transform rotate-2 hover:rotate-0 transition-transform duration-1000">
                    <AppWalkthrough />
                  </div>
              </div>
           </div>
        </div>
      </section>

      {/* Impact Stats */}
      <section className="bg-slate-950 py-16 border-y border-white/5">
          <div className="container mx-auto px-6 max-w-7xl">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-12">
                  {[
                      { label: "Active Butcheries", val: "150+" },
                      { label: "Processed Monthly", val: "500k kg" },
                      { label: "Daily Transactions", val: "12,000+" },
                      { label: "System Uptime", val: "99.9%" }
                  ].map((s, i) => (
                      <div key={i} className="text-center group">
                          <p className="text-4xl font-black text-white mb-2 group-hover:text-primary-500 transition-colors">{s.val}</p>
                          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{s.label}</p>
                      </div>
                  ))}
              </div>
          </div>
      </section>

      {/* Trust Marquee */}
      <div className="border-b border-white/5 bg-slate-950/50 py-12 overflow-hidden relative">
          <div className="flex gap-16 animate-marquee whitespace-nowrap">
              {[...trustedButcheries, ...trustedButcheries].map((name, i) => (
                  <span key={i} className="text-2xl font-black text-slate-800 hover:text-primary-900 transition-colors uppercase tracking-[0.3em] cursor-default">{name}</span>
              ))}
          </div>
      </div>

      {/* Features Section */}
      <section id="features" className="py-32 bg-slate-900">
          <div className="container mx-auto px-6 max-w-7xl">
              <div className="text-center mb-24">
                  <h2 className="text-5xl font-black text-white mb-6 tracking-tight">Built for Perishables</h2>
                  <p className="text-slate-400 max-w-2xl mx-auto text-lg font-medium">Generic POS systems fail in the meat industry. Grill Labs was engineered for weight-based inventory and rapid stock movement.</p>
              </div>
              <div className="grid md:grid-cols-3 gap-8">
                  {[
                      { icon: 'fa-balance-scale', title: 'Weight-Based POS', desc: 'Process sales in grams or kilograms with precision. Stock levels update in real-time as the scale clears.' },
                      { icon: 'fa-layer-group', title: 'Batch Tracking', desc: 'Track every carcass from arrival to display. Know exactly which batches are nearing expiry.' },
                      { icon: 'fa-chart-line', title: 'Live Margin Audit', desc: 'Visualize your Gross Profit per cut. Automatically adjust prices when supplier costs shift.' }
                  ].map((f, i) => (
                      <div key={i} className="bg-slate-800/50 p-10 rounded-[2.5rem] border border-white/5 hover:border-primary-500/50 hover:bg-slate-800 transition-all group">
                          <div className="w-16 h-16 bg-slate-700 rounded-2xl flex items-center justify-center text-3xl text-primary-500 mb-8 group-hover:scale-110 transition-transform">
                              <i className={`fas ${f.icon}`}></i>
                          </div>
                          <h3 className="text-2xl font-black text-white mb-4 tracking-tight">{f.title}</h3>
                          <p className="text-slate-400 leading-relaxed font-medium">{f.desc}</p>
                      </div>
                  ))}
              </div>
          </div>
      </section>

      {/* Costing Logic Section */}
      <section id="costing" className="py-32 bg-slate-950 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/10 blur-[120px] rounded-full"></div>
          <div className="container mx-auto px-6 max-w-7xl relative z-10">
              <div className="flex flex-col lg:flex-row items-center gap-24">
                  <div className="lg:w-1/2">
                      <span className="text-primary-500 font-black tracking-widest uppercase text-xs mb-4 block">Financial Logic</span>
                      <h2 className="text-5xl font-black text-white mb-8 leading-tight tracking-tight">Master Your COGS with <br/>Enterprise Algorithms</h2>
                      <p className="text-lg text-slate-400 mb-10 leading-relaxed font-medium">
                          Meat prices fluctuate weekly. If your system doesn't account for new batch costs, your profit data is fake. Grill Labs handles the math.
                      </p>
                      
                      <div className="space-y-6">
                          <div className="flex gap-6 p-8 bg-slate-900/50 rounded-[2.5rem] border border-white/5 hover:border-blue-500/30 transition-all group">
                              <div className="w-14 h-14 rounded-2xl bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0 group-hover:bg-blue-500 group-hover:text-white transition-all text-2xl">
                                  <i className="fas fa-calculator"></i>
                              </div>
                              <div>
                                  <h4 className="text-white font-black text-xl mb-1">AVCO (Weighted Average)</h4>
                                  <p className="text-slate-400 text-sm font-medium">Perfect for minced meat and sausages. Blends old and new stock costs automatically.</p>
                              </div>
                          </div>
                          <div className="flex gap-6 p-8 bg-slate-900/50 rounded-[2.5rem] border border-white/5 hover:border-green-500/30 transition-all group">
                              <div className="w-14 h-14 rounded-2xl bg-green-500/10 text-green-400 flex items-center justify-center shrink-0 group-hover:bg-green-500 group-hover:text-white transition-all text-2xl">
                                  <i className="fas fa-boxes"></i>
                              </div>
                              <div>
                                  <h4 className="text-white font-black text-xl mb-1">FIFO (First-In First-Out)</h4>
                                  <p className="text-slate-400 text-sm font-medium">Standard for primal cuts. Sell the oldest carcasses first to maximize freshness and margin accuracy.</p>
                              </div>
                          </div>
                      </div>
                  </div>
                  <div className="lg:w-1/2 bg-slate-900 rounded-[3rem] p-12 border border-white/10 shadow-2xl relative">
                      <div className="font-mono text-sm space-y-6">
                          <div className="flex justify-between border-b border-white/5 pb-4 text-[10px] uppercase text-slate-500 font-black tracking-widest">
                              <span>System Event Log</span>
                              <span className="text-primary-500">Live Simulation</span>
                          </div>
                          <div className="flex justify-between items-center bg-slate-800/50 p-4 rounded-2xl">
                              <span className="text-green-400 font-bold">+ Receiving Stock</span>
                              <span className="text-white">100kg Beef @ R85.00</span>
                          </div>
                          <div className="flex justify-between items-center bg-slate-800/50 p-4 rounded-2xl">
                              <span className="text-green-400 font-bold">+ Receiving Stock</span>
                              <span className="text-white">50kg Beef @ R95.00</span>
                          </div>
                          <div className="p-8 bg-primary-600 rounded-[2rem] text-white shadow-xl shadow-primary-900/50 transform -rotate-1">
                              <div className="text-[10px] font-black uppercase tracking-widest mb-2 opacity-80">Computed Asset Value (AVCO)</div>
                              <div className="flex justify-between items-end">
                                  <span className="text-4xl font-black">R88.33</span>
                                  <span className="text-xs font-bold opacity-80">per kilogram</span>
                              </div>
                          </div>
                      </div>
                  </div>
              </div>
          </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-32 bg-slate-900">
          <div className="container mx-auto px-6 max-w-7xl">
              <div className="text-center mb-16">
                  <h2 className="text-5xl font-black text-white mb-6 tracking-tight">Flexible Scales</h2>
                  <p className="text-slate-400 max-w-2xl mx-auto text-lg font-medium">Start small or manage a national franchise. Select the plan that fits your butcheries.</p>
              </div>

              {/* Beta Awareness & Incentive Banner */}
              <div className="max-w-4xl mx-auto mb-16">
                  <div className="bg-gradient-to-r from-primary-600 to-orange-500 rounded-[2rem] p-8 md:p-10 text-center shadow-glow-orange relative overflow-hidden border border-white/20">
                       <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 blur-[50px] rounded-full -mr-16 -mt-16"></div>
                       <div className="relative z-10">
                           <h3 className="text-3xl font-black text-white uppercase tracking-tight mb-2">
                              <i className="fas fa-bolt text-yellow-300 mr-3 animate-pulse"></i>
                              Zero Cost During Beta
                           </h3>
                           <p className="text-white/90 font-medium text-lg max-w-2xl mx-auto leading-relaxed">
                              Grill Labs is currently running a <strong>Public Beta</strong>. You can use the full Enterprise suite for <strong>FREE</strong> right now.
                           </p>
                           <div className="mt-6 inline-block bg-black/20 backdrop-blur-md rounded-xl px-6 py-3 border border-white/10">
                              <p className="text-xs font-black text-yellow-300 uppercase tracking-widest mb-1">Early Bird Incentive</p>
                              <p className="text-white text-sm font-bold">The first 100 registered butcheries get <span className="underline decoration-yellow-400 decoration-2 underline-offset-2">Lifetime Discounts</span> when we launch.</p>
                           </div>
                       </div>
                  </div>
              </div>
              
              <div className="grid md:grid-cols-3 gap-6 max-w-7xl mx-auto">
                  {/* Standard Tier */}
                  <div className="bg-slate-800/30 p-10 rounded-[3rem] border border-white/5 relative group hover:border-slate-700 transition-all flex flex-col">
                      <h3 className="text-2xl font-black text-white mb-2">Standard</h3>
                      <p className="text-slate-500 text-xs mb-8 font-medium italic">For single-branch operators</p>
                      <div className="flex items-baseline gap-2 mb-10">
                          <span className="text-5xl font-black text-white">R185</span>
                          <span className="text-slate-500 font-bold">/month</span>
                      </div>
                      <ul className="space-y-4 mb-12 text-slate-300 font-medium text-sm flex-1">
                          <li><i className="fas fa-check text-primary-500 mr-3"></i> Single Branch Setup</li>
                          <li><i className="fas fa-check text-primary-500 mr-3"></i> Unlimited Transactions</li>
                          <li><i className="fas fa-check text-primary-500 mr-3"></i> 3 Staff Accounts</li>
                      </ul>
                      <button onClick={() => { setShowSignupModal(true); setStep(1); }} className="w-full py-5 bg-white text-slate-950 rounded-2xl font-black hover:bg-slate-200 transition-colors text-xs uppercase tracking-widest">START FOR FREE</button>
                  </div>

                  {/* Growth Tier (New Bridge) */}
                  <div className="bg-slate-800/80 p-10 rounded-[3rem] border border-blue-500/30 relative group shadow-2xl transform md:-translate-y-4 z-10 flex flex-col">
                      <div className="absolute top-0 inset-x-0 h-1.5 bg-blue-500"></div>
                      <div className="absolute top-6 right-6 bg-blue-500/20 text-blue-400 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest">Popular</div>
                      
                      <h3 className="text-2xl font-black text-white mb-2">Growth</h3>
                      <p className="text-blue-400 text-xs mb-8 font-medium italic">For expanding businesses</p>
                      <div className="flex items-baseline gap-2 mb-10">
                          <span className="text-5xl font-black text-white">R255</span>
                          <span className="text-slate-400 font-bold">/month</span>
                      </div>
                      <ul className="space-y-4 mb-12 text-white font-medium text-sm flex-1">
                          <li><i className="fas fa-check text-blue-500 mr-3"></i> <span className="font-bold text-blue-400">Up to 3 Branches</span></li>
                          <li><i className="fas fa-check text-blue-500 mr-3"></i> Advanced Reporting</li>
                          <li><i className="fas fa-check text-blue-500 mr-3"></i> 10 Staff Accounts</li>
                          <li><i className="fas fa-check text-blue-500 mr-3"></i> Priority Support</li>
                      </ul>
                      <button onClick={() => { setShowSignupModal(true); setStep(1); }} className="w-full py-5 bg-blue-600 text-white rounded-2xl font-black hover:bg-blue-500 transition-colors text-xs uppercase tracking-widest shadow-lg shadow-blue-900/50">UPGRADE TO GROWTH</button>
                  </div>
                  
                  {/* Enterprise Tier */}
                  <div className="bg-gradient-to-br from-primary-600 to-orange-700 p-10 rounded-[3rem] relative shadow-2xl transform hover:scale-[1.02] transition-transform flex flex-col">
                      <div className="absolute top-6 right-6 bg-white/20 px-3 py-1 rounded-full text-[9px] font-black text-white uppercase tracking-widest">Ultimate</div>
                      <h3 className="text-2xl font-black text-white mb-2">Enterprise</h3>
                      <p className="text-white/60 text-xs mb-8 font-medium italic">For meat empires & franchises</p>
                      <div className="flex items-baseline gap-2 mb-10">
                          <span className="text-5xl font-black text-white">R540</span>
                          <span className="text-white/60 font-bold">/month</span>
                      </div>
                      <ul className="space-y-4 mb-12 text-white font-medium text-sm flex-1">
                          <li><i className="fas fa-check text-white mr-3"></i> Unlimited Branches</li>
                          <li><i className="fas fa-check text-white mr-3"></i> Advanced AVCO/FIFO Engine</li>
                          <li><i className="fas fa-check text-white mr-3"></i> Unlimited Staff Accounts</li>
                          <li><i className="fas fa-check text-white mr-3"></i> API Access</li>
                      </ul>
                      <button onClick={() => { setShowSignupModal(true); setStep(1); }} className="w-full py-5 bg-slate-950 text-white rounded-2xl font-black hover:bg-black transition-colors shadow-xl text-xs uppercase tracking-widest">GO UNLIMITED</button>
                  </div>
              </div>
          </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-32 bg-slate-950">
          <div className="container mx-auto px-6 max-w-3xl">
              <div className="text-center mb-16">
                  <h2 className="text-4xl font-black text-white mb-4 tracking-tight">Intelligence Check</h2>
                  <p className="text-slate-400 font-medium">Common questions from our Butchery Partners.</p>
              </div>
              <div className="space-y-2">
                  {[
                      { q: "Is this built for Eswatini businesses?", a: "Yes. From currency settings to local tax compliance and the specific way our butcheries handle weight-based transactions, Grill Labs is purpose-built for our region." },
                      { q: "Do I need dedicated POS hardware?", a: "No. Grill Labs runs on any modern web browser. You can use a laptop, an iPad, or a dedicated POS terminal." },
                      { q: "What happens after the trial?", a: "Your data remains safe. You can choose to upgrade to one of our paid plans to keep using the POS system without interruption." }
                  ].map((faq, i) => (
                      <FAQItem key={i} question={faq.q} answer={faq.a} />
                  ))}
              </div>
          </div>
      </section>

      {/* Footer */}
      <footer className="bg-black py-20 border-t border-white/5">
          <div className="container mx-auto px-6 max-w-7xl">
              <div className="grid md:grid-cols-4 gap-12 mb-16">
                  <div>
                      <div className="flex items-center gap-3 mb-8">
                          <Logo className="w-8 h-8 bg-white p-1 rounded-lg" />
                          <span className="font-logo text-2xl text-white">Grill Labs</span>
                      </div>
                      <p className="text-slate-500 font-medium leading-relaxed">
                          Empowering Eswatini's meat industry with digital tools designed for explosive growth.
                      </p>
                  </div>
                  <div>
                      <h4 className="font-black text-white uppercase tracking-widest text-xs mb-8">Platform</h4>
                      <ul className="space-y-4 text-slate-500 font-bold text-sm">
                          <li><button onClick={() => scrollToSection('features')} className="hover:text-primary-500 transition-colors">FEATURES</button></li>
                          <li><button onClick={() => scrollToSection('costing')} className="hover:text-primary-500 transition-colors">COSTING LOGIC</button></li>
                          <li><button onClick={() => scrollToSection('pricing')} className="hover:text-primary-500 transition-colors">PRICING</button></li>
                      </ul>
                  </div>
                  <div>
                      <h4 className="font-black text-white uppercase tracking-widest text-xs mb-8">Legal</h4>
                      <ul className="space-y-4 text-slate-500 font-bold text-sm">
                          <li><button onClick={() => onNavigate('privacy')} className="hover:text-primary-500 transition-colors">PRIVACY POLICY</button></li>
                          <li><button onClick={() => onNavigate('terms')} className="hover:text-primary-500 transition-colors">TERMS OF SERVICE</button></li>
                          <li><button onClick={() => onNavigate('support')} className="hover:text-primary-500 transition-colors">CONTACT</button></li>
                      </ul>
                  </div>
                  <div>
                      <h4 className="font-black text-white uppercase tracking-widest text-xs mb-8">Social</h4>
                      <div className="flex gap-4">
                          <a href="#" className="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center text-slate-400 hover:bg-primary-600 hover:text-white transition-all"><i className="fab fa-facebook-f"></i></a>
                          <a href="#" className="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center text-slate-400 hover:bg-primary-600 hover:text-white transition-all"><i className="fab fa-instagram"></i></a>
                      </div>
                  </div>
              </div>
              <div className="border-t border-white/5 pt-12 text-center text-[10px] font-black text-slate-600 uppercase tracking-[0.2em]">
                  <p>&copy; {new Date().getFullYear()} EGROGEN STUDIOS. PROUDLY ESWATINI.</p>
              </div>
          </div>
      </footer>
      
      {/* FIXED 3-Step Wizard Modal */}
      {showSignupModal && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-2xl flex items-center justify-center z-[100] p-6 animate-[fadeIn_0.3s]">
          <div className="bg-white rounded-[3rem] max-w-4xl w-full shadow-2xl flex overflow-hidden max-h-[95vh] animate-pop">
            
            <div className="w-1/3 bg-slate-950 p-12 hidden md:flex flex-col justify-between">
                <div>
                    <Logo className="w-12 h-12 bg-white p-2 rounded-2xl mb-12" />
                    <div className="space-y-8 relative">
                        <div className="absolute left-[15px] top-4 bottom-4 w-0.5 bg-slate-800 -z-10"></div>
                        {[
                            { id: 1, label: 'OWNER INFO', icon: 'fa-user' },
                            { id: 2, label: 'INFRASTRUCTURE', icon: 'fa-store' },
                            { id: 3, label: 'FINAL LAUNCH', icon: 'fa-rocket' }
                        ].map((s) => (
                            <div key={s.id} className="flex items-center gap-4">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black transition-all duration-500 border-2 ${step >= s.id ? 'bg-primary-50 border-primary-500 text-primary-600' : 'border-slate-800 text-slate-600'}`}>
                                    {step > s.id ? <i className="fas fa-check"></i> : s.id}
                                </div>
                                <span className={`text-[10px] font-black tracking-widest transition-colors ${step === s.id ? 'text-white' : 'text-slate-700'}`}>{s.label}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="flex-1 p-12 md:p-20 overflow-y-auto bg-white text-slate-950">
                <div className="flex justify-between items-center mb-12">
                    <h2 className="text-3xl font-black tracking-tight">
                        {step === 1 && "Identity Verification"}
                        {step === 2 && "Infrastructure Config"}
                        {step === 3 && "Secure Launch"}
                    </h2>
                    <button onClick={() => setShowSignupModal(false)} className="text-slate-300 hover:text-slate-950 transition-colors">
                        <i className="fas fa-times text-2xl"></i>
                    </button>
                </div>

                {/* CTO FIX: Form onSubmit gates the entire process. Step transitions happen internally. */}
                <form onSubmit={step === 3 ? handleFinalSubmit : handleNextStep} className="space-y-6">
                    {step === 1 && (
                        <div className="space-y-6 animate-slide-up">
                            <div className="grid grid-cols-2 gap-4">
                                <input required placeholder="First Name" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" value={formData.firstName} onChange={e => updateField('firstName', e.target.value)} />
                                <input required placeholder="Last Name" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" value={formData.lastName} onChange={e => updateField('lastName', e.target.value)} />
                            </div>
                            <input required type="email" placeholder="Professional Email" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" value={formData.email} onChange={e => updateField('email', e.target.value)} />
                            <input required type="password" placeholder="Secure Password (Min 6 chars)" minLength={6} className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" value={formData.password} onChange={e => updateField('password', e.target.value)} />
                        </div>
                    )}

                    {step === 2 && (
                        <div className="space-y-6 animate-slide-up">
                            <div>
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2 ml-1">Business Identity</label>
                                <input required placeholder="Legal Business Name" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" value={formData.businessName} onChange={e => updateField('businessName', e.target.value)} />
                            </div>
                            <div className="bg-primary-50 p-6 rounded-[2rem] border border-primary-100">
                                <label className="text-[10px] font-black text-primary-600 uppercase tracking-widest block mb-3">Primary Account Branch</label>
                                <input required placeholder="e.g. Mbabane Main, Siteki Branch..." className="w-full bg-white border-2 border-primary-200 rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-900" value={formData.primaryBranchName} onChange={e => updateField('primaryBranchName', e.target.value)} />
                                <p className="text-[10px] text-primary-600/60 font-bold mt-3">This branch will be initialized immediately upon deployment.</p>
                            </div>
                            <input required placeholder="HQ/Branch Physical Address" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold" value={formData.businessAddress} onChange={e => updateField('businessAddress', e.target.value)} />
                        </div>
                    )}

                    {step === 3 && (
                        <div className="text-center animate-slide-up">
                            <div className="w-24 h-24 bg-green-50 text-green-600 rounded-full flex items-center justify-center text-4xl mx-auto mb-8 shadow-inner"><i className="fas fa-shield-alt"></i></div>
                            <h3 className="text-2xl font-black mb-4">Beta Program Eligible</h3>
                            <p className="text-slate-500 font-medium mb-10 leading-relaxed px-4">
                                You are about to deploy <span className="text-slate-950 font-black">{formData.businessName || 'your business'}</span> on the <span className="text-primary-600 font-black">Grill Labs Cloud</span>. 
                                <br/><br/>
                                14-day full trial active. No credit card required today.
                            </p>
                        </div>
                    )}

                    <div className="flex gap-4 pt-6">
                        {step > 1 && <button type="button" onClick={() => setStep(step - 1)} className="px-10 py-5 font-black text-slate-400 hover:text-slate-950 transition-colors uppercase text-xs">Back</button>}
                        <button 
                            type="submit" 
                            disabled={isRegistering} 
                            className="flex-1 bg-slate-950 text-white font-black py-5 rounded-[1.5rem] shadow-2xl hover:bg-slate-900 active:scale-95 disabled:opacity-50 transition-all uppercase tracking-widest text-xs"
                        >
                            {isRegistering ? <i className="fas fa-spinner fa-spin mr-2"></i> : ''}
                            {step === 3 ? 'DEPLOY MY BUTCHERY' : 'CONTINUE CONFIG'}
                        </button>
                    </div>
                </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};