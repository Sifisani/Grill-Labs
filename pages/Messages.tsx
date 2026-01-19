
import React, { useState, useEffect, useContext, useMemo } from 'react';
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
  const [activeTab, setActiveTab] = useState<'inbox' | 'support' | 'tickets' | 'broadcast' | 'analytics' | 'diagnostics'>('inbox');
  const [messages, setMessages] = useState<Message[]>([]);
  const [adminTickets, setAdminTickets] = useState<Message[]>([]);
  const [catalogLogs, setCatalogLogs] = useState<CatalogLog[]>([]);
  const [expandedMsgId, setExpandedMsgId] = useState<string | null>(null);
  const [toast, setToast] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const isAdmin = user?.role === 'developer';

  useEffect(() => {
    if (user && isOpen) {
      refreshMessages();
      setCatalogLogs(catalogDiagnostics.getLogs());
      const unsubDiag = catalogDiagnostics.subscribe(() => setCatalogLogs(catalogDiagnostics.getLogs()));
      return unsubDiag;
    }
  }, [user, isOpen, isAdmin]);

  const refreshMessages = () => {
    if (user) {
      const inbox = db.getUserMessages(user.id);
      setMessages(inbox);
      if (isAdmin) setAdminTickets(db.getAllSupportTickets());
    }
  };

  const handleExpand = (msg: Message) => {
    setExpandedMsgId(prev => prev === msg.id ? null : msg.id);
    if (!msg.isRead) db.markMessageRead(msg.id);
  };

  return (
    <div className={`fixed inset-0 z-[60] overflow-hidden ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}>
      <div className={`absolute inset-0 bg-gray-900/50 backdrop-blur-sm transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0'}`} onClick={onClose} />
      <div className={`absolute inset-y-0 right-0 max-w-md w-full bg-white shadow-2xl transform transition-transform duration-300 flex flex-col ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        
        <div className={`px-6 py-5 text-white flex justify-between items-start ${isAdmin ? 'bg-gray-900' : 'bg-primary-600'}`}>
           <div className="flex-1">
             <h2 className="text-xl font-bold">{isAdmin ? 'Enterprise Control' : 'Support Center'}</h2>
           </div>
           <button onClick={onClose} className="text-white/80 hover:text-white"><i className="fas fa-times"></i></button>
        </div>

        <div className="flex border-b border-gray-100 bg-white overflow-x-auto scrollbar-hide">
            {isAdmin ? (
                <>
                    <TabButton id="inbox" label="System" icon="fa-inbox" active={activeTab} onClick={setActiveTab} />
                    <TabButton id="tickets" label="Tickets" icon="fa-ticket-alt" active={activeTab} onClick={setActiveTab} />
                    <TabButton id="diagnostics" label="Image Debug" icon="fa-flask" active={activeTab} onClick={setActiveTab} />
                    <TabButton id="broadcast" label="Broadcast" icon="fa-bullhorn" active={activeTab} onClick={setActiveTab} />
                </>
            ) : (
                <>
                    <TabButton id="inbox" label="Inbox" icon="fa-inbox" active={activeTab} onClick={setActiveTab} />
                    <TabButton id="support" label="Chat Support" icon="fa-comments" active={activeTab} onClick={setActiveTab} />
                </>
            )}
        </div>

        <div className="flex-1 overflow-y-auto bg-gray-50 p-4">
            {activeTab === 'inbox' && (
                <div className="space-y-3">
                    {messages.map(msg => <MessageCard key={msg.id} msg={msg} isExpanded={expandedMsgId === msg.id} onToggle={() => handleExpand(msg)} />)}
                </div>
            )}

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

const TabButton = ({ id, label, icon, active, onClick }: any) => (
    <button onClick={() => onClick(id)} className={`flex-1 min-w-[80px] py-4 text-xs font-bold border-b-2 transition-colors flex flex-col items-center gap-1 ${active === id ? 'border-primary-600 text-primary-700 bg-primary-50' : 'border-transparent text-gray-500 hover:bg-gray-50'}`}>
        <i className={`fas ${icon} text-sm`}></i>
        {label}
    </button>
);

const MessageCard = ({ msg, isExpanded, onToggle }: any) => (
    <div onClick={onToggle} className={`bg-white p-4 rounded-xl shadow-sm border cursor-pointer hover:shadow-md transition-all ${!msg.isRead ? 'border-l-4 border-l-primary-500' : ''}`}>
        <div className="flex justify-between mb-1">
            <h4 className="text-sm font-bold text-gray-900">{msg.subject}</h4>
            <span className="text-[9px] text-gray-400">{new Date(msg.timestamp).toLocaleDateString()}</span>
        </div>
        <p className={`text-xs text-gray-500 ${isExpanded ? '' : 'line-clamp-1'}`}>{msg.content}</p>
    </div>
);
