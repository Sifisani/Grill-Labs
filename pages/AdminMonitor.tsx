import React, { useState, useEffect, useContext, useRef } from 'react';
import { db } from '../services/db';
import { AuthContext } from '../services/AuthContext';
import { Toast } from '../components/Toast';
import { Messages } from './Messages'; 
import { marketingService } from '../services/marketing';

export const AdminMonitor: React.FC = () => {
  const { user } = useContext(AuthContext);
  const [stats, setStats] = useState<any>({ totalUsers: 0, activeBusinesses: 0, totalTransactions: 0, systemVersion: '0.0' });
  const [serverLoad, setServerLoad] = useState(0);
  
  // Broadcast State
  const [broadcastSubject, setBroadcastSubject] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  
  // Marketing Studio State
  const [adPrompt, setAdPrompt] = useState('A futuristic, glowing holographic interface of a meat inventory system. Data charts rising, stock levels updating in real-time. Clean, high-tech, professional butchery background. 4k resolution, cinematic lighting.');
  const [adScript, setAdScript] = useState('Transform your butchery today with Grill Labs. Track every gram of stock, manage sales instantly, and watch your profits grow. Proudly engineered by Egrogen Studios to power the next generation of meat businesses. Sign up for the beta now.');
  const [adAspectRatio, setAdAspectRatio] = useState<'9:16' | '16:9'>('9:16');
  const [generatedVideo, setGeneratedVideo] = useState<string | null>(null);
  const [generatedAudio, setGeneratedAudio] = useState<string | null>(null);
  const [isGeneratingAd, setIsGeneratingAd] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const [isSending, setIsSending] = useState(false);
  const [toast, setToast] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'health' | 'comms' | 'ads' | 'logs'>('health');
  const [isMessagesOpen, setIsMessagesOpen] = useState(false);

  useEffect(() => {
    const load = () => {
        setStats(db.getSystemStats());
    };
    load();
    const unsub = db.subscribe(load);
    
    // Simulate Server Load Heartbeat
    const interval = setInterval(() => {
        setServerLoad(Math.floor(Math.random() * 30) + 10); // Random load between 10-40%
    }, 2000);

    return () => {
        unsub();
        clearInterval(interval);
    };
  }, []);

  const handleBroadcast = async (e: React.FormEvent) => {
      e.preventDefault();
      if(!broadcastSubject || !broadcastBody) return;
      
      setIsSending(true);
      try {
          await db.sendBroadcastMessage(broadcastSubject, broadcastBody);
          setToast({ msg: 'Global Broadcast Sent Successfully', type: 'success' });
          setBroadcastSubject('');
          setBroadcastBody('');
      } catch(e) {
          setToast({ msg: 'Broadcast Failed', type: 'error' });
      } finally {
          setIsSending(false);
      }
  };

  const handleGenerateAd = async () => {
      if (!adPrompt || !adScript) {
          setToast({ msg: 'Please provide both Visual Prompt and Narration Script', type: 'error' });
          return;
      }

      setIsGeneratingAd(true);
      setGeneratedVideo(null);
      setGeneratedAudio(null);

      try {
          // Run both generations in parallel for speed
          const [videoUrl, audioUrl] = await Promise.all([
              marketingService.generateVideo(adPrompt, adAspectRatio),
              marketingService.generateNarration(adScript)
          ]);

          setGeneratedVideo(videoUrl);
          setGeneratedAudio(audioUrl);
          setToast({ msg: 'Campaign Assets Generated Successfully', type: 'success' });
      } catch (err: any) {
          console.error(err);
          setToast({ msg: 'Generation Failed: ' + err.message, type: 'error' });
      } finally {
          setIsGeneratingAd(false);
      }
  };

  const handlePlayPreview = () => {
      if (videoRef.current && audioRef.current) {
          videoRef.current.currentTime = 0;
          audioRef.current.currentTime = 0;
          videoRef.current.play();
          audioRef.current.play();
      }
  };

  if (user?.role !== 'developer') {
      return (
          <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white">
              <div className="text-center">
                  <i className="fas fa-lock text-6xl mb-6 text-red-600"></i>
                  <h1 className="text-3xl font-black uppercase">Restricted Access</h1>
                  <p className="text-gray-400 mt-2">This frequency is for Grill Labs Engineering Only.</p>
              </div>
          </div>
      );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6 font-mono selection:bg-green-500 selection:text-black">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-10 border-b border-gray-800 pb-6">
            <div>
                <h1 className="text-2xl font-black uppercase tracking-[0.2em] text-green-500">
                    <i className="fas fa-terminal mr-3"></i>
                    Grill Labs <span className="text-white">Mainframe</span>
                </h1>
                <p className="text-xs text-gray-500 mt-1">System Version: {stats.systemVersion} | Cluster: Eswatini-South</p>
            </div>
            <div className="flex gap-4">
                 <div className="text-right">
                     <p className="text-[10px] uppercase text-gray-500 font-bold">Server Load</p>
                     <p className={`text-xl font-bold ${serverLoad > 80 ? 'text-red-500' : 'text-green-500'}`}>{serverLoad}%</p>
                 </div>
                 <div className="w-32 h-10 bg-gray-900 rounded overflow-hidden relative border border-gray-800">
                     <div className="absolute top-0 left-0 bottom-0 bg-green-500/20 transition-all duration-500" style={{ width: `${serverLoad}%` }}></div>
                     <div className="absolute top-0 left-0 bottom-0 w-0.5 bg-green-500 transition-all duration-500" style={{ left: `${serverLoad}%` }}></div>
                 </div>
            </div>
        </div>

        {/* Nav */}
        <div className="flex gap-4 mb-10 overflow-x-auto">
            <button onClick={() => setActiveTab('health')} className={`px-6 py-3 rounded border font-bold text-xs uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'health' ? 'bg-green-500 text-black border-green-500' : 'bg-gray-900 text-gray-500 border-gray-800 hover:border-gray-600'}`}>System Health</button>
            <button onClick={() => setActiveTab('comms')} className={`px-6 py-3 rounded border font-bold text-xs uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'comms' ? 'bg-blue-500 text-black border-blue-500' : 'bg-gray-900 text-gray-500 border-gray-800 hover:border-gray-600'}`}>Comms Array</button>
            <button onClick={() => setActiveTab('ads')} className={`px-6 py-3 rounded border font-bold text-xs uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'ads' ? 'bg-purple-500 text-white border-purple-500' : 'bg-gray-900 text-gray-500 border-gray-800 hover:border-gray-600'}`}>Ad Studio (Veo)</button>
            <button onClick={() => setActiveTab('logs')} className={`px-6 py-3 rounded border font-bold text-xs uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'logs' ? 'bg-orange-500 text-black border-orange-500' : 'bg-gray-900 text-gray-500 border-gray-800 hover:border-gray-600'}`}>Crash Logs</button>
        </div>

        {/* HEALTH TAB */}
        {activeTab === 'health' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-slide-up">
                <div className="bg-gray-900 border border-gray-800 p-8 rounded-2xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <i className="fas fa-users text-6xl"></i>
                    </div>
                    <h3 className="text-gray-500 text-xs font-black uppercase tracking-widest mb-2">Total Users</h3>
                    <p className="text-4xl font-bold text-white">{stats.totalUsers}</p>
                    <div className="mt-4 flex items-center gap-2 text-green-500 text-xs font-bold">
                        <i className="fas fa-arrow-up"></i>
                        <span>Live</span>
                    </div>
                </div>

                <div className="bg-gray-900 border border-gray-800 p-8 rounded-2xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <i className="fas fa-store text-6xl"></i>
                    </div>
                    <h3 className="text-gray-500 text-xs font-black uppercase tracking-widest mb-2">Active Butcheries</h3>
                    <p className="text-4xl font-bold text-white">{stats.activeBusinesses}</p>
                    <div className="mt-4 flex items-center gap-2 text-blue-500 text-xs font-bold">
                        <i className="fas fa-check-circle"></i>
                        <span>Operational</span>
                    </div>
                </div>

                <div className="bg-gray-900 border border-gray-800 p-8 rounded-2xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <i className="fas fa-receipt text-6xl"></i>
                    </div>
                    <h3 className="text-gray-500 text-xs font-black uppercase tracking-widest mb-2">Total Transactions</h3>
                    <p className="text-4xl font-bold text-white">{stats.totalTransactions}</p>
                    <div className="mt-4 flex items-center gap-2 text-orange-500 text-xs font-bold">
                        <i className="fas fa-bolt"></i>
                        <span>Real-time</span>
                    </div>
                </div>

                <div className="col-span-full bg-gray-900 border border-gray-800 p-8 rounded-2xl">
                    <h3 className="text-gray-500 text-xs font-black uppercase tracking-widest mb-6">Live Network Traffic</h3>
                    <div className="h-48 flex items-end gap-1">
                        {Array.from({ length: 50 }).map((_, i) => {
                            const h = Math.floor(Math.random() * 80) + 10;
                            return (
                                <div key={i} className="flex-1 bg-green-500/20 hover:bg-green-500 transition-all" style={{ height: `${h}%` }}></div>
                            )
                        })}
                    </div>
                </div>
            </div>
        )}

        {/* COMMS TAB */}
        {activeTab === 'comms' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-slide-up">
                <div className="bg-gray-900 border border-gray-800 p-8 rounded-2xl">
                    <h3 className="text-blue-500 text-sm font-black uppercase tracking-widest mb-6"><i className="fas fa-bullhorn mr-2"></i>Global Broadcast</h3>
                    <form onSubmit={handleBroadcast} className="space-y-6">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 mb-2 uppercase">Subject Line</label>
                            <input 
                                value={broadcastSubject}
                                onChange={e => setBroadcastSubject(e.target.value)}
                                className="w-full bg-black border border-gray-800 p-4 rounded text-white focus:border-blue-500 outline-none" 
                                placeholder="e.g. System Maintenance Update"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 mb-2 uppercase">Message Body</label>
                            <textarea 
                                value={broadcastBody}
                                onChange={e => setBroadcastBody(e.target.value)}
                                className="w-full bg-black border border-gray-800 p-4 rounded text-white focus:border-blue-500 outline-none h-32" 
                                placeholder="Enter message to all users..."
                            ></textarea>
                        </div>
                        <button disabled={isSending} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded uppercase tracking-widest text-xs transition-colors">
                            {isSending ? 'Transmitting...' : 'Send to All Users'}
                        </button>
                    </form>
                </div>

                <div className="bg-gray-900 border border-gray-800 p-8 rounded-2xl flex flex-col items-center justify-center text-center">
                    <div className="w-20 h-20 bg-gray-800 rounded-full flex items-center justify-center text-3xl text-gray-500 mb-6">
                        <i className="fas fa-ticket-alt"></i>
                    </div>
                    <h3 className="text-white font-bold text-xl mb-2">Support Ticket Center</h3>
                    <p className="text-gray-500 text-sm mb-8">Manage incoming requests from butcheries.</p>
                    <button 
                        onClick={() => setIsMessagesOpen(true)}
                        className="bg-gray-800 hover:bg-gray-700 text-white border border-gray-700 font-bold py-3 px-8 rounded uppercase tracking-widest text-xs transition-colors"
                    >
                        Open Ticket Console
                    </button>
                </div>
            </div>
        )}

        {/* ADS TAB (NEW) */}
        {activeTab === 'ads' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-slide-up">
                <div className="bg-gray-900 border border-gray-800 p-8 rounded-2xl">
                    <h3 className="text-purple-500 text-sm font-black uppercase tracking-widest mb-6 flex items-center gap-2">
                        <i className="fas fa-video"></i>
                        Campaign Generator
                        <span className="bg-purple-900 text-purple-300 text-[9px] px-2 py-0.5 rounded">Google Veo + Gemini TTS</span>
                    </h3>
                    
                    <div className="space-y-6">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 mb-2 uppercase">Visual Directive (Veo Prompt)</label>
                            <textarea 
                                value={adPrompt}
                                onChange={e => setAdPrompt(e.target.value)}
                                className="w-full bg-black border border-gray-800 p-4 rounded text-white focus:border-purple-500 outline-none h-32 text-sm" 
                                placeholder="Describe the scene..."
                            ></textarea>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 mb-2 uppercase">Voiceover Script (Egrogen Focus)</label>
                            <textarea 
                                value={adScript}
                                onChange={e => setAdScript(e.target.value)}
                                className="w-full bg-black border border-gray-800 p-4 rounded text-white focus:border-purple-500 outline-none h-32 text-sm" 
                                placeholder="Write the script..."
                            ></textarea>
                        </div>
                        
                        <div className="flex gap-4">
                            <button onClick={() => setAdAspectRatio('9:16')} className={`flex-1 py-3 border rounded text-xs font-bold uppercase transition-all ${adAspectRatio === '9:16' ? 'bg-purple-900/50 border-purple-500 text-white' : 'bg-black border-gray-800 text-gray-500'}`}>
                                <i className="fas fa-mobile-alt mr-2"></i> TikTok (9:16)
                            </button>
                            <button onClick={() => setAdAspectRatio('16:9')} className={`flex-1 py-3 border rounded text-xs font-bold uppercase transition-all ${adAspectRatio === '16:9' ? 'bg-purple-900/50 border-purple-500 text-white' : 'bg-black border-gray-800 text-gray-500'}`}>
                                <i className="fas fa-desktop mr-2"></i> Desktop (16:9)
                            </button>
                        </div>

                        <button 
                            onClick={handleGenerateAd}
                            disabled={isGeneratingAd}
                            className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-4 rounded uppercase tracking-widest text-xs transition-colors shadow-lg shadow-purple-900/50 flex items-center justify-center gap-2"
                        >
                            {isGeneratingAd ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-magic"></i>}
                            {isGeneratingAd ? 'Synthesizing Assets...' : 'Generate Campaign Asset'}
                        </button>
                    </div>
                </div>

                <div className="bg-gray-900 border border-gray-800 p-8 rounded-2xl flex flex-col relative overflow-hidden">
                    <h3 className="text-gray-500 text-sm font-black uppercase tracking-widest mb-6">Asset Preview</h3>
                    
                    {generatedVideo ? (
                        <div className="flex-1 flex flex-col items-center justify-center space-y-6">
                            <div className={`relative rounded-xl overflow-hidden border-2 border-gray-700 shadow-2xl ${adAspectRatio === '9:16' ? 'w-[200px] aspect-[9/16]' : 'w-full aspect-video'}`}>
                                <video ref={videoRef} src={generatedVideo} className="w-full h-full object-cover" loop playsInline />
                                <audio ref={audioRef} src={generatedAudio || ''} />
                                
                                <button 
                                    onClick={handlePlayPreview}
                                    className="absolute inset-0 flex items-center justify-center bg-black/50 hover:bg-transparent transition-all group"
                                >
                                    <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur flex items-center justify-center group-hover:scale-110 transition-transform">
                                        <i className="fas fa-play text-white text-2xl ml-1"></i>
                                    </div>
                                </button>
                            </div>

                            <div className="w-full grid grid-cols-2 gap-4">
                                <a href={generatedVideo} download="grill_labs_ad.mp4" className="bg-gray-800 text-white py-3 rounded text-center text-xs font-bold uppercase hover:bg-gray-700 transition-colors">
                                    <i className="fas fa-video mr-2"></i> Download Video
                                </a>
                                <a href={generatedAudio || '#'} download="grill_labs_narration.wav" className="bg-gray-800 text-white py-3 rounded text-center text-xs font-bold uppercase hover:bg-gray-700 transition-colors">
                                    <i className="fas fa-microphone mr-2"></i> Download Audio
                                </a>
                            </div>
                            <p className="text-[10px] text-gray-500 text-center max-w-xs">
                                Tip: Download both files and combine them in CapCut or Premiere Pro for the final broadcast.
                            </p>
                        </div>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-center opacity-30 border-2 border-dashed border-gray-800 rounded-xl m-4">
                            {isGeneratingAd ? (
                                <div className="space-y-4">
                                    <i className="fas fa-atom fa-spin text-6xl text-purple-500"></i>
                                    <p className="font-bold text-sm uppercase tracking-widest">Rendering...</p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <i className="fas fa-film text-6xl"></i>
                                    <p className="font-bold text-sm uppercase tracking-widest">No assets generated</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        )}
        
        {/* LOGS TAB */}
        {activeTab === 'logs' && (
            <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden animate-slide-up">
                <div className="p-4 bg-black border-b border-gray-800 flex justify-between items-center">
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">System Events</span>
                    <span className="text-[10px] text-green-500 font-mono">LIVE TAIL</span>
                </div>
                <div className="p-6 font-mono text-xs space-y-2 h-96 overflow-y-auto">
                    <p className="text-gray-500"><span className="text-blue-500">[INFO]</span> System initialized at {new Date().toISOString()}</p>
                    <p className="text-gray-500"><span className="text-green-500">[OK]</span> Database connection established (Local/Cloud hybrid)</p>
                    <p className="text-gray-500"><span className="text-blue-500">[INFO]</span> User session verified: {user.email}</p>
                    <p className="text-gray-500"><span className="text-green-500">[OK]</span> Analytics engine hot</p>
                    <p className="text-gray-500"><span className="text-yellow-500">[WARN]</span> Simulated load test active...</p>
                </div>
            </div>
        )}
      </div>

      <Messages isOpen={isMessagesOpen} onClose={() => setIsMessagesOpen(false)} />
    </div>
  );
};