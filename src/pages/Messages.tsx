import React, { useState, useEffect, useContext, useRef } from 'react';
import { db } from '@infra/db';
import { AuthContext } from '@ui/contexts/AuthContext';
import { Message } from '@core/domain/types';
import { Toast } from '../components/Toast';
import { catalogDiagnostics, CatalogLog } from '@core/shared/diagnostics';

interface MessagesProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Messages: React.FC<MessagesProps> = ({ isOpen, onClose }) => {
  const { user } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState<'chat' | 'broadcast' | 'diagnostics'>('chat');
  
  // Admin Chat State
  const [conversations, setConversations] = useState<{ userId: string, email: string, lastMsg: Message, unread: number }[]>([]);
  const [selectedChatUserId, setSelectedChatUserId] = useState<string | null>(null);
  
  // Common Chat State
  const [chatHistory, setChatHistory] = useState<Message[]>([]);
  const [broadcasts, setBroadcasts] = useState<Message[]>([]);
  const [chatInput, setChatInput] = useState('');
  
  // Broadcast State
  const [broadcastSubject, setBroadcastSubject] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  
  // Admin Diagnostics
  const [catalogLogs, setCatalogLogs] = useState<CatalogLog[]>([]);
  
  const [isSending, setIsSending] = useState(false);
  const [toast, setToast] = useState<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const isAdmin = user?.role === 'developer';

  // Load Initial Data
  useEffect(() => {
    if (user && isOpen) {
        refreshData();
        const unsub = db.subscribe(refreshData);
        
        // Diagnostic sub
        if (isAdmin) {
            setCatalogLogs(catalogDiagnostics.getLogs());
            const unsubDiag = catalogDiagnostics.subscribe(() => setCatalogLogs(catalogDiagnostics.getLogs()));
            return () => { unsub(); unsubDiag(); };
        }
        return unsub;
    }
  }, [user, isOpen, isAdmin, selectedChatUserId]);

  // Auto-scroll to bottom of chat
  useEffect(() => {
      if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
  }, [chatHistory]);

  const refreshData = () => {
      if (!user) return;

      const allMsgs = isAdmin ? db.getAllMessagesRaw() : db.getUserMessages(user.id);
      
      // Separate Broadcasts
      const broadcastList = allMsgs.filter(m => m.recipientGroup === 'all')
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setBroadcasts(broadcastList);

      if (isAdmin) {
          // ADMIN: Group messages into conversations
          const convMap = new Map<string, { userId: string, email: string, lastMsg: Message, unread: number }>();
          
          allMsgs.filter(m => m.recipientGroup !== 'all').forEach(msg => {
              // The conversation ID is the User's ID.
              // If Admin sent it, userId is recipient. If User sent it, userId is sender.
              // In our DB logic, userId on the message object is the Non-Admin User's ID.
              const uid = msg.userId || 'unknown'; 
              const email = msg.userEmail || 'User';

              if (!convMap.has(uid)) {
                  convMap.set(uid, { userId: uid, email, lastMsg: msg, unread: 0 });
              }
              
              const conv = convMap.get(uid)!;
              if (new Date(msg.timestamp) > new Date(conv.lastMsg.timestamp)) {
                  conv.lastMsg = msg;
              }
              if (!msg.isRead && msg.sender === 'user') {
                  conv.unread++;
              }
          });

          setConversations(Array.from(convMap.values()).sort((a, b) => new Date(b.lastMsg.timestamp).getTime() - new Date(a.lastMsg.timestamp).getTime()));

          // If a chat is selected, filter its history
          if (selectedChatUserId) {
              const history = allMsgs.filter(m => m.userId === selectedChatUserId && m.recipientGroup !== 'all')
                  .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
              setChatHistory(history);
              
              // Mark unread as read
              history.forEach(m => {
                  if (!m.isRead && m.sender === 'user') db.markMessageRead(m.id);
              });
          }

      } else {
          // USER: Just show thread with Admin
          // Filter out broadcasts from the chat view
          const history = allMsgs.filter(m => m.recipientGroup !== 'all')
              .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
          setChatHistory(history);
      }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!chatInput.trim() || !user) return;
      
      setIsSending(true);
      try {
          if (isAdmin) {
              if (!selectedChatUserId) return;
              await db.sendDirectMessage(selectedChatUserId, chatInput, 'admin', 'Support');
          } else {
              await db.sendDirectMessage(user.id, chatInput, 'user', user.email);
          }
          setChatInput('');
      } catch (err) {
          setToast({ msg: 'Failed to send', type: 'error' });
      } finally {
          setIsSending(false);
      }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!broadcastSubject || !broadcastBody) return;
      
      setIsSending(true);
      try {
          await db.sendBroadcastMessage(broadcastSubject, broadcastBody);
          setToast({ msg: 'Global Broadcast Sent Successfully', type: 'success' });
          setBroadcastSubject('');
          setBroadcastBody('');
      } catch (err) {
          setToast({ msg: 'Broadcast Failed', type: 'error' });
      } finally {
          setIsSending(false);
      }
  };

  return (
    <div className={`fixed inset-0 z-[60] overflow-hidden ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className={`absolute inset-0 bg-gray-900/60 backdrop-blur-sm transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0'}`} onClick={onClose} />
      
      {/* Container: Wider for Admin to accommodate side-by-side view */}
      <div className={`absolute inset-y-0 right-0 w-full ${isAdmin ? 'max-w-4xl' : 'max-w-md'} bg-white shadow-2xl transform transition-transform duration-300 flex flex-col ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        
        {/* Header */}
        <div className={`px-6 py-4 text-white flex justify-between items-center ${isAdmin ? 'bg-gray-900' : 'bg-primary-600'}`}>
           <div className="flex items-center gap-3">
             <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-lg">
                 <i className={`fas ${isAdmin ? 'fa-user-astronaut' : 'fa-headset'}`}></i>
             </div>
             <div>
                <h2 className="text-lg font-bold">{isAdmin ? 'Mission Control' : 'Support Chat'}</h2>
                <p className="text-[10px] opacity-70 uppercase tracking-widest font-black">{isAdmin ? 'Secure Uplink' : 'Live Assistance'}</p>
             </div>
           </div>
           <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"><i className="fas fa-times"></i></button>
        </div>

        {/* Tab Nav (Simplified) */}
        <div className="flex border-b border-gray-100 bg-white">
            <button onClick={() => setActiveTab('chat')} className={`flex-1 py-4 text-xs font-bold border-b-2 uppercase tracking-widest ${activeTab === 'chat' ? 'border-primary-600 text-primary-700 bg-primary-50' : 'border-transparent text-gray-400 hover:bg-gray-50'}`}>
                <i className="fas fa-comments mr-2"></i> {isAdmin ? 'Live Feeds' : 'Chat'}
            </button>
            <button onClick={() => setActiveTab('broadcast')} className={`flex-1 py-4 text-xs font-bold border-b-2 uppercase tracking-widest ${activeTab === 'broadcast' ? 'border-primary-600 text-primary-700 bg-primary-50' : 'border-transparent text-gray-400 hover:bg-gray-50'}`}>
                <i className="fas fa-bullhorn mr-2"></i> Broadcasts {broadcasts.length > 0 && !isAdmin && <span className="bg-red-500 text-white rounded-full px-1.5 py-0.5 text-[8px] ml-1">{broadcasts.length}</span>}
            </button>
            {isAdmin && (
                <button onClick={() => setActiveTab('diagnostics')} className={`flex-1 py-4 text-xs font-bold border-b-2 uppercase tracking-widest ${activeTab === 'diagnostics' ? 'border-primary-600 text-primary-700 bg-primary-50' : 'border-transparent text-gray-400 hover:bg-gray-50'}`}>
                    <i className="fas fa-bug mr-2"></i> Debug
                </button>
            )}
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-hidden flex bg-gray-50">
            
            {/* ADMIN SPLIT VIEW: User List */}
            {isAdmin && activeTab === 'chat' && (
                <div className={`w-80 border-r border-gray-200 bg-white flex flex-col ${selectedChatUserId ? 'hidden md:flex' : 'flex-1'}`}>
                    <div className="p-4 border-b border-gray-100 bg-gray-50/50">
                        <input placeholder="Search users..." className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2 text-xs font-bold outline-none focus:border-primary-500" />
                    </div>
                    <div className="flex-1 overflow-y-auto">
                        {conversations.map(conv => (
                            <button 
                                key={conv.userId} 
                                onClick={() => setSelectedChatUserId(conv.userId)}
                                className={`w-full text-left p-4 border-b border-gray-50 hover:bg-gray-50 transition-colors flex gap-3 group ${selectedChatUserId === conv.userId ? 'bg-primary-50' : ''}`}
                            >
                                <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center font-black text-slate-500 uppercase text-sm shrink-0">
                                    {conv.email.charAt(0)}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-center mb-1">
                                        <span className={`font-bold text-xs truncate ${selectedChatUserId === conv.userId ? 'text-primary-900' : 'text-gray-800'}`}>{conv.email}</span>
                                        <span className="text-[9px] text-gray-400">{new Date(conv.lastMsg.timestamp).toLocaleDateString()}</span>
                                    </div>
                                    <p className={`text-[10px] truncate ${conv.unread > 0 ? 'font-black text-gray-900' : 'text-gray-500'}`}>
                                        {conv.lastMsg.sender === 'admin' ? <i className="fas fa-reply mr-1 text-gray-300"></i> : null}
                                        {conv.lastMsg.content}
                                    </p>
                                </div>
                                {conv.unread > 0 && <div className="w-2 h-2 rounded-full bg-primary-500 mt-2"></div>}
                            </button>
                        ))}
                        {conversations.length === 0 && <div className="p-8 text-center text-gray-400 text-xs">No active threads</div>}
                    </div>
                </div>
            )}

            {/* CHAT WINDOW (Used by Admin Right Side AND User Main View) */}
            {(activeTab === 'chat') && (
                <div className={`flex-1 flex flex-col bg-[#e5ddd5] relative ${isAdmin && !selectedChatUserId ? 'hidden md:flex items-center justify-center' : ''}`}>
                    
                    {/* Admin: Empty State Placeholder */}
                    {isAdmin && !selectedChatUserId ? (
                        <div className="text-center opacity-40">
                            <i className="fas fa-comments text-6xl mb-4 text-slate-400"></i>
                            <p className="font-bold text-slate-500">Select a conversation</p>
                        </div>
                    ) : (
                        <>
                            {/* Chat Header (Mobile Admin Back Button) */}
                            {isAdmin && (
                                <div className="md:hidden bg-white border-b border-gray-200 p-2 flex items-center gap-2">
                                    <button onClick={() => setSelectedChatUserId(null)} className="p-2 hover:bg-gray-100 rounded-full"><i className="fas fa-arrow-left"></i></button>
                                    <span className="font-bold text-xs text-gray-800">
                                        {conversations.find(c => c.userId === selectedChatUserId)?.email || 'Chat'}
                                    </span>
                                </div>
                            )}

                            {/* Messages Area */}
                            <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-hide" ref={scrollRef}>
                                <div className="text-center py-4">
                                    <span className="bg-white/50 px-3 py-1 rounded-full text-[9px] font-bold text-gray-500 uppercase shadow-sm">
                                        Messages are secured
                                    </span>
                                </div>
                                
                                {chatHistory.map(msg => {
                                    const isMe = isAdmin ? msg.sender === 'admin' : msg.sender === 'user';
                                    return (
                                        <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                                            <div className={`max-w-[80%] rounded-xl px-4 py-2 shadow-sm text-sm relative group ${isMe ? 'bg-[#d9fdd3] text-gray-900 rounded-tr-none' : 'bg-white text-gray-900 rounded-tl-none'}`}>
                                                <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                                                <div className={`text-[9px] text-right mt-1 opacity-60 flex items-center justify-end gap-1 ${isMe ? 'text-green-900' : 'text-gray-500'}`}>
                                                    {new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                                    {isMe && <i className={`fas fa-check-double ${msg.isRead ? 'text-blue-500' : 'text-gray-400'}`}></i>}
                                                </div>
                                                <div className={`absolute top-0 w-3 h-3 ${isMe ? '-right-2 bg-[#d9fdd3]' : '-left-2 bg-white'} [clip-path:polygon(0_0,100%_0,100%_100%)] ${isMe ? 'rotate-90' : 'rotate-0'} `}></div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Input Area */}
                            <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-gray-200 flex gap-3 items-end">
                                <button type="button" className="p-3 text-gray-400 hover:text-gray-600 transition-colors"><i className="fas fa-paperclip"></i></button>
                                <textarea 
                                    rows={1}
                                    className="flex-1 bg-gray-100 border-none rounded-2xl px-4 py-3 text-sm font-medium focus:ring-0 resize-none outline-none max-h-32" 
                                    placeholder="Type a message..."
                                    value={chatInput}
                                    onChange={e => setChatInput(e.target.value)}
                                    onKeyDown={e => {
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            handleSendMessage(e);
                                        }
                                    }}
                                ></textarea>
                                <button 
                                    type="submit" 
                                    disabled={!chatInput.trim() || isSending} 
                                    className="p-3 bg-primary-600 text-white rounded-full hover:bg-primary-700 transition-colors disabled:opacity-50 shadow-md w-12 h-12 flex items-center justify-center"
                                >
                                    {isSending ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-paper-plane"></i>}
                                </button>
                            </form>
                        </>
                    )}
                </div>
            )}

            {/* BROADCAST TAB */}
            {activeTab === 'broadcast' && (
                <div className="flex-1 bg-white p-6 overflow-y-auto">
                    {isAdmin ? (
                        // Admin Broadcast Form
                        <div className="max-w-xl mx-auto space-y-8">
                            <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100 text-center">
                                <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4 text-blue-500 shadow-sm"><i className="fas fa-bullhorn text-2xl"></i></div>
                                <h3 className="font-black text-blue-900">System Broadcast</h3>
                                <p className="text-xs text-blue-700 mt-1">Send an announcement to ALL users.</p>
                            </div>
                            
                            <form onSubmit={handleSendBroadcast} className="space-y-6">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-2 uppercase">Subject Line</label>
                                    <input 
                                        value={broadcastSubject}
                                        onChange={e => setBroadcastSubject(e.target.value)}
                                        className="w-full bg-white border border-gray-200 p-4 rounded-xl text-gray-900 focus:border-blue-500 outline-none shadow-sm" 
                                        placeholder="e.g. System Maintenance Update"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-2 uppercase">Message Body</label>
                                    <textarea 
                                        value={broadcastBody}
                                        onChange={e => setBroadcastBody(e.target.value)}
                                        className="w-full bg-white border border-gray-200 p-4 rounded-xl text-gray-900 focus:border-blue-500 outline-none h-32 shadow-sm" 
                                        placeholder="Enter message to all users..."
                                    ></textarea>
                                </div>
                                <button disabled={isSending || !broadcastSubject || !broadcastBody} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-xl uppercase tracking-widest text-xs transition-colors disabled:opacity-50 shadow-md">
                                    {isSending ? 'Transmitting...' : 'Send to All Users'}
                                </button>
                            </form>
                            
                            <div className="mt-8 pt-8 border-t border-gray-100">
                                <h4 className="font-bold text-gray-900 mb-4">Recent Broadcasts</h4>
                                <div className="space-y-4">
                                    {broadcasts.length === 0 && <p className="text-sm text-gray-500 text-center">No recent broadcasts</p>}
                                    {broadcasts.map(msg => (
                                        <div key={msg.id} className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                                            <div className="flex justify-between items-start mb-2">
                                                <h5 className="font-bold text-sm text-gray-900">{msg.subject}</h5>
                                                <span className="text-[10px] text-gray-500">{new Date(msg.timestamp).toLocaleDateString()}</span>
                                            </div>
                                            <p className="text-xs text-gray-600 line-clamp-2">{msg.content}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    ) : (
                        // User Broadcast List
                        <div className="space-y-4 max-w-2xl mx-auto">
                            {broadcasts.length === 0 && (
                                <div className="text-center py-20 opacity-50">
                                    <i className="fas fa-satellite-dish text-4xl mb-4 text-gray-300"></i>
                                    <p className="font-bold text-gray-400">No announcements yet</p>
                                </div>
                            )}
                            {broadcasts.map(msg => (
                                <div key={msg.id} className="bg-white border border-gray-100 p-6 rounded-2xl shadow-sm hover:shadow-md transition-all relative overflow-hidden">
                                    <div className="absolute top-0 left-0 w-1 h-full bg-primary-500"></div>
                                    <div className="flex justify-between items-start mb-2">
                                        <h4 className="font-black text-gray-900">{msg.subject}</h4>
                                        <span className="text-[10px] font-bold text-gray-400 bg-gray-50 px-2 py-1 rounded">{new Date(msg.timestamp).toLocaleDateString()}</span>
                                    </div>
                                    <p className="text-sm text-gray-600 leading-relaxed">{msg.content}</p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* DIAGNOSTICS TAB (Admin Only) */}
            {activeTab === 'diagnostics' && isAdmin && (
                <div className="flex-1 bg-white p-6 overflow-y-auto">
                    {/* ... Existing Diagnostics UI ... */}
                    <div className="space-y-4">
                        {catalogLogs.map(log => (
                            <div key={log.id} className="p-4 bg-slate-50 rounded-xl border border-slate-100 relative">
                                <div className="flex justify-between mb-2">
                                    <p className="text-sm font-black text-slate-800">"{log.query}"</p>
                                    <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${log.status === 'high_confidence' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                                        {log.confidenceScore}%
                                    </span>
                                </div>
                                <p className="text-[10px] text-slate-500">Matches: <span className="font-bold">{log.selectedName}</span></p>
                            </div>
                        ))}
                    </div>
                </div>
            )}

        </div>
      </div>
    </div>
  );
};