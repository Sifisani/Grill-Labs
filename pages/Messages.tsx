import React, { useState, useEffect, useContext } from 'react';
import { db } from '../services/db';
import { AuthContext } from '../services/AuthContext';
import { Message } from '../types';
import { Toast } from '../components/Toast';
import { catalogDiagnostics, CatalogLog } from '../services/diagnostics';

interface MessagesProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Messages: React.FC<MessagesProps> = ({ isOpen, onClose }) => {
  const { user } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState<'inbox' | 'sent' | 'support' | 'tickets' | 'broadcast' | 'analytics' | 'diagnostics'>('inbox');
  
  // Data Containers
  const [inboxMessages, setInboxMessages] = useState<Message[]>([]);
  const [sentMessages, setSentMessages] = useState<Message[]>([]);
  const [adminTickets, setAdminTickets] = useState<Message[]>([]);
  const [catalogLogs, setCatalogLogs] = useState<CatalogLog[]>([]);
  
  const [expandedMsgId, setExpandedMsgId] = useState<string | null>(null);
  const [toast, setToast] = useState<any>(null);
  
  // Compose State
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [isSending, setIsSending] = useState(false);

  const isAdmin = user?.role === 'developer';

  // Switch default tab based on role when opening
  useEffect(() => {
      if (isOpen && user) {
          if (isAdmin) setActiveTab('tickets');
          else setActiveTab('inbox');
          refreshMessages();
      }
  }, [isOpen, user?.role]);

  useEffect(() => {
    if (user && isOpen) {
      if (isAdmin) {
          setCatalogLogs(catalogDiagnostics.getLogs());
          const unsubDiag = catalogDiagnostics.subscribe(() => setCatalogLogs(catalogDiagnostics.getLogs()));
          return unsubDiag;
      }
    }
  }, [user, isOpen, isAdmin]);

  const refreshMessages = () => {
    if (user) {
      const allMyMessages = db.getUserMessages(user.id);
      
      // 1. Inbox: Messages NOT sent by me
      const inbox = allMyMessages.filter(m => {
          if (isAdmin) return m.sender !== 'admin'; 
          return m.sender !== 'user'; 
      }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      // 2. Sent: Messages sent BY me
      const sent = allMyMessages.filter(m => {
          if (isAdmin) return m.sender === 'admin';
          return m.sender === 'user';
      }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      setInboxMessages(inbox);
      setSentMessages(sent);
      
      if (isAdmin) {
          const tickets = db.getAllSupportTickets();
          setAdminTickets(tickets.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
      }
    }
  };

  const handleExpand = (msg: Message) => {
    setExpandedMsgId(prev => prev === msg.id ? null : msg.id);
    if (!msg.isRead && activeTab === 'inbox') {
        db.markMessageRead(msg.id);
        setInboxMessages(prev => prev.map(m => m.id === msg.id ? { ...m, isRead: true } : m));
    }
  };

  const handleSendTicket = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!user || !subject.trim() || !content.trim()) return;
      
      setIsSending(true);
      try {
          const newMsg: Message = {
              id: `msg-${Date.now()}`,
              sender: 'user',
              userId: user.id,
              userEmail: user.email,
              subject: subject,
              content: content,
              type: 'support_ticket',
              timestamp: new Date().toISOString(),
              isRead: false
          };
          
          await db.write('messages', newMsg);
          setToast({ msg: 'Ticket submitted successfully', type: 'success' });
          setSubject('');
          setContent('');
          refreshMessages(); // Update lists immediately
          setActiveTab('sent'); // Switch to sent to see the new ticket
      } catch (err) {
          setToast({ msg: 'Failed to send ticket', type: 'error' });
      } finally {
          setIsSending(false);
      }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!isAdmin || !subject.trim() || !content.trim()) return;

      setIsSending(true);
      try {
          await db.sendBroadcastMessage(subject, content);
          setToast({ msg: 'Broadcast sent to entire userbase', type: 'success' });
          setSubject('');
          setContent('');
          refreshMessages();
      } catch (err) {
          setToast({ msg: 'Broadcast failed', type: 'error' });
      } finally {
          setIsSending(false);
      }
  };

  return (
    <div className={`fixed inset-0 z-[60] overflow-hidden ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className={`absolute inset-0 bg-gray-900/50 backdrop-blur-sm transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0'}`} onClick={onClose} />
      <div className={`absolute inset-y-0 right-0 max-w-md w-full bg-white shadow-2xl transform transition-transform duration-300 flex flex-col ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        
        <div className={`px-6 py-5 text-white flex justify-between items-start ${isAdmin ? 'bg-gray-900' : 'bg-primary-600'}`}>
           <div className="flex-1">
             <h2 className="text-xl font-bold">{isAdmin ? 'Enterprise Control' : 'Support Center'}</h2>
             <p className="text-[10px] opacity-70 uppercase tracking-widest font-black">{isAdmin ? 'Developer Access' : 'Help & Updates'}</p>
           </div>
           <button onClick={onClose} className="text-white/80 hover:text-white"><i className="fas fa-times"></i></button>
        </div>

        <div className="flex border-b border-gray-100 bg-white overflow-x-auto scrollbar-hide">
            {isAdmin ? (
                <>
                    <TabButton id="tickets" label="Tickets" icon="fa-ticket-alt" active={activeTab} onClick={setActiveTab} />
                    <TabButton id="broadcast" label="Broadcast" icon="fa-bullhorn" active={activeTab} onClick={setActiveTab} />
                    <TabButton id="diagnostics" label="Debug" icon="fa-bug" active={activeTab} onClick={setActiveTab} />
                </>
            ) : (
                <>
                    <TabButton id="inbox" label="Inbox" icon="fa-inbox" active={activeTab} onClick={setActiveTab} />
                    <TabButton id="sent" label="Sent" icon="fa-paper-plane" active={activeTab} onClick={setActiveTab} />
                    <TabButton id="support" label="New Ticket" icon="fa-edit" active={activeTab} onClick={setActiveTab} />
                </>
            )}
        </div>

        <div className="flex-1 overflow-y-auto bg-gray-50 p-4">
            
            {/* USER INBOX */}
            {activeTab === 'inbox' && (
                <div className="space-y-3">
                    {inboxMessages.length === 0 ? (
                        <div className="text-center py-10 opacity-50">
                            <i className="fas fa-inbox text-4xl mb-2 text-gray-300"></i>
                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Inbox is empty</p>
                        </div>
                    ) : (
                        inboxMessages.map(msg => (
                            <MessageCard key={msg.id} msg={msg} expandedId={expandedMsgId} onExpand={handleExpand} isSent={false} />
                        ))
                    )}
                </div>
            )}

            {/* USER SENT */}
            {activeTab === 'sent' && (
                <div className="space-y-3">
                    <div className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-2 px-1">Ticket History</div>
                    {sentMessages.length === 0 ? (
                        <div className="text-center py-10 opacity-50">
                            <i className="fas fa-paper-plane text-4xl mb-2 text-gray-300"></i>
                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">No sent messages</p>
                        </div>
                    ) : (
                        sentMessages.map(msg => (
                            <MessageCard key={msg.id} msg={msg} expandedId={expandedMsgId} onExpand={handleExpand} isSent={true} />
                        ))
                    )}
                </div>
            )}

            {/* USER SUPPORT FORM */}
            {activeTab === 'support' && !isAdmin && (
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 animate-[fadeIn_0.3s]">
                    <h3 className="font-black text-gray-900 text-lg mb-2">Contact Support</h3>
                    <p className="text-xs text-gray-500 mb-6">Describe your issue or feature request. Our team usually responds within 24 hours.</p>
                    
                    <form onSubmit={handleSendTicket} className="space-y-4">
                        <div>
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Subject</label>
                            <input 
                                required
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 font-bold text-sm text-gray-900 focus:outline-none focus:border-primary-500 transition-colors"
                                placeholder="e.g. Issue with Inventory Count"
                                value={subject}
                                onChange={e => setSubject(e.target.value)}
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Message</label>
                            <textarea 
                                required
                                rows={6}
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 font-medium text-sm text-gray-900 focus:outline-none focus:border-primary-500 transition-colors resize-none"
                                placeholder="Explain the problem in detail..."
                                value={content}
                                onChange={e => setContent(e.target.value)}
                            ></textarea>
                        </div>
                        <button 
                            disabled={isSending}
                            className="w-full bg-primary-600 text-white font-black py-4 rounded-xl shadow-lg hover:bg-primary-500 active:scale-95 transition-all text-xs uppercase tracking-widest flex items-center justify-center gap-2"
                        >
                            {isSending ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-paper-plane"></i>}
                            Submit Ticket
                        </button>
                    </form>
                </div>
            )}

            {/* ADMIN TICKETS VIEW */}
            {activeTab === 'tickets' && isAdmin && (
                <div className="space-y-3">
                    <div className="flex justify-between items-center px-1 mb-2">
                        <span className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Incoming Support</span>
                        <span className="text-[10px] font-bold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">{adminTickets.length} Pending</span>
                    </div>
                    {adminTickets.length === 0 ? (
                        <div className="text-center py-10 opacity-50">
                            <i className="fas fa-clipboard-check text-4xl mb-2 text-green-300"></i>
                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">All caught up</p>
                        </div>
                    ) : (
                        adminTickets.map(msg => (
                            <div key={msg.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-all">
                                <div className="flex justify-between items-start mb-2">
                                    <h4 className="text-sm font-bold text-gray-900">{msg.subject}</h4>
                                    <span className="px-2 py-1 bg-blue-50 text-blue-600 rounded text-[9px] font-black uppercase">Ticket</span>
                                </div>
                                <p className="text-xs text-gray-600 mb-3 leading-relaxed">{msg.content}</p>
                                <div className="flex justify-between items-center pt-3 border-t border-gray-50">
                                    <div className="flex items-center gap-2">
                                        <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-[10px] font-bold text-gray-500 uppercase border border-white shadow-sm">
                                            {msg.userEmail?.charAt(0) || '?'}
                                        </div>
                                        <div>
                                            <span className="block text-[10px] font-bold text-gray-700 leading-none">{msg.userEmail}</span>
                                            <span className="text-[9px] text-gray-400">User ID: {msg.userId?.slice(-6)}</span>
                                        </div>
                                    </div>
                                    <span className="text-[9px] text-gray-300">{new Date(msg.timestamp).toLocaleString()}</span>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* ADMIN BROADCAST FORM + HISTORY */}
            {activeTab === 'broadcast' && isAdmin && (
                <div className="space-y-8">
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 animate-[fadeIn_0.3s]">
                        <div className="flex items-center gap-3 mb-6 p-4 bg-blue-50 rounded-xl border border-blue-100">
                            <i className="fas fa-bullhorn text-blue-500 text-xl"></i>
                            <div>
                                <h3 className="font-black text-blue-900 text-sm">Global Broadcast</h3>
                                <p className="text-[10px] text-blue-700">This message will be sent to ALL users immediately.</p>
                            </div>
                        </div>
                        
                        <form onSubmit={handleSendBroadcast} className="space-y-4">
                            <div>
                                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Announcement Title</label>
                                <input 
                                    required
                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 font-bold text-sm text-gray-900 focus:outline-none focus:border-blue-500 transition-colors"
                                    placeholder="e.g. Scheduled Maintenance"
                                    value={subject}
                                    onChange={e => setSubject(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Body Content</label>
                                <textarea 
                                    required
                                    rows={4}
                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 font-medium text-sm text-gray-900 focus:outline-none focus:border-blue-500 transition-colors resize-none"
                                    placeholder="Write your announcement here..."
                                    value={content}
                                    onChange={e => setContent(e.target.value)}
                                ></textarea>
                            </div>
                            <button 
                                disabled={isSending}
                                className="w-full bg-gray-900 text-white font-black py-4 rounded-xl shadow-lg hover:bg-black active:scale-95 transition-all text-xs uppercase tracking-widest flex items-center justify-center gap-2"
                            >
                                {isSending ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-rss"></i>}
                                Transmit Broadcast
                            </button>
                        </form>
                    </div>

                    <div className="space-y-3">
                        <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Recent Broadcasts</h4>
                        {sentMessages.length === 0 && <p className="text-center text-xs text-gray-300 py-4">No broadcast history</p>}
                        {sentMessages.map(msg => (
                            <div key={msg.id} className="bg-gray-50 p-4 rounded-xl border border-gray-200 opacity-75">
                                <div className="flex justify-between items-center mb-1">
                                    <span className="font-bold text-xs text-gray-700">{msg.subject}</span>
                                    <span className="text-[9px] text-gray-400">{new Date(msg.timestamp).toLocaleDateString()}</span>
                                </div>
                                <p className="text-[10px] text-gray-500 line-clamp-2">{msg.content}</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* ADMIN DIAGNOSTICS VIEW */}
            {activeTab === 'diagnostics' && isAdmin && (
                <div className="space-y-4">
                    <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                        <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Catalog Search Logs</h3>
                        <div className="space-y-4">
                            {catalogLogs.map(log => (
                                <div key={log.id} className="p-4 bg-slate-50 rounded-xl border border-slate-100 relative overflow-hidden group">
                                    <div className={`absolute top-0 right-0 w-1 h-full ${log.status === 'high_confidence' ? 'bg-green-500' : log.status === 'ambiguous' ? 'bg-amber-500' : 'bg-red-500'}`}></div>
                                    <div className="flex justify-between mb-2">
                                        <p className="text-sm font-black text-slate-800">"{log.query}"</p>
                                        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${log.status === 'high_confidence' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                                            {log.confidenceScore}% Score
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-slate-500 mb-2">Assigned to: <span className="font-bold text-slate-700">{log.selectedName}</span></p>
                                    
                                    <div className="pt-2 border-t border-slate-200">
                                        <p className="text-[8px] font-black text-slate-400 uppercase mb-1">Rejection Candidates</p>
                                        <div className="flex flex-wrap gap-1">
                                            {log.alternatives.map((alt, i) => (
                                                <span key={i} className="text-[8px] bg-white border border-slate-200 px-1.5 py-0.5 rounded font-bold text-slate-500">
                                                    {alt.name} ({alt.score}%)
                                                </span>
                                            ))}
                                            {log.alternatives.length === 0 && <span className="text-[8px] italic text-slate-400">None</span>}
                                        </div>
                                    </div>
                                </div>
                            ))}
                            {catalogLogs.length === 0 && <p className="text-center text-xs text-slate-400 py-10">No search activity logged yet.</p>}
                        </div>
                    </div>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

// Sub-component for individual messages
const MessageCard = ({ msg, expandedId, onExpand, isSent }: any) => {
    return (
        <div onClick={() => onExpand(msg)} className={`bg-white p-4 rounded-xl shadow-sm border cursor-pointer hover:shadow-md transition-all ${!isSent && !msg.isRead ? 'border-l-4 border-l-primary-500' : 'border-gray-100'}`}>
            <div className="flex justify-between mb-1">
                <div className="flex items-center gap-2">
                    {msg.type === 'system_update' && <i className="fas fa-bullhorn text-[10px] text-primary-500"></i>}
                    {msg.type === 'support_ticket' && <i className="fas fa-ticket-alt text-[10px] text-blue-500"></i>}
                    <h4 className={`text-sm font-bold ${!isSent && !msg.isRead ? 'text-gray-900' : 'text-gray-600'}`}>{msg.subject}</h4>
                </div>
                <span className="text-[9px] text-gray-400 whitespace-nowrap ml-2">{new Date(msg.timestamp).toLocaleDateString()}</span>
            </div>
            <div className={`text-xs text-gray-500 overflow-hidden transition-all duration-300 ${expandedId === msg.id ? 'max-h-96 opacity-100 mt-2' : 'max-h-10 opacity-80 line-clamp-1'}`}>
                {msg.content}
                {expandedId === msg.id && msg.sender !== 'system' && msg.userEmail && !isSent && (
                    <div className="mt-3 pt-3 border-t border-gray-100 text-[10px] text-gray-400">
                        Sender: {msg.userEmail}
                    </div>
                )}
                {isSent && expandedId === msg.id && (
                    <div className="mt-3 pt-3 border-t border-gray-100 text-[9px] text-gray-400 font-bold uppercase flex items-center gap-2">
                        <i className="fas fa-check-double text-blue-400"></i> Delivered to Support
                    </div>
                )}
            </div>
        </div>
    );
};

const TabButton = ({ id, label, icon, active, onClick }: any) => (
    <button onClick={() => onClick(id)} className={`flex-1 min-w-[80px] py-4 text-xs font-bold border-b-2 transition-colors flex flex-col items-center gap-1 ${active === id ? 'border-primary-600 text-primary-700 bg-primary-50' : 'border-transparent text-gray-500 hover:bg-gray-50'}`}>
        <i className={`fas ${icon} text-sm`}></i>
        {label}
    </button>
);