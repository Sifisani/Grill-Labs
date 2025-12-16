import React, { useState, useEffect, useContext } from 'react';
import { Logo } from '../components/Logo';
import { AuthContext, AuthContextType } from '../services/AuthContext';
import { AppWalkthrough } from '../components/AppWalkthrough';

interface LandingPageProps {
  onNavigate: (page: 'landing' | 'login' | 'privacy' | 'terms' | 'support') => void;
}

// --- Visual Components ---

const CreditCardMockup = ({ name, number }: { name: string, number: string }) => (
    <div className="w-full aspect-[1.586] rounded-xl bg-gradient-to-br from-gray-800 to-black text-white p-6 relative overflow-hidden shadow-2xl border border-gray-700 transform transition-transform hover:scale-105 duration-500">
        <div className="absolute top-0 right-0 -mr-10 -mt-10 w-40 h-40 bg-primary-600 rounded-full opacity-20 blur-2xl"></div>
        <div className="absolute bottom-0 left-0 -ml-10 -mb-10 w-40 h-40 bg-blue-600 rounded-full opacity-20 blur-2xl"></div>
        
        <div className="flex justify-between items-start mb-8 relative z-10">
            <div className="w-12 h-8 bg-gradient-to-r from-yellow-200 to-yellow-400 rounded-md opacity-80"></div>
            <i className="fas fa-wifi opacity-50 rotate-90"></i>
        </div>
        
        <div className="text-xl tracking-widest font-mono mb-4 relative z-10 drop-shadow-md">
            {number || '•••• •••• •••• ••••'}
        </div>
        
        <div className="flex justify-between items-end relative z-10">
            <div>
                <div className="text-[9px] uppercase text-gray-400 font-bold mb-0.5">Card Holder</div>
                <div className="font-bold text-sm tracking-wide uppercase">{name || 'YOUR NAME'}</div>
            </div>
            <div className="flex flex-col items-end">
                <div className="text-[9px] uppercase text-gray-400 font-bold mb-0.5">Expires</div>
                <div className="font-bold text-sm">MM/YY</div>
            </div>
        </div>
        <div className="absolute bottom-6 right-6 z-10 text-xl font-bold italic opacity-80">VISA</div>
    </div>
);

const FAQItem: React.FC<{ question: string; answer: string }> = ({ question, answer }) => {
    const [isOpen, setIsOpen] = useState(false);
    return (
        <div className="border-b border-gray-800">
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className="w-full py-6 flex justify-between items-center text-left focus:outline-none group"
            >
                <span className={`text-lg font-medium transition-colors ${isOpen ? 'text-primary-500' : 'text-gray-300 group-hover:text-white'}`}>
                    {question}
                </span>
                <span className={`ml-6 flex-shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180 text-primary-500' : 'text-gray-500'}`}>
                    <i className="fas fa-chevron-down"></i>
                </span>
            </button>
            <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isOpen ? 'max-h-96 opacity-100 pb-6' : 'max-h-0 opacity-0'}`}>
                <p className="text-gray-400 leading-relaxed">
                    {answer}
                </p>
            </div>
        </div>
    );
};

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const { register } = useContext(AuthContext) as AuthContextType;
  const [isScrolled, setIsScrolled] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [showSignupModal, setShowSignupModal] = useState(false);
  
  // Wizard State
  const [step, setStep] = useState(1);
  const [isRegistering, setIsRegistering] = useState(false);
  const [showCardInput, setShowCardInput] = useState(false); // Toggle for card input
  const [formData, setFormData] = useState({
      firstName: '', lastName: '', email: '', password: '', userPhone: '',
      businessName: '', businessAddress: '', businessPostal: '', businessPhone: '',
      cardNumber: '', cardExpiry: '', cardCvv: ''
  });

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

  const updateField = (field: string, value: string) => {
      setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleNextStep = (e: React.FormEvent) => {
      e.preventDefault();
      setStep(prev => prev + 1);
  };

  const handleFinalSubmit = async (e: React.FormEvent | React.MouseEvent) => {
    e.preventDefault();
    setIsRegistering(true);
    
    try {
      const res = await register({
        name: `${formData.firstName} ${formData.lastName}`,
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        password: formData.password,
        userPhone: formData.userPhone,
        businessName: formData.businessName,
        businessAddress: formData.businessAddress,
        businessPostal: formData.businessPostal,
        businessPhone: formData.businessPhone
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
      <nav className={`fixed top-0 w-full z-40 transition-all duration-300 ${isScrolled ? 'bg-gray-900/95 backdrop-blur-md shadow-lg border-b border-gray-800 py-3' : 'bg-transparent py-5'}`}>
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
              {['how-it-works', 'features', 'costing', 'pricing'].map((item) => (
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
                onClick={() => { setShowSignupModal(true); setStep(1); }}
                className="bg-gradient-to-r from-primary-600 to-primary-500 text-white px-6 py-2.5 rounded-full text-sm font-bold hover:shadow-lg hover:shadow-primary-600/30 transition-all hover:-translate-y-0.5"
              >
                Get Started Free
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden">
        {/* Ambient Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[600px] bg-primary-900/20 blur-[120px] rounded-full -z-10"></div>
        <div className="absolute bottom-0 right-0 w-[800px] h-[800px] bg-blue-900/10 blur-[100px] rounded-full -z-10"></div>
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-[0.03] pointer-events-none"></div>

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
                   onClick={() => { setShowSignupModal(true); setStep(1); }}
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
            </div>

            {/* Right: App Walkthrough (The Hero Visual) */}
            <div className="lg:w-1/2 w-full relative perspective-1000">
               <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-gradient-to-tr from-primary-600/20 to-blue-600/20 blur-[80px] rounded-full"></div>
               <div className="transform transition-transform duration-700 hover:scale-[1.02] hover:rotate-1">
                  <AppWalkthrough />
               </div>
            </div>
          </div>
        </div>
      </section>

      {/* Impact Stats Section (Social Proof) */}
      <section className="border-y border-gray-800 bg-gray-900 relative z-20">
          <div className="container mx-auto px-4">
              <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-gray-800">
                  {[
                      { label: "Butcheries", val: "150+" },
                      { label: "Transactions", val: "1.2M+" },
                      { label: "Meat Processed", val: "500k kg" },
                      { label: "Uptime", val: "99.9%" }
                  ].map((stat, i) => (
                      <div key={i} className="py-8 text-center group hover:bg-gray-800/50 transition-colors cursor-default">
                          <div className="text-3xl lg:text-4xl font-extrabold text-white mb-1 group-hover:text-primary-500 transition-colors">{stat.val}</div>
                          <div className="text-xs font-bold text-gray-500 uppercase tracking-widest">{stat.label}</div>
                      </div>
                  ))}
              </div>
          </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-24 bg-gray-900 relative border-b border-gray-800">
          <div className="container mx-auto px-4">
              <div className="text-center mb-16">
                  <span className="text-primary-500 font-bold tracking-widest uppercase text-sm mb-2 block">Workflow</span>
                  <h2 className="text-4xl font-extrabold text-white mb-4">Complete Control in 5 Steps</h2>
                  <p className="text-gray-400 max-w-2xl mx-auto">From setup to sales, see how Grill Labs streamlines your daily operations.</p>
              </div>

              <div className="relative max-w-4xl mx-auto">
                  {/* Vertical Line */}
                  <div className="absolute left-[28px] md:left-1/2 top-0 bottom-0 w-0.5 bg-gray-800 -z-10"></div>

                  {[
                      { 
                          step: 1, 
                          title: "Smart Configuration", 
                          icon: "fa-cogs",
                          desc: "Configure your butchery's profile. Select your preferred costing method (AVCO or FIFO) to ensure your margin calculations match your business reality from Day 1.",
                          benefit: "Start on the right foot."
                      },
                      { 
                          step: 2, 
                          title: "Precision Inventory Control", 
                          icon: "fa-scale-balanced",
                          desc: "Input stock by weight (kg) or unit. Use the 'Receive Stock' feature to update quantities and costs simultaneously, automatically recalculating your average cost price.",
                          benefit: "Protect your margins."
                      },
                      { 
                          step: 3, 
                          title: "Seamless Point of Sale", 
                          icon: "fa-cash-register",
                          desc: "Process transactions instantly. Staff can select cuts via a visual grid, enter exact weights, and handle payments. Stock levels are deducted immediately to prevent overselling.",
                          benefit: "Keep the queue moving."
                      },
                      { 
                          step: 4, 
                          title: "Actionable Analytics", 
                          icon: "fa-chart-line",
                          desc: "Visualize daily revenue and gross profit instantly. Generate automated End-of-Day reports to reconcile cash drawers and spot discrepancies immediately.",
                          benefit: "Know your numbers."
                      },
                      { 
                          step: 5, 
                          title: "Secure Staff Management", 
                          icon: "fa-user-shield",
                          desc: "Assign specific roles (Manager, Cashier) with granular permissions. Control who can edit inventory prices versus who can only process sales.",
                          benefit: "Delegate with confidence."
                      }
                  ].map((item, index) => (
                      <div key={index} className={`flex flex-col md:flex-row items-center gap-8 mb-16 ${index % 2 === 0 ? 'md:flex-row-reverse' : ''}`}>
                          <div className="flex-1 md:text-right">
                              {index % 2 !== 0 && (
                                  <div className="hidden md:block">
                                      <h3 className="text-2xl font-bold text-white mb-2">{item.title}</h3>
                                      <p className="text-gray-400 text-sm leading-relaxed mb-3">{item.desc}</p>
                                      <span className="text-primary-500 text-xs font-bold uppercase tracking-wide bg-primary-900/20 px-3 py-1 rounded-full border border-primary-900/50">{item.benefit}</span>
                                  </div>
                              )}
                          </div>
                          
                          <div className="relative shrink-0">
                              <div className="w-14 h-14 rounded-full bg-gray-800 border-4 border-gray-900 flex items-center justify-center text-xl text-primary-500 shadow-xl shadow-primary-900/20 z-10 relative group transition-colors hover:border-primary-500 hover:bg-gray-700">
                                  <i className={`fas ${item.icon} group-hover:scale-110 transition-transform`}></i>
                              </div>
                          </div>

                          <div className="flex-1">
                              <div className="block md:hidden pl-16 -mt-20 mb-8">
                                  <h3 className="text-xl font-bold text-white mb-2">{item.title}</h3>
                                  <p className="text-gray-400 text-sm leading-relaxed mb-3">{item.desc}</p>
                                  <span className="text-primary-500 text-xs font-bold uppercase tracking-wide bg-primary-900/20 px-3 py-1 rounded-full border border-primary-900/50">{item.benefit}</span>
                              </div>
                              {index % 2 === 0 && (
                                  <div className="hidden md:block">
                                      <h3 className="text-2xl font-bold text-white mb-2">{item.title}</h3>
                                      <p className="text-gray-400 text-sm leading-relaxed mb-3">{item.desc}</p>
                                      <span className="text-primary-500 text-xs font-bold uppercase tracking-wide bg-primary-900/20 px-3 py-1 rounded-full border border-primary-900/50">{item.benefit}</span>
                                  </div>
                              )}
                          </div>
                      </div>
                  ))}
              </div>
          </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-24 bg-gray-900 relative">
          <div className="container mx-auto px-4">
              <div className="text-center mb-16">
                  <h2 className="text-4xl font-extrabold text-white mb-4">Built for Modern Meat Businesses</h2>
                  <p className="text-gray-400 max-w-2xl mx-auto">Replace spreadsheets and generic POS systems with a tool designed specifically for butcheries.</p>
              </div>
              
              <div className="grid md:grid-cols-3 gap-8">
                  {[
                      { icon: 'fa-drumstick-bite', title: 'Inventory by Weight', desc: 'Track primal cuts, carcasses, and processed items in kg or units. Perfect for AVCO or FIFO methods.' },
                      { icon: 'fa-cash-register', title: 'Lightning Fast POS', desc: 'A point-of-sale system optimized for touchscreens. Handle cash and card payments effortlessly.' },
                      { icon: 'fa-chart-pie', title: 'Real-time Analytics', desc: 'Visualize your daily sales, gross profit, and stock levels instantly. Make data-driven decisions.' },
                      { icon: 'fa-users-cog', title: 'Staff Management', desc: 'Control access levels for managers and cashiers. Track performance per employee.' },
                      { icon: 'fa-file-invoice', title: 'Automated Reports', desc: 'Get End-of-Day reports emailed directly to you. Download CSVs for accounting.' },
                      { icon: 'fa-mobile-alt', title: 'Works Everywhere', desc: 'Cloud-based design works on tablets, laptops, and desktops. Access your business from home.' }
                  ].map((f, i) => (
                      <div key={i} className="bg-gray-800/50 p-8 rounded-2xl border border-gray-700 hover:border-primary-600/50 hover:bg-gray-800 transition-all group">
                          <div className="w-14 h-14 bg-gray-700 rounded-xl flex items-center justify-center text-2xl text-primary-500 mb-6 group-hover:scale-110 transition-transform shadow-lg group-hover:bg-primary-900/20">
                              <i className={`fas ${f.icon}`}></i>
                          </div>
                          <h3 className="text-xl font-bold text-white mb-3">{f.title}</h3>
                          <p className="text-gray-400 leading-relaxed text-sm">{f.desc}</p>
                      </div>
                  ))}
              </div>
          </div>
      </section>

      {/* Costing Logic Interactive */}
      <section id="costing" className="py-24 bg-gray-800 relative overflow-hidden">
          <div className="absolute top-0 right-0 -mr-20 -mt-20 w-96 h-96 bg-primary-600/10 rounded-full blur-[100px]"></div>
          <div className="container mx-auto px-4 relative z-10">
              <div className="flex flex-col lg:flex-row items-center gap-16">
                  <div className="lg:w-1/2">
                      <span className="text-primary-500 font-bold tracking-widest uppercase text-sm mb-2 block">Smart Costing</span>
                      <h2 className="text-4xl font-extrabold text-white mb-6 leading-tight">Master Your Margins with <br/>Advanced Logic</h2>
                      <p className="text-gray-400 mb-8 text-lg leading-relaxed">
                          Most POS systems simply average your cost. Grill Labs supports sophisticated strategies to track perishable goods.
                      </p>
                      
                      <div className="space-y-6">
                          <div className="flex gap-4 p-6 bg-gray-900/50 rounded-2xl border border-gray-700 hover:border-primary-500/50 transition-colors group">
                              <div className="w-12 h-12 rounded-full bg-blue-900/20 text-blue-400 flex items-center justify-center shrink-0 border border-blue-500/20 group-hover:bg-blue-500 group-hover:text-white transition-all">
                                  <i className="fas fa-balance-scale"></i>
                              </div>
                              <div>
                                  <h4 className="text-white font-bold text-lg">AVCO (Weighted Average)</h4>
                                  <p className="text-gray-400 text-sm mt-1">Blends costs of old and new stock. Ideal for continuous processing like mince or sausage production.</p>
                              </div>
                          </div>
                          <div className="flex gap-4 p-6 bg-gray-900/50 rounded-2xl border border-gray-700 hover:border-primary-500/50 transition-colors group">
                              <div className="w-12 h-12 rounded-full bg-green-900/20 text-green-400 flex items-center justify-center shrink-0 border border-green-500/20 group-hover:bg-green-500 group-hover:text-white transition-all">
                                  <i className="fas fa-layer-group"></i>
                              </div>
                              <div>
                                  <h4 className="text-white font-bold text-lg">FIFO (First-In First-Out)</h4>
                                  <p className="text-gray-400 text-sm mt-1">Precise batch tracking. Ensures you sell the oldest stock first and calculates profit based on the actual batch cost.</p>
                              </div>
                          </div>
                      </div>
                  </div>
                  <div className="lg:w-1/2 bg-gray-900 rounded-2xl p-8 border border-gray-700 shadow-2xl relative transform hover:rotate-1 transition-transform duration-500">
                      <div className="absolute top-4 right-4 flex gap-2">
                          <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                          <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                          <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                      </div>
                      <div className="mt-6 font-mono text-sm text-gray-300 space-y-4">
                          <div className="flex justify-between border-b border-gray-800 pb-2 text-xs uppercase text-gray-500 font-bold">
                              <span>Action</span>
                              <span>Calculation</span>
                          </div>
                          <div className="flex justify-between items-center">
                              <span className="text-green-400">+ Receive Stock</span>
                              <span>10kg @ R80.00</span>
                          </div>
                          <div className="flex justify-between items-center">
                              <span className="text-green-400">+ Receive Stock</span>
                              <span>10kg @ R100.00</span>
                          </div>
                          <div className="p-4 bg-gray-800 rounded-xl border border-gray-700 my-4 shadow-inner">
                              <div className="text-xs text-gray-500 mb-1 font-bold uppercase">System Result (AVCO)</div>
                              <div className="flex justify-between font-bold items-center">
                                  <span>New Cost Price</span>
                                  <span className="text-white text-xl">R90.00 <span className="text-sm text-gray-500 font-normal">/ kg</span></span>
                              </div>
                          </div>
                          <div className="text-xs text-gray-500 italic text-center pt-2">
                              <i className="fas fa-check-circle text-primary-500 mr-1"></i>
                              System automatically updates value in real-time.
                          </div>
                      </div>
                  </div>
              </div>
          </div>
      </section>

      {/* Trusted By Marquee */}
      <div className="border-y border-gray-800 bg-gray-900/50 py-10 overflow-hidden relative">
          <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-gray-900 to-transparent z-10"></div>
          <div className="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-gray-900 to-transparent z-10"></div>
          <div className="flex gap-16 animate-marquee whitespace-nowrap">
              {[...trustedButcheries, ...trustedButcheries].map((name, i) => (
                  <span key={i} className="text-xl font-bold text-gray-700 hover:text-gray-500 transition-colors uppercase tracking-widest cursor-default">{name}</span>
              ))}
          </div>
      </div>

      {/* FAQ Section */}
      <section className="py-24 bg-gray-900 relative">
          <div className="container mx-auto px-4 max-w-3xl">
              <div className="text-center mb-16">
                  <h2 className="text-3xl font-extrabold text-white mb-4">Frequently Asked Questions</h2>
                  <p className="text-gray-400">Everything you need to know about the product and billing.</p>
              </div>
              
              <div className="space-y-2">
                  {[
                      { q: "Do I need special hardware?", a: "No. Grill Labs works on any device with a web browser (laptop, tablet, or smartphone). However, it works best on a touchscreen tablet for the Point of Sale." },
                      { q: "Can I manage multiple branches?", a: "Yes! The Owner Dashboard allows you to switch between multiple butchery branches instantly and view consolidated reports." },
                      { q: "Is my data safe?", a: "Absolutely. We use Google Firebase for enterprise-grade security, encryption, and automatic backups. Your data is yours." },
                      { q: "What happens after the free trial?", a: "You can choose to upgrade to the Pro plan to keep access to premium features like detailed analytics and unlimited staff accounts. Your data will be preserved." },
                      { q: "Does it work offline?", a: "Grill Labs is a cloud-first application requiring an internet connection to sync inventory in real-time across devices. A robust offline mode is coming in v2.2." }
                  ].map((faq, i) => (
                      <FAQItem key={i} question={faq.q} answer={faq.a} />
                  ))}
              </div>
          </div>
      </section>

      {/* CTA / Pricing Preview */}
      <section id="pricing" className="py-24 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-gray-900 to-black"></div>
          {/* Decorative Rings */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] border border-gray-800 rounded-full opacity-50"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] border border-gray-800 rounded-full opacity-30"></div>
          
          <div className="container mx-auto px-4 relative z-10 text-center">
              <h2 className="text-5xl font-extrabold text-white mb-6">Ready to Modernize?</h2>
              <p className="text-gray-400 max-w-xl mx-auto mb-10 text-lg">
                  Join hundreds of butchery owners who have moved from paper to profit. 
                  <br/><span className="text-primary-500 font-bold">No credit card required for Beta access.</span>
              </p>
              
              <button 
                onClick={() => { setShowSignupModal(true); setStep(1); }}
                className="bg-primary-600 hover:bg-primary-500 text-white font-bold py-5 px-12 rounded-full text-xl shadow-lg shadow-primary-600/30 transition-all hover:scale-105 hover:shadow-primary-600/50"
              >
                  Start Your Free Account
              </button>
              <div className="mt-8 flex justify-center gap-6 text-sm text-gray-500">
                  <span className="flex items-center gap-2"><i className="fas fa-check text-green-500"></i> Free during Beta</span>
                  <span className="flex items-center gap-2"><i className="fas fa-check text-green-500"></i> Cancel anytime</span>
                  <span className="flex items-center gap-2"><i className="fas fa-check text-green-500"></i> 24/7 Support</span>
              </div>
          </div>
      </section>

      {/* Footer */}
      <footer className="bg-black py-12 border-t border-gray-800 text-sm">
          <div className="container mx-auto px-4">
              <div className="grid md:grid-cols-4 gap-8 mb-8">
                  <div>
                      <div className="flex items-center gap-2 mb-4">
                          <Logo className="w-6 h-6" />
                          <span className="font-bold text-white text-lg">Grill Labs</span>
                      </div>
                      <p className="text-gray-500">
                          Empowering Eswatini's meat industry with digital tools designed for growth.
                      </p>
                  </div>
                  <div>
                      <h4 className="font-bold text-white mb-4">Product</h4>
                      <ul className="space-y-2 text-gray-500">
                          <li><button onClick={() => scrollToSection('how-it-works')} className="hover:text-primary-500 transition-colors">How It Works</button></li>
                          <li><button onClick={() => scrollToSection('features')} className="hover:text-primary-500 transition-colors">Features</button></li>
                          <li><button onClick={() => scrollToSection('pricing')} className="hover:text-primary-500 transition-colors">Pricing</button></li>
                          <li><button onClick={() => scrollToSection('costing')} className="hover:text-primary-500 transition-colors">Costing Logic</button></li>
                      </ul>
                  </div>
                  <div>
                      <h4 className="font-bold text-white mb-4">Company</h4>
                      <ul className="space-y-2 text-gray-500">
                          <li><button onClick={() => onNavigate('support')} className="hover:text-primary-500 transition-colors">About Us</button></li>
                          <li><button onClick={() => onNavigate('support')} className="hover:text-primary-500 transition-colors">Contact</button></li>
                          <li><button onClick={() => onNavigate('privacy')} className="hover:text-primary-500 transition-colors">Privacy Policy</button></li>
                          <li><button onClick={() => onNavigate('terms')} className="hover:text-primary-500 transition-colors">Terms of Service</button></li>
                      </ul>
                  </div>
                  <div>
                      <h4 className="font-bold text-white mb-4">Connect</h4>
                      <div className="flex gap-4">
                          <a href="#" className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center text-gray-400 hover:bg-primary-600 hover:text-white transition-all"><i className="fab fa-facebook-f"></i></a>
                          <a href="#" className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center text-gray-400 hover:bg-primary-600 hover:text-white transition-all"><i className="fab fa-twitter"></i></a>
                          <a href="#" className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center text-gray-400 hover:bg-primary-600 hover:text-white transition-all"><i className="fab fa-linkedin-in"></i></a>
                      </div>
                  </div>
              </div>
              <div className="border-t border-gray-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-gray-600">
                  <p>&copy; {new Date().getFullYear()} Egrogen Studios. All rights reserved.</p>
                  <p>Made with <i className="fas fa-heart text-red-800 mx-1"></i> in Eswatini</p>
              </div>
          </div>
      </footer>
      
      {/* 3-Step Wizard Modal */}
      {showSignupModal && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl flex overflow-hidden max-h-[90vh]">
            
            {/* Sidebar (Progress) */}
            <div className="w-1/3 bg-gray-50 p-8 border-r border-gray-100 hidden md:flex flex-col justify-between">
                <div>
                    <div className="flex items-center gap-2 mb-8">
                        <Logo className="w-6 h-6" />
                        <span className="font-bold text-gray-900">Grill Labs</span>
                    </div>
                    <div className="space-y-6 relative">
                        {/* Connecting Line */}
                        <div className="absolute left-[15px] top-4 bottom-4 w-0.5 bg-gray-200 -z-10"></div>
                        
                        {[
                            { id: 1, label: 'Owner Info', icon: 'fa-user' },
                            { id: 2, label: 'Business', icon: 'fa-store' },
                            { id: 3, label: 'Subscription', icon: 'fa-credit-card' }
                        ].map((s) => (
                            <div key={s.id} className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${step >= s.id ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/30' : 'bg-gray-200 text-gray-400'}`}>
                                    {step > s.id ? <i className="fas fa-check"></i> : <i className={`fas ${s.icon}`}></i>}
                                </div>
                                <span className={`text-sm font-bold transition-colors ${step === s.id ? 'text-gray-900' : 'text-gray-400'}`}>{s.label}</span>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="text-xs text-gray-400">
                    &copy; 2024 Egrogen Studios
                </div>
            </div>

            {/* Form Content */}
            <div className="flex-1 p-8 overflow-y-auto">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-2xl font-bold text-gray-900">
                        {step === 1 && "Let's meet the owner"}
                        {step === 2 && "Tell us about your business"}
                        {step === 3 && "Secure your trial"}
                    </h2>
                    <button onClick={() => setShowSignupModal(false)} className="text-gray-400 hover:text-gray-600">
                        <i className="fas fa-times text-xl"></i>
                    </button>
                </div>

                <form onSubmit={step === 3 ? handleFinalSubmit : handleNextStep} className="space-y-4">
                    {/* STEPS 1 & 2 omitted for brevity, they are same as before */}
                    {/* STEP 1: OWNER */}
                    {step === 1 && (
                        <div className="space-y-4 animate-[slideUp_0.3s]">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">First Name</label>
                                    <input 
                                        required value={formData.firstName} onChange={e => updateField('firstName', e.target.value)}
                                        className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Last Name</label>
                                    <input 
                                        required value={formData.lastName} onChange={e => updateField('lastName', e.target.value)}
                                        className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Personal Cell Number</label>
                                <input 
                                    required value={formData.userPhone} onChange={e => updateField('userPhone', e.target.value)}
                                    type="tel"
                                    className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Email Address</label>
                                <input 
                                    required value={formData.email} onChange={e => updateField('email', e.target.value)}
                                    type="email"
                                    className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Create Password</label>
                                <input 
                                    required value={formData.password} onChange={e => updateField('password', e.target.value)}
                                    type="password" minLength={6}
                                    className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900"
                                />
                            </div>
                        </div>
                    )}

                    {/* STEP 2: BUSINESS */}
                    {step === 2 && (
                        <div className="space-y-4 animate-[slideUp_0.3s]">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Business Name</label>
                                <input 
                                    required value={formData.businessName} onChange={e => updateField('businessName', e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900"
                                    placeholder="e.g. Manzini Meat Market"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Physical Address</label>
                                <input 
                                    required value={formData.businessAddress} onChange={e => updateField('businessAddress', e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900"
                                    placeholder="Building, Street, City"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Postal Address</label>
                                    <input 
                                        required value={formData.businessPostal} onChange={e => updateField('businessPostal', e.target.value)}
                                        className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900"
                                        placeholder="P.O. Box..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Business Phone</label>
                                    <input 
                                        required value={formData.businessPhone} onChange={e => updateField('businessPhone', e.target.value)}
                                        type="tel"
                                        className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900"
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* STEP 3: SUBSCRIPTION (Enhanced UX) */}
                    {step === 3 && (
                        <div className="space-y-6 animate-[slideUp_0.3s]">
                            {/* Primary Benefit Box */}
                            <div className="bg-primary-50 border border-primary-100 p-6 rounded-2xl text-center">
                                <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm text-2xl text-primary-600">
                                    <i className="fas fa-gift"></i>
                                </div>
                                <h3 className="text-xl font-bold text-gray-900 mb-2">Beta Access Unlocked</h3>
                                <p className="text-gray-600 text-sm mb-6 max-w-sm mx-auto">
                                    You are selected for our Free Beta program. No payment is required today. Enjoy full access to all Pro features.
                                </p>
                                
                                <button
                                    type="button"
                                    onClick={handleFinalSubmit}
                                    disabled={isRegistering}
                                    className="w-full bg-primary-600 text-white font-bold py-4 px-6 rounded-xl hover:bg-primary-700 shadow-lg shadow-primary-500/30 transform transition-all hover:scale-[1.02] flex items-center justify-center gap-3 text-lg"
                                >
                                    {isRegistering ? 'Creating Account...' : 'Start Free Beta Now'}
                                    {!isRegistering && <i className="fas fa-arrow-right"></i>}
                                </button>
                            </div>

                            {/* Secondary Action: Add Card (Hidden by default or togglable) */}
                            <div className="border-t border-gray-100 pt-4">
                                <button 
                                    type="button"
                                    onClick={() => setShowCardInput(!showCardInput)}
                                    className="w-full flex justify-between items-center p-3 rounded-lg hover:bg-gray-50 text-gray-500 text-xs font-bold uppercase tracking-wide group"
                                >
                                    <span>Add Payment Method (Optional)</span>
                                    <i className={`fas fa-chevron-${showCardInput ? 'up' : 'down'} group-hover:text-gray-800`}></i>
                                </button>

                                {showCardInput && (
                                    <div className="pt-4 space-y-3 animate-[fadeIn_0.3s]">
                                        <div>
                                            <input 
                                                value={formData.cardNumber} onChange={e => updateField('cardNumber', e.target.value)}
                                                maxLength={19} placeholder="Card Number"
                                                className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900 font-mono text-sm"
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <input 
                                                value={formData.cardExpiry} onChange={e => updateField('cardExpiry', e.target.value)}
                                                placeholder="MM/YY" maxLength={5}
                                                className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900 font-mono text-sm"
                                            />
                                            <input 
                                                value={formData.cardCvv} onChange={e => updateField('cardCvv', e.target.value)}
                                                placeholder="CVV" maxLength={3} type="password"
                                                className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900 font-mono text-sm"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="pt-4 flex flex-col gap-3">
                        {step < 3 && (
                            <div className="flex gap-3">
                                {step > 1 && (
                                    <button 
                                        type="button" 
                                        onClick={() => setStep(prev => prev - 1)}
                                        className="px-6 py-3 border border-gray-300 rounded-xl text-gray-600 font-bold hover:bg-gray-50 transition-colors"
                                    >
                                        Back
                                    </button>
                                )}
                                <button 
                                    type="submit" 
                                    className="flex-1 bg-gray-900 text-white font-bold py-3 rounded-xl hover:bg-gray-800 transition-all shadow-lg"
                                >
                                    Continue
                                </button>
                            </div>
                        )}
                        {/* Step 3 buttons are handled inside the step render for better layout control */}
                    </div>
                </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};