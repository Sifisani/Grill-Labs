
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
        <div className="glass-card mb-4 rounded-2xl overflow-hidden transition-all duration-300 hover:bg-white/5">
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className="w-full px-8 py-6 flex justify-between items-center text-left focus:outline-none group"
            >
                <span className={`text-lg font-semibold transition-colors ${isOpen ? 'text-primary-400' : 'text-slate-200 group-hover:text-white'}`}>
                    {question}
                </span>
                <span className={`ml-6 flex-shrink-0 w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center transition-all duration-300 ${isOpen ? 'rotate-180 bg-primary-50 text-white' : 'text-slate-400 group-hover:bg-slate-700'}`}>
                    <i className="fas fa-chevron-down text-xs"></i>
                </span>
            </button>
            <div className={`overflow-hidden transition-all duration-500 ease-in-out ${isOpen ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'}`}>
                <div className="px-8 pb-8 pt-2">
                    <p className="text-slate-400 leading-relaxed border-t border-white/5 pt-4">
                        {answer}
                    </p>
                </div>
            </div>
        </div>
    );
};

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const { register } = useContext(AuthContext) as AuthContextType;
  const [isScrolled, setIsScrolled] = useState(false);
  const [showSignupModal, setShowSignupModal] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [isRegistering, setIsRegistering] = useState(false);
  const [formData, setFormData] = useState({
      firstName: '', lastName: '', email: '', password: '', userPhone: '',
      businessName: '', businessAddress: '', businessPostal: '', businessPhone: ''
  });

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
        const offset = 100;
        const bodyRect = document.body.getBoundingClientRect().top;
        const elementRect = el.getBoundingClientRect().top;
        const elementPosition = elementRect - bodyRect;
        const offsetPosition = elementPosition - offset;

        window.scrollTo({
            top: offsetPosition,
            behavior: 'smooth'
        });
    }
    setIsMobileMenuOpen(false);
  };

  const updateField = (field: string, value: string) => setFormData(p => ({ ...p, [field]: value }));

  const handleNextStep = (e: React.FormEvent) => {
      e.preventDefault();
      setStep(prev => prev + 1);
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsRegistering(true);
    try {
      const res = await register({
        ...formData,
        name: `${formData.firstName} ${formData.lastName}`
      });
      if (res.success) setShowSignupModal(false);
      else alert(res.error || "Registration failed");
    } catch (err) {
      alert("An error occurred during registration");
    } finally {
      setIsRegistering(false);
    }
  };

  const trustedButcheries = ["Simunye Meats", "Big Bend Butchery", "Manzini Market", "Eswatini Fresh", "Royal Cut", "Hlatikulu Processors", "Prime Cuts", "Valley Livestock"];

  const navLinks = [
    { id: 'how-it-works', label: 'How It Works' },
    { id: 'features', label: 'Features' },
    { id: 'costing', label: 'Costing Logic' },
    { id: 'pricing', label: 'Pricing' }
  ];

  return (
    <div className="bg-[#0f172a] text-slate-300">
      {/* Dynamic Nav */}
      <nav className={`fixed top-0 w-full z-50 transition-all duration-500 ${isScrolled ? 'bg-slate-950/80 backdrop-blur-xl shadow-2xl py-3 border-b border-white/5' : 'bg-transparent py-6'}`}>
        <div className="container mx-auto px-6 max-w-7xl flex justify-between items-center">
          <div className="flex items-center gap-3 cursor-pointer group" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <div className="bg-white rounded-xl p-2 shadow-glow-orange group-hover:scale-110 transition-transform duration-500">
              <Logo className="w-8 h-8" showText={false} />
            </div>
            <span className="font-logo text-3xl text-white tracking-wide">
                <span className="text-primary-500">Grill</span>
                <span className="text-blue-400 ml-1">Labs</span>
            </span>
          </div>
          
          {/* Desktop Nav */}
          <div className="hidden lg:flex items-center space-x-10">
            {navLinks.map((item) => (
              <button 
                key={item.id} 
                onClick={() => scrollToSection(item.id)} 
                className="text-sm font-semibold text-slate-400 hover:text-white transition-all hover:scale-105 uppercase tracking-widest"
              >
                {item.label}
              </button>
            ))}
            <div className="h-4 w-px bg-white/10 mx-2"></div>
            <button onClick={() => onNavigate('login')} className="text-sm font-bold text-white hover:text-primary-400 transition-colors">Log In</button>
            <button onClick={() => setShowSignupModal(true)} className="bg-primary-600 hover:bg-primary-500 text-white px-8 py-3 rounded-full text-sm font-extrabold shadow-glow-orange btn-interactive">Start Free Trial</button>
          </div>

          {/* Mobile Menu Trigger */}
          <button 
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="lg:hidden w-10 h-10 flex items-center justify-center text-white text-xl"
          >
            <i className={`fas ${isMobileMenuOpen ? 'fa-times' : 'fa-bars'}`}></i>
          </button>
        </div>

        {/* Mobile Menu Overlay */}
        <div className={`fixed inset-0 top-[60px] bg-slate-950/95 backdrop-blur-2xl z-40 transition-all duration-300 lg:hidden flex flex-col p-8 space-y-6 ${isMobileMenuOpen ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-full pointer-events-none'}`}>
            {navLinks.map((item) => (
              <button 
                key={item.id} 
                onClick={() => scrollToSection(item.id)} 
                className="text-2xl font-black text-left text-white tracking-tight border-b border-white/5 pb-4"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-4 flex flex-col gap-4">
                <button onClick={() => onNavigate('login')} className="w-full py-4 text-center font-bold text-slate-400 border border-white/10 rounded-2xl">Log In</button>
                <button onClick={() => { setShowSignupModal(true); setIsMobileMenuOpen(false); }} className="w-full py-4 text-center font-bold bg-primary-600 text-white rounded-2xl shadow-glow-orange">Start Free Trial</button>
            </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="mesh-bg relative min-h-screen flex items-center pt-20 overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-[0.05]"></div>
        <div className="container mx-auto px-6 max-w-7xl relative z-10">
          <div className="flex flex-col lg:flex-row items-center gap-20">
            <div className="lg:w-1/2 text-center lg:text-left">
               <div className="inline-flex items-center gap-2 bg-white/5 backdrop-blur-md border border-white/10 rounded-full px-5 py-2 mb-8 animate-slide-up">
                 <span className="w-2 h-2 rounded-full bg-primary-500 animate-pulse"></span>
                 <span className="text-xs font-bold text-slate-200 uppercase tracking-widest">Industry Standard v2.0</span>
               </div>
               
               <h1 className="text-6xl lg:text-8xl font-extrabold text-white leading-tight mb-8 tracking-tighter">
                 Precision <br/>
                 <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary-400 via-orange-500 to-yellow-500">
                    Butchery Tech
                 </span>
               </h1>
               
               <p className="text-xl text-slate-400 mb-12 leading-relaxed max-w-xl mx-auto lg:mx-0">
                 The enterprise operating system for modern meat businesses. Stock tracking, scale integration, and margin protection built for Eswatini.
               </p>
               
               <div className="flex flex-col sm:flex-row gap-6 justify-center lg:justify-start">
                 <button onClick={() => setShowSignupModal(true)} className="bg-white text-slate-950 hover:bg-slate-100 font-black py-5 px-10 rounded-2xl text-lg transition-all shadow-premium hover:-translate-y-1 flex items-center justify-center gap-3">
                   <span>Get Started Free</span>
                   <i className="fas fa-arrow-right text-sm"></i>
                 </button>
                 <button onClick={() => onNavigate('login')} className="bg-slate-900/50 backdrop-blur text-white border border-white/10 font-bold py-5 px-10 rounded-2xl text-lg transition-all flex items-center justify-center gap-3 hover:bg-slate-800">
                   <i className="fas fa-play text-primary-500 text-xs"></i>
                   <span>Demo Video</span>
                 </button>
               </div>
            </div>

            <div className="lg:w-1/2 w-full animate-float">
               <div className="relative p-2 bg-gradient-to-tr from-white/10 to-white/5 rounded-[2rem] shadow-2xl border border-white/10">
                  <AppWalkthrough />
                  <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-primary-600/30 blur-[80px] -z-10"></div>
               </div>
            </div>
          </div>
        </div>
      </section>

      {/* Marquee Trust Bar */}
      <div className="bg-slate-950 py-12 border-y border-white/5 overflow-hidden">
          <div className="flex gap-20 animate-marquee whitespace-nowrap">
              {[...trustedButcheries, ...trustedButcheries].map((name, i) => (
                  <span key={i} className="text-2xl font-black text-slate-800 hover:text-slate-600 transition-colors uppercase tracking-widest">{name}</span>
              ))}
          </div>
      </div>

      {/* How It Works (Bento Grid Style) */}
      <section id="how-it-works" className="py-32 container mx-auto px-6 max-w-7xl">
          <div className="text-center mb-24">
              <h2 className="text-4xl lg:text-5xl font-extrabold text-white mb-6">Designed for Growth</h2>
              <p className="text-slate-400 max-w-2xl mx-auto text-lg leading-relaxed">Everything you need to run a high-volume butchery, from deep analytics to simple staff management.</p>
          </div>

          <div id="features" className="grid md:grid-cols-12 gap-6 h-full">
              <div className="md:col-span-8 glass-card p-10 rounded-[2.5rem] group hover:bg-white/5 transition-all">
                  <div className="w-16 h-16 bg-primary-500/20 text-primary-500 rounded-2xl flex items-center justify-center text-2xl mb-8 group-hover:scale-110 transition-transform"><i className="fas fa-scale-balanced"></i></div>
                  <h3 className="text-3xl font-bold text-white mb-4">Precision Weight Logic</h3>
                  <p className="text-slate-400 text-lg leading-relaxed">Integrated 3-decimal precision handling for digital scales. Stop losing revenue on "rounded grams" and track every kilogram from receiving to sale.</p>
              </div>
              <div className="md:col-span-4 glass-card p-10 rounded-[2.5rem] group hover:bg-white/5 transition-all flex flex-col justify-end">
                  <div className="w-16 h-16 bg-blue-500/20 text-blue-400 rounded-2xl flex items-center justify-center text-2xl mb-8 group-hover:scale-110 transition-transform"><i className="fas fa-layer-group"></i></div>
                  <h3 className="text-2xl font-bold text-white mb-4">Batch Tracking</h3>
                  <p className="text-slate-400">FIFO/AVCO costing models that actually work with perishable goods.</p>
              </div>
              <div className="md:col-span-4 glass-card p-10 rounded-[2.5rem] group hover:bg-white/5 transition-all">
                  <div className="w-16 h-16 bg-green-500/20 text-green-400 rounded-2xl flex items-center justify-center text-2xl mb-8 group-hover:scale-110 transition-transform"><i className="fas fa-bolt"></i></div>
                  <h3 className="text-2xl font-bold text-white mb-4">Zero-Lag POS</h3>
                  <p className="text-slate-400">Optimized for high-speed counter service. Seconds saved on every transaction.</p>
              </div>
              <div className="md:col-span-8 glass-card p-10 rounded-[2.5rem] group hover:bg-white/5 transition-all flex flex-col justify-center">
                  <div className="w-16 h-16 bg-purple-500/20 text-purple-400 rounded-2xl flex items-center justify-center text-2xl mb-8 group-hover:scale-110 transition-transform"><i className="fas fa-chart-line"></i></div>
                  <h3 className="text-3xl font-bold text-white mb-4">Margin Protection Analytics</h3>
                  <p className="text-slate-400 text-lg">Instant gross profit calculation. See exactly how much you make on every cut, adjusted for today's cost price.</p>
              </div>
          </div>
      </section>

      {/* New Section: Costing Logic Showcase */}
      <section id="costing" className="py-32 bg-slate-900/50 border-y border-white/5">
          <div className="container mx-auto px-6 max-w-7xl">
              <div className="flex flex-col lg:flex-row items-center gap-16">
                  <div className="lg:w-1/2">
                      <h2 className="text-4xl font-extrabold text-white mb-6">Advanced Margin Protection</h2>
                      <p className="text-slate-400 text-lg mb-8 leading-relaxed">Most systems just "guess" your profit. Grill Labs uses atomic costing logic to ensure you never sell below your break-even point.</p>
                      
                      <div className="space-y-6">
                          <div className="flex gap-4 items-start">
                              <div className="w-10 h-10 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center flex-shrink-0 mt-1"><i className="fas fa-calculator text-sm"></i></div>
                              <div>
                                  <h4 className="font-bold text-white">AVCO (Weighted Average)</h4>
                                  <p className="text-sm text-slate-500">Perfect for high-volume items like mince or sausage where old and new batches mix.</p>
                              </div>
                          </div>
                          <div className="flex gap-4 items-start">
                              <div className="w-10 h-10 rounded-full bg-green-500/20 text-green-400 flex items-center justify-center flex-shrink-0 mt-1"><i className="fas fa-history text-sm"></i></div>
                              <div>
                                  <h4 className="font-bold text-white">FIFO (First-In First-Out)</h4>
                                  <p className="text-sm text-slate-500">Industry standard for primal cuts. Track specific batches from the farm to the customer.</p>
                              </div>
                          </div>
                      </div>
                  </div>
                  <div className="lg:w-1/2 w-full">
                      <div className="bg-slate-950 rounded-3xl p-8 border border-white/10 shadow-2xl font-mono text-sm">
                          <div className="flex justify-between items-center mb-6 border-b border-white/5 pb-4">
                              <span className="text-slate-500">Atomic Log #892-C</span>
                              <span className="text-primary-500 font-bold uppercase tracking-widest text-[10px]">Active Calculation</span>
                          </div>
                          <div className="space-y-4">
                              <div className="flex justify-between">
                                  <span className="text-slate-400">Old Stock Value:</span>
                                  <span className="text-white">R12,450.00</span>
                              </div>
                              <div className="flex justify-between text-green-400">
                                  <span>+ Stock Received (10kg @ R110):</span>
                                  <span>R1,100.00</span>
                              </div>
                              <div className="h-px bg-white/5 my-4"></div>
                              <div className="flex justify-between text-lg font-bold">
                                  <span className="text-white">New AVCO Unit Cost:</span>
                                  <span className="text-primary-400">R105.42</span>
                              </div>
                          </div>
                      </div>
                  </div>
              </div>
          </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-32 container mx-auto px-6 max-w-7xl">
          <div className="text-center mb-16">
              <h2 className="text-4xl font-extrabold text-white mb-4 tracking-tight">Flexible Plans</h2>
              <p className="text-slate-500">Choose the tier that fits your growth stage.</p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
              {/* Basic */}
              <div className="glass-card p-10 rounded-[2.5rem] border border-white/5 hover:border-white/20 transition-all flex flex-col">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Solo Butcher</span>
                  <h3 className="text-2xl font-bold text-white mb-2">Starter</h3>
                  <div className="text-4xl font-black text-white mb-8">Free <span className="text-sm text-slate-500 font-normal">/ Beta</span></div>
                  <ul className="space-y-4 mb-10 flex-1">
                      <li className="flex items-center gap-3 text-sm"><i className="fas fa-check text-primary-500"></i> 1 Branch</li>
                      <li className="flex items-center gap-3 text-sm"><i className="fas fa-check text-primary-500"></i> Up to 50 items</li>
                      <li className="flex items-center gap-3 text-sm"><i className="fas fa-check text-primary-500"></i> POS Terminal</li>
                  </ul>
                  <button onClick={() => setShowSignupModal(true)} className="w-full py-4 rounded-2xl border border-white/10 hover:bg-white/5 transition-all font-bold">Choose Starter</button>
              </div>

              {/* Pro */}
              <div className="glass-card p-10 rounded-[2.5rem] border-2 border-primary-500/50 bg-primary-600/5 transition-all flex flex-col relative overflow-hidden">
                  <div className="absolute top-0 right-0 bg-primary-500 text-white px-6 py-1 text-[10px] font-black uppercase tracking-widest -rotate-0 rounded-bl-2xl">Recommended</div>
                  <span className="text-xs font-bold text-primary-400 uppercase tracking-widest mb-4">Scaling Business</span>
                  <h3 className="text-2xl font-bold text-white mb-2">Pro</h3>
                  <div className="text-4xl font-black text-white mb-8">R499 <span className="text-sm text-slate-500 font-normal">/ mo</span></div>
                  <ul className="space-y-4 mb-10 flex-1">
                      <li className="flex items-center gap-3 text-sm"><i className="fas fa-check text-primary-500"></i> 3 Branches</li>
                      <li className="flex items-center gap-3 text-sm"><i className="fas fa-check text-primary-500"></i> Unlimited items</li>
                      <li className="flex items-center gap-3 text-sm"><i className="fas fa-check text-primary-500"></i> Advanced Analytics</li>
                      <li className="flex items-center gap-3 text-sm"><i className="fas fa-check text-primary-500"></i> Staff Management</li>
                  </ul>
                  <button onClick={() => setShowSignupModal(true)} className="w-full py-4 rounded-2xl bg-primary-600 text-white shadow-glow-orange font-bold hover:bg-primary-500 transition-all">Start 14-Day Trial</button>
              </div>

              {/* Enterprise */}
              <div className="glass-card p-10 rounded-[2.5rem] border border-white/5 hover:border-white/20 transition-all flex flex-col">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Meat Processors</span>
                  <h3 className="text-2xl font-bold text-white mb-2">Enterprise</h3>
                  <div className="text-4xl font-black text-white mb-8">Custom</div>
                  <ul className="space-y-4 mb-10 flex-1">
                      <li className="flex items-center gap-3 text-sm"><i className="fas fa-check text-primary-500"></i> Unlimited Branches</li>
                      <li className="flex items-center gap-3 text-sm"><i className="fas fa-check text-primary-500"></i> API Access</li>
                      <li className="flex items-center gap-3 text-sm"><i className="fas fa-check text-primary-500"></i> Custom Costing Models</li>
                      <li className="flex items-center gap-3 text-sm"><i className="fas fa-check text-primary-500"></i> Dedicated Account Manager</li>
                  </ul>
                  <button onClick={() => onNavigate('support')} className="w-full py-4 rounded-2xl border border-white/10 hover:bg-white/5 transition-all font-bold">Contact Sales</button>
              </div>
          </div>
      </section>

      {/* FAQ Bento */}
      <section className="py-32 bg-slate-950/50 border-t border-white/5">
          <div className="container mx-auto px-6 max-w-4xl">
              <div className="text-center mb-16">
                  <h2 className="text-4xl font-extrabold text-white mb-4 tracking-tight">Questions?</h2>
                  <p className="text-slate-500">Everything you need to know to get started.</p>
              </div>
              <FAQItem question="Do I need specialized hardware?" answer="Grill Labs runs on any modern web browser. While it works on laptops, we recommend a touchscreen tablet for the best POS experience." />
              <FAQItem question="Can I manage multiple branches?" answer="Yes! Our Owner Dashboard allows you to toggle between branches instantly and see consolidated performance reports." />
              <FAQItem question="Is my data secure?" answer="We use industry-standard AES-256 encryption via Google Cloud infrastructure. Your business data is isolated and backed up hourly." />
          </div>
      </section>

      {/* Footer */}
      <footer className="py-20 bg-slate-950 border-t border-white/5">
          <div className="container mx-auto px-6 max-w-7xl">
              <div className="flex flex-col md:flex-row justify-between items-center gap-10">
                  <div className="flex items-center gap-3">
                      <div className="bg-white rounded-lg p-1.5"><Logo className="w-6 h-6" /></div>
                      <span className="font-logo text-2xl text-white">Grill Labs</span>
                  </div>
                  <div className="flex gap-10 text-sm font-bold uppercase tracking-widest text-slate-500">
                      <button onClick={() => onNavigate('privacy')} className="hover:text-white">Privacy</button>
                      <button onClick={() => onNavigate('terms')} className="hover:text-white">Terms</button>
                      <button onClick={() => onNavigate('support')} className="hover:text-white">Support</button>
                  </div>
                  <p className="text-slate-600 text-sm">&copy; 2024 Egrogen Studios. Eswatini.</p>
              </div>
          </div>
      </footer>

      {/* Registration Wizard Overlay */}
      {showSignupModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 backdrop-blur-2xl bg-slate-950/80 animate-[fadeIn_0.3s]">
            <div className="bg-white rounded-[3rem] max-w-4xl w-full shadow-[0_50px_100px_-20px_rgba(0,0,0,0.5)] flex overflow-hidden max-h-[90vh]">
                <div className="hidden md:flex w-1/3 bg-slate-950 p-12 flex-col justify-between relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-primary-600/20 to-blue-600/20 opacity-50"></div>
                    <div className="relative z-10">
                        <Logo className="w-12 h-12 bg-white p-2 rounded-2xl mb-10" />
                        <h2 className="text-3xl font-extrabold text-white leading-tight mb-8">Join the <br/>Digital <br/>Frontier.</h2>
                        <div className="space-y-6">
                            {[1, 2, 3].map(s => (
                                <div key={s} className="flex items-center gap-4">
                                    <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center font-bold text-xs ${step >= s ? 'bg-primary-500 border-primary-500 text-white' : 'border-slate-800 text-slate-600'}`}>{s}</div>
                                    <span className={`text-xs font-bold uppercase tracking-widest ${step === s ? 'text-white' : 'text-slate-600'}`}>{s === 1 ? 'Owner' : s === 2 ? 'Business' : 'Ready'}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="flex-1 p-12 md:p-20 overflow-y-auto bg-white text-slate-950">
                    <form onSubmit={step === 3 ? handleFinalSubmit : handleNextStep} className="max-w-md mx-auto">
                        <h3 className="text-3xl font-black mb-10 tracking-tight">
                            {step === 1 ? "Who's the visionary?" : step === 2 ? "The Butchery details." : "Verify & Launch."}
                        </h3>

                        {step === 1 && (
                            <div className="space-y-6 animate-slide-up">
                                <div className="grid grid-cols-2 gap-4">
                                    <input required placeholder="First Name" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500" value={formData.firstName} onChange={e => updateField('firstName', e.target.value)} />
                                    <input required placeholder="Last Name" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500" value={formData.lastName} onChange={e => updateField('lastName', e.target.value)} />
                                </div>
                                <input required type="email" placeholder="Work Email" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500" value={formData.email} onChange={e => updateField('email', e.target.value)} />
                                <input required type="password" placeholder="Secure Password" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500" value={formData.password} onChange={e => updateField('password', e.target.value)} />
                            </div>
                        )}

                        {step === 2 && (
                            <div className="space-y-6 animate-slide-up">
                                <input required placeholder="Registered Business Name" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500" value={formData.businessName} onChange={e => updateField('businessName', e.target.value)} />
                                <input required placeholder="Main Branch Phone" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500" value={formData.businessPhone} onChange={e => updateField('businessPhone', e.target.value)} />
                                <input required placeholder="Physical Address" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500" value={formData.businessAddress} onChange={e => updateField('businessAddress', e.target.value)} />
                            </div>
                        )}

                        {step === 3 && (
                            <div className="text-center animate-slide-up">
                                <div className="w-24 h-24 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center text-4xl mx-auto mb-8 shadow-inner"><i className="fas fa-rocket"></i></div>
                                <p className="text-slate-500 mb-10 leading-relaxed font-medium">By launching, you get 14 days of full Beta access. No credit card required today.</p>
                            </div>
                        )}

                        <div className="flex gap-4 mt-12">
                            {step > 1 && <button type="button" onClick={() => setStep(step - 1)} className="px-8 py-4 font-bold text-slate-400 hover:text-slate-900 transition-colors">Back</button>}
                            <button type="submit" disabled={isRegistering} className="flex-1 bg-slate-950 text-white font-black py-4 rounded-2xl shadow-2xl hover:bg-slate-900 transition-all active:scale-95 disabled:opacity-50">
                                {isRegistering ? 'Building...' : step === 3 ? 'Launch My Butchery' : 'Next Step'}
                            </button>
                        </div>
                        <button type="button" onClick={() => setShowSignupModal(false)} className="w-full mt-6 text-xs font-bold text-slate-400 uppercase tracking-widest hover:text-red-500 transition-colors">Cancel Registration</button>
                    </form>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};
