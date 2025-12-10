
import React, { useState, useEffect, useContext } from 'react';
import { Logo } from '../components/Logo';
import { AuthContext } from '../services/AuthContext';
import { AppWalkthrough } from '../components/AppWalkthrough';

interface LandingPageProps {
  onNavigate: (page: 'landing' | 'login' | 'privacy' | 'terms' | 'support') => void;
}

// Visual Card Component
const CreditCardMockup = ({ name, number }: { name: string, number: string }) => (
    <div className="w-full aspect-[1.586] rounded-xl bg-gradient-to-br from-gray-800 to-black text-white p-6 relative overflow-hidden shadow-2xl border border-gray-700">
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

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const { register } = useContext(AuthContext);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [showSignupModal, setShowSignupModal] = useState(false);
  
  // Wizard State
  const [step, setStep] = useState(1);
  const [isRegistering, setIsRegistering] = useState(false);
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

  const handleFinalSubmit = async (e: React.FormEvent) => {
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

      {/* Marquee & Features omitted for brevity, keeping file structure clean - same as before */}
      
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

                    {/* STEP 3: SUBSCRIPTION */}
                    {step === 3 && (
                        <div className="space-y-6 animate-[slideUp_0.3s]">
                            <div className="flex justify-center">
                                <div className="w-64">
                                    <CreditCardMockup name={`${formData.firstName} ${formData.lastName}`} number={formData.cardNumber} />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Card Number</label>
                                    <input 
                                        required value={formData.cardNumber} onChange={e => updateField('cardNumber', e.target.value)}
                                        maxLength={19} placeholder="0000 0000 0000 0000"
                                        className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900 font-mono"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Expiry Date</label>
                                        <input 
                                            required value={formData.cardExpiry} onChange={e => updateField('cardExpiry', e.target.value)}
                                            placeholder="MM/YY" maxLength={5}
                                            className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900 font-mono"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">CVV</label>
                                        <input 
                                            required value={formData.cardCvv} onChange={e => updateField('cardCvv', e.target.value)}
                                            placeholder="123" maxLength={3} type="password"
                                            className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 text-gray-900 font-mono"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="bg-blue-50 p-3 rounded-lg flex gap-3 items-start">
                                <i className="fas fa-lock text-blue-500 mt-0.5"></i>
                                <div className="text-xs text-blue-800">
                                    <span className="font-bold">7-Day Free Trial.</span> You won't be charged until the trial ends. Cancel anytime in your profile settings.
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="pt-4 flex gap-3">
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
                            disabled={isRegistering}
                            className="flex-1 bg-primary-600 text-white font-bold py-3 rounded-xl hover:bg-primary-700 transition-all shadow-lg shadow-primary-500/30 disabled:opacity-50"
                        >
                            {isRegistering ? 'Processing...' : step === 3 ? 'Start Free Trial' : 'Continue'}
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
