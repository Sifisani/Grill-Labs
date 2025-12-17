
import React, { useState, useEffect, useContext, useMemo } from 'react';
import { db } from '../services/db';
import { AuthContext } from '../services/AuthContext';
import { Message } from '../types';
import { Toast } from '../components/Toast';

interface MessagesProps {
  isOpen: boolean;
  onClose: () => void;
}

const TEMPLATES = [
    { id: 'tech_issue', label: 'Technical Issue', subject: 'App Not Working: [Feature Name]', content: 'I am experiencing an issue with...' },
    { id: 'billing', label: 'Billing Question', subject: 'Question about Invoice', content: 'I would like to enquire about...' },
    { id: 'feature', label: 'Feature Request', subject: 'Suggestion: New Feature', content: 'It would be great if the app could...' },
];

const BROADCAST_TEMPLATES = [
    { id: 'maint', label: 'Maintenance Alert', subject: 'System Maintenance Scheduled', content: 'We will be performing maintenance on [Date] at [Time]. The system will be offline for approx 30 mins.' },
    { id: 'promo', label: 'New Feature Promo', subject: 'New Feature Available: [Name]', content: 'We are excited to announce a new feature that will help you manage your butchery better...' },
];

export const Messages: React.FC<MessagesProps> = ({ isOpen, onClose }) => {
  const { user } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState<'inbox' | 'support' | 'tickets' | 'broadcast' | 'analytics'>('inbox');
  const [messages, setMessages] = useState<Message[]>([]); // Inbox messages (System/Admin -> User)
  const [sentMessages, setSentMessages] = useState<Message[]>([]); // Messages User -> System
  const [adminTickets, setAdminTickets] = useState<Message[]>([]); // Admin View: All User -> System
  
  const [expandedMsgId, setExpandedMsgId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string, type: 'success' } | null>(null);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'unread' | 'alert'>('all');

  // Support Form
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Admin Reply State
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [replyContent, setReplyContent] = useState('');

  // Broadcast Form
  const [broadcastTarget, setBroadcastTarget] = useState<'all' | 'owners' | 'managers' | 'cashiers'>('all');
  const [scheduleDate, setScheduleDate] = useState('');
  const [analyticsData, setAnalyticsData] = useState<any>(null);

  const isAdmin = user?.role === 'owner';

  useEffect(() => {
    if (user && isOpen) {
      refreshMessages();
      if (activeTab === 'tickets' && !isAdmin) setActiveTab('inbox');
    }
  }, [user, isOpen, isAdmin]);

  const refreshMessages = () => {
    if (user) {
      // 1. Fetch Inbox (Received)
      const inbox = db.getUserMessages(user.id);
      setMessages(inbox);

      // 2. Fetch Sent History (User -> System) - We filter specifically for messages sent BY the user
      // Note: db.getUserMessages might return mixed, so we refine logic based on DB implementation
      // Assuming db.getUserMessages returns items where userId matches. 
      // We need to fetch items where sender === 'user' and userId === current.
      // In current mock DB, getUserMessages returns everything related to user.
      const sent = inbox.filter(m => m.sender === 'user');
      setSentMessages(sent);
      
      // 3. Admin: Fetch All Tickets
      if (isAdmin) {
          setAdminTickets(db.getAllSupportTickets());
          setAnalyticsData(db.getMessageAnalytics());
      }
    }
  };

  const handleExpand = (msg: Message) => {
    setExpandedMsgId(prev => prev === msg.id ? null : msg.id);
    if (!msg.isRead && (msg.sender === 'system' || msg.sender === 'admin')) {
        markAsRead(msg.id);
    }
  };

  const markAsRead = (id: string) => {
      db.markMessageRead(id);
      setMessages(prev => prev.map(m => m.id === id ? { ...m, isRead: true } : m));
  };

  const applyTemplate = (tmplId: string, isBroadcast = false) => {
      const list = isBroadcast ? BROADCAST_TEMPLATES : TEMPLATES;
      const tmpl = list.find(t => t.id === tmplId);
      if (tmpl) {
          setSubject(tmpl.subject);
          setContent(tmpl.content);
      }
  };

  const handleSendSupport = (e: React.FormEvent) => {
      e.preventDefault();
      if (!user) return;
      
      setIsSending(true);
      setTimeout(() => {
          db.sendSupportMessage(user, subject, content);
          setToast({ msg: 'Ticket created!', type: 'success' });
          setSubject('');
          setContent('');
          setIsSending(false);
          refreshMessages();
      }, 1000);
  };

  const handleAdminReply = (e: React.FormEvent) => {
      e.preventDefault();
      if (!user || !isAdmin || !replyingTo) return;

      setIsSending(true);
      setTimeout(() => {
          db.replyToTicket(replyingTo, replyContent);
          setToast({ msg: 'Reply sent.', type: 'success' });
          setReplyContent('');
          setReplyingTo(null);
          setIsSending(false);
          refreshMessages();
      }, 800);
  };

  const handleBroadcast = (e: React.FormEvent) => {
      e.preventDefault();
      if (!user || !isAdmin) return;

      setIsSending(true);
      setTimeout(() => {
          const result = db.broadcastMessage(
              user, 
              subject, 
              content, 
              broadcastTarget, 
              scheduleDate || undefined
          );
          
          setToast({ msg: `Queued for ${result.recipientCount} users.`, type: 'success' });
          setSubject('');
          setContent('');
          setScheduleDate('');
          setIsSending(false);
          refreshMessages();
      }, 1500);
  };

  // --- Filtering Logic ---
  
  const filterMessages = (list: Message[]) => {
      return list.filter(m => {
          const matchesSearch = 
            m.subject.toLowerCase().includes(searchQuery.toLowerCase()) || 
            m.content.toLowerCase().includes(searchQuery.toLowerCase());
          
          const matchesType = 
            filterType === 'all' ? true : 
            filterType === 'unread' ? !m.isRead :
            filterType === 'alert' ? m.type === 'alert' || m.type === 'broadcast' : true;

          return matchesSearch && matchesType;
      });
  };

  const inboxDisplay = useMemo(() => {
      // Show System Updates, Admin Replies, Broadcasts
      const incoming = messages.filter(m => m.sender === 'system' || m.sender === 'admin');
      return filterMessages(incoming);
  }, [messages, searchQuery, filterType]);

  // Unified Conversation View Logic
  const conversationDisplay = useMemo(() => {
      // 1. User Sent Tickets
      const sent = messages.filter(m => m.sender === 'user');
      // 2. Admin Replies to this user (type support_ticket, sender admin)
      const receivedReplies = messages.filter(m => m.sender === 'admin' && m.type === 'support_ticket');
      // 3. System Auto-Replies
      const systemReplies = messages.filter(m => m.sender === 'system' && m.type === 'support_ticket');

      const all = [...sent, ...receivedReplies, ...systemReplies];
      // Sort by Time
      return all.sort((a,b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }, [messages]);

  const adminTicketsDisplay = useMemo(() => {
      return filterMessages(adminTickets);
  }, [adminTickets, searchQuery, filterType]);

  const unreadCount = messages.filter(m => !m.isRead && (m.sender === 'system' || m.sender === 'admin')).length;

  const getIcon = (type: string) => {
      switch(type) {
          case 'alert': return 'fa-exclamation-triangle text-red-500 bg-red-100';
          case 'promotion': return 'fa-tag text-green-500 bg-green-100';
          case 'system_update': return 'fa-bolt text-blue-500 bg-blue-100';
          case 'broadcast': return 'fa-bullhorn text-purple-500 bg-purple-100';
          case 'support_ticket': return 'fa-life-ring text-orange-500 bg-orange-100';
          default: return 'fa-envelope text-gray-500 bg-gray-100';
      }
  };

  return (
    <div className={`fixed inset-0 z-[60] overflow-hidden ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}>
      {/* Backdrop */}
      <div 
        className={`absolute inset-0 bg-gray-900/50 backdrop-blur-sm transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0'}`} 
        onClick={onClose}
      />

      {/* Sliding Panel */}
      <div className={`absolute inset-y-0 right-0 max-w-md w-full bg-white shadow-2xl transform transition-transform duration-300 ease-out flex flex-col ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        
        {/* Header */}
        <div className={`px-6 py-5 text-white flex justify-between items-start shadow-md z-10 ${isAdmin ? 'bg-gray-900' : 'bg-gradient-to-r from-primary-600 to-primary-500'}`}>
           <div className="flex-1">
             <h2 className="text-xl font-bold flex items-center gap-2">
               {isAdmin ? <><i className="fas fa-headset"></i> Help Desk Control</> : <><i className="fas fa-comments"></i> Support Center</>}
             </h2>
             <p className={`text-xs mt-1 opacity-90 leading-tight ${isAdmin ? 'text-gray-400' : 'text-primary-100'}`}>
                {isAdmin ? 'Manage user inquiries & broadcasts' : 'We typically reply within 2 hours.'}
             </p>
           </div>
           <button onClick={onClose} className="text-white/80 hover:text-white hover:bg-white/10 rounded-full w-8 h-8 flex items-center justify-center transition-colors -mr-2 -mt-1">
             <i className="fas fa-times text-lg"></i>
           </button>
        </div>

        {toast && (
             <div className="absolute top-24 left-4 right-4 z-50">
                <Toast message={toast.msg} type="success" onClose={() => setToast(null)} />
             </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-gray-100 bg-white overflow-x-auto scrollbar-hide">
            {isAdmin ? (
                <>
                    <TabButton id="inbox" label="System" icon="fa-inbox" active={activeTab} onClick={setActiveTab} />
                    <TabButton id="tickets" label="Tickets" icon="fa-ticket-alt" active={activeTab} onClick={setActiveTab} badge={adminTickets.length} />
                    <TabButton id="broadcast" label="Broadcast" icon="fa-bullhorn" active={activeTab} onClick={setActiveTab} />
                    <TabButton id="analytics" label="Stats" icon="fa-chart-pie" active={activeTab} onClick={setActiveTab} />
                </>
            ) : (
                <>
                    <TabButton id="inbox" label="Inbox" icon="fa-inbox" active={activeTab} onClick={setActiveTab} badge={unreadCount} />
                    <TabButton id="support" label="Chat Support" icon="fa-comments" active={activeTab} onClick={setActiveTab} />
                </>
            )}
        </div>

        {/* Search & Filter Bar (Only for List Views) */}
        {(activeTab === 'inbox' || activeTab === 'tickets') && (
            <div className="p-3 bg-gray-50 border-b border-gray-200 flex flex-col gap-2">
                <div className="relative">
                    <input 
                        type="text" 
                        placeholder="Search messages..." 
                        className="w-full pl-8 pr-4 py-2 bg-white border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                    />
                    <i className="fas fa-search absolute left-3 top-2.5 text-gray-400 text-xs"></i>
                </div>
                <div className="flex gap-2">
                    <FilterChip label="All" active={filterType === 'all'} onClick={() => setFilterType('all')} />
                    <FilterChip label="Unread" active={filterType === 'unread'} onClick={() => setFilterType('unread')} />
                    <FilterChip label="Alerts" active={filterType === 'alert'} onClick={() => setFilterType('alert')} />
                </div>
            </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto bg-gray-50 custom-scrollbar relative flex flex-col">
            
            {/* INBOX TAB */}
            {activeTab === 'inbox' && (
                <div className="p-4 space-y-3">
                    {inboxDisplay.length === 0 ? (
                        <EmptyState icon="fa-inbox" message="No new messages found" />
                    ) : (
                        inboxDisplay.map((msg, idx) => (
                            <MessageCard 
                                key={msg.id} 
                                msg={msg} 
                                isExpanded={expandedMsgId === msg.id} 
                                onToggle={() => handleExpand(msg)} 
                                idx={idx} 
                            />
                        ))
                    )}
                </div>
            )}

            {/* SUPPORT CHAT TAB (Unified) */}
            {activeTab === 'support' && !isAdmin && (
                <div className="flex flex-col h-full">
                    {/* Chat Area */}
                    <div className="flex-1 p-4 space-y-4 overflow-y-auto">
                        <div className="text-center text-xs text-gray-400 my-4">
                            <span>Today</span>
                        </div>
                        
                        {/* Intro Bubble */}
                        <div className="flex gap-3">
                            <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                                <i className="fas fa-robot text-primary-600 text-xs"></i>
                            </div>
                            <div className="bg-white p-3 rounded-2xl rounded-tl-none shadow-sm border border-gray-100 max-w-[85%] text-sm text-gray-700">
                                <p>Hi {user?.firstName || 'there'}! 👋 How can we help you today?</p>
                            </div>
                        </div>

                        {conversationDisplay.map((msg, idx) => {
                            const isUser = msg.sender === 'user';
                            return (
                                <div key={msg.id} className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''} animate-[slideUp_0.2s]`}>
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${isUser ? 'bg-gray-200' : 'bg-primary-100'}`}>
                                        <i className={`fas ${isUser ? 'fa-user text-gray-600' : 'fa-headset text-primary-600'} text-xs`}></i>
                                    </div>
                                    <div className={`p-3 rounded-2xl shadow-sm max-w-[85%] text-sm ${
                                        isUser 
                                        ? 'bg-primary-600 text-white rounded-tr-none' 
                                        : 'bg-white border border-gray-100 text-gray-700 rounded-tl-none'
                                    }`}>
                                        <p className="whitespace-pre-wrap">{msg.content}</p>
                                        <div className={`text-[10px] mt-1 ${isUser ? 'text-primary-200 text-right' : 'text-gray-400'}`}>
                                            {new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Input Area */}
                    <div className="p-4 bg-white border-t border-gray-200">
                        {/* Templates Pill */}
                        <div className="flex gap-2 overflow-x-auto pb-3 scrollbar-hide">
                            {TEMPLATES.map(t => (
                                <button 
                                    key={t.id} 
                                    onClick={() => applyTemplate(t.id)}
                                    className="whitespace-nowrap px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded-full text-[10px] font-bold text-gray-600 border border-gray-200 transition-colors"
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>

                        <form onSubmit={handleSendSupport} className="space-y-2">
                            {subject && (
                                <div className="flex items-center justify-between bg-primary-50 px-3 py-2 rounded text-xs text-primary-800 mb-2">
                                    <span className="font-bold truncate max-w-[200px]">{subject}</span>
                                    <button type="button" onClick={() => {setSubject(''); setContent('')}} className="text-primary-500 hover:text-primary-700"><i className="fas fa-times"></i></button>
                                </div>
                            )}
                            <div className="relative">
                                <textarea 
                                    placeholder={subject ? "Add more details..." : "Describe your issue..."}
                                    className="w-full pl-4 pr-12 py-3 border border-gray-300 rounded-2xl text-sm focus:ring-2 focus:ring-primary-500 outline-none resize-none h-14 bg-gray-50 focus:bg-white transition-colors"
                                    value={content}
                                    onChange={e => {
                                        setContent(e.target.value);
                                        if(!subject) setSubject('General Inquiry'); // Default subject if typing direct
                                    }}
                                    required
                                    onKeyDown={(e) => {
                                        if(e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            handleSendSupport(e);
                                        }
                                    }}
                                />
                                <button 
                                    type="submit"
                                    disabled={!content.trim() || isSending}
                                    className="absolute right-2 top-2 w-10 h-10 bg-primary-600 rounded-full flex items-center justify-center text-white hover:bg-primary-700 disabled:opacity-50 disabled:bg-gray-400 transition-all shadow-md"
                                >
                                    {isSending ? <i className="fas fa-spinner fa-spin text-xs"></i> : <i className="fas fa-paper-plane text-xs"></i>}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ADMIN TICKETS TAB */}
            {activeTab === 'tickets' && isAdmin && (
                <div className="p-4 space-y-3">
                    {adminTicketsDisplay.length === 0 ? (
                        <EmptyState icon="fa-check-circle" message="All caught up! No pending tickets." />
                    ) : (
                        adminTicketsDisplay.map((msg, idx) => (
                            <div key={msg.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 animate-[slideUp_0.2s]" style={{ animationDelay: `${idx * 50}ms` }}>
                                <div className="flex justify-between items-start mb-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-100 to-orange-200 flex items-center justify-center text-orange-700 font-bold shadow-sm">
                                            {msg.userEmail ? msg.userEmail.charAt(0).toUpperCase() : 'U'}
                                        </div>
                                        <div>
                                            <div className="text-sm font-bold text-gray-900">{msg.userEmail || 'Unknown User'}</div>
                                            <div className="text-[10px] text-gray-500">{new Date(msg.timestamp).toLocaleString()}</div>
                                        </div>
                                    </div>
                                    <span className={`text-[10px] px-2 py-1 rounded-full font-bold uppercase ${msg.isRead ? 'bg-gray-100 text-gray-500' : 'bg-green-100 text-green-700'}`}>
                                        {msg.isRead ? 'Read' : 'New'}
                                    </span>
                                </div>
                                
                                <div className="bg-gray-50 p-3 rounded-lg text-sm text-gray-800 mb-3 border border-gray-100">
                                    <div className="font-bold text-xs text-gray-500 mb-1 uppercase tracking-wide">{msg.subject}</div>
                                    {msg.content}
                                </div>

                                <div className="flex gap-2">
                                    <button 
                                        onClick={() => setReplyingTo(msg)}
                                        className="flex-1 bg-gray-900 text-white px-3 py-2 rounded-lg text-xs font-bold hover:bg-gray-800 transition-colors flex items-center justify-center gap-2"
                                    >
                                        <i className="fas fa-reply"></i> Reply
                                    </button>
                                    <button 
                                        onClick={() => { db.markMessageRead(msg.id); refreshMessages(); setToast({msg: 'Marked as read', type: 'success'}) }}
                                        className="px-3 py-2 border border-gray-200 rounded-lg text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors"
                                        title="Mark Read / Archive"
                                    >
                                        <i className="fas fa-check"></i>
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* ADMIN BROADCAST TAB */}
            {activeTab === 'broadcast' && isAdmin && (
                <div className="p-4 space-y-4">
                     <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
                         <div className="flex items-center gap-2 mb-4">
                             <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-600">
                                 <i className="fas fa-bullhorn"></i>
                             </div>
                             <h3 className="font-bold text-gray-900">Create Broadcast</h3>
                         </div>
                         
                         <form onSubmit={handleBroadcast} className="space-y-4">
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase block mb-1.5">Target Audience</label>
                                <select 
                                    className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary-500"
                                    value={broadcastTarget}
                                    onChange={(e: any) => setBroadcastTarget(e.target.value)}
                                >
                                    <option value="all">All Users</option>
                                    <option value="owners">Business Owners</option>
                                    <option value="managers">Managers</option>
                                    <option value="cashiers">Cashiers</option>
                                </select>
                            </div>
                            
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase block mb-1.5">Load Template</label>
                                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                                    {BROADCAST_TEMPLATES.map(t => (
                                        <button 
                                            key={t.id}
                                            type="button"
                                            onClick={() => applyTemplate(t.id, true)}
                                            className="whitespace-nowrap px-3 py-1 bg-white border border-gray-200 hover:border-primary-300 rounded-full text-[10px] font-bold text-gray-600 hover:text-primary-600 transition-colors"
                                        >
                                            {t.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <input 
                                placeholder="Email Subject"
                                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary-500"
                                value={subject}
                                onChange={e => setSubject(e.target.value)}
                                required
                            />
                            <textarea 
                                placeholder="Message Content..."
                                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm h-24 outline-none resize-none focus:ring-2 focus:ring-primary-500"
                                value={content}
                                onChange={e => setContent(e.target.value)}
                                required
                            />

                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase block mb-1.5">Schedule (Optional)</label>
                                <input 
                                    type="datetime-local" 
                                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm outline-none text-gray-700"
                                    value={scheduleDate}
                                    onChange={e => setScheduleDate(e.target.value)}
                                />
                            </div>

                            <button 
                                type="submit" 
                                disabled={isSending}
                                className="w-full bg-gray-900 text-white py-3 rounded-xl text-sm font-bold shadow-lg hover:bg-gray-800 transition-colors disabled:opacity-50 flex justify-center items-center gap-2"
                            >
                                {isSending ? <><i className="fas fa-spinner fa-spin"></i> Processing...</> : <><i className="fas fa-paper-plane"></i> Send Broadcast</>}
                            </button>
                         </form>
                     </div>
                </div>
            )}

            {/* ANALYTICS TAB */}
            {activeTab === 'analytics' && isAdmin && analyticsData && (
                <div className="p-4 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <StatCard label="Total Sent" value={analyticsData.totalSent} />
                        <StatCard label="Scheduled" value={analyticsData.scheduledCount} color="text-blue-600" />
                        <StatCard label="Open Rate" value={`${analyticsData.openRate}%`} color="text-green-600" />
                        <StatCard label="Delivered" value="100%" color="text-purple-600" />
                    </div>
                    
                    <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm text-xs">
                        <p className="mb-3 font-bold uppercase text-gray-500 tracking-wider">System Health</p>
                        <div className="space-y-3">
                            <HealthRow label="SMTP Service" status="Operational" />
                            <HealthRow label="Socket Connection" status="Active" />
                            <HealthRow label="Auto-Responder" status="Enabled" />
                        </div>
                    </div>
                </div>
            )}

            {/* ADMIN REPLY MODAL (Inline) */}
            {replyingTo && (
                <div className="absolute inset-x-0 bottom-0 top-0 bg-white z-50 flex flex-col animate-[fadeIn_0.2s]">
                    <div className="px-4 py-3 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                        <h3 className="font-bold text-gray-800 text-sm">Reply to {replyingTo.userEmail}</h3>
                        <button onClick={() => setReplyingTo(null)} className="text-gray-400 hover:text-gray-600"><i className="fas fa-times"></i></button>
                    </div>
                    <div className="p-4 flex-1 flex flex-col">
                        <div className="bg-orange-50 p-4 rounded-xl text-sm text-gray-700 mb-4 border-l-4 border-orange-400 italic shadow-sm">
                            <i className="fas fa-quote-left text-orange-300 mr-2"></i>
                            {replyingTo.content}
                        </div>
                        <textarea 
                            className="flex-1 w-full border border-gray-200 rounded-xl p-4 text-sm focus:ring-2 focus:ring-gray-900 outline-none resize-none bg-gray-50 focus:bg-white transition-colors"
                            placeholder="Type your response..."
                            value={replyContent}
                            onChange={e => setReplyContent(e.target.value)}
                            autoFocus
                        />
                        <button 
                            onClick={handleAdminReply}
                            disabled={!replyContent.trim() || isSending}
                            className="w-full mt-4 bg-primary-600 text-white py-3 rounded-xl font-bold shadow-lg disabled:opacity-50 hover:bg-primary-700 transition-colors"
                        >
                            {isSending ? 'Sending...' : 'Send Reply'}
                        </button>
                    </div>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

// --- Sub-components for Cleaner Code ---

const TabButton = ({ id, label, icon, active, onClick, badge }: any) => (
    <button 
        onClick={() => onClick(id)}
        className={`flex-1 min-w-[80px] py-3 text-xs font-bold border-b-2 transition-colors flex flex-col items-center gap-1 ${active === id ? 'border-primary-600 text-primary-700 bg-primary-50/50' : 'border-transparent text-gray-500 hover:bg-gray-50'}`}
    >
        <div className="relative">
            <i className={`fas ${icon} text-sm mb-0.5`}></i>
            {badge > 0 && <span className="absolute -top-1.5 -right-2 bg-red-500 text-white text-[9px] h-3.5 min-w-[14px] px-0.5 flex items-center justify-center rounded-full border border-white">{badge}</span>}
        </div>
        {label}
    </button>
);

const FilterChip = ({ label, active, onClick }: any) => (
    <button 
        onClick={onClick}
        className={`px-3 py-1 rounded-full text-[10px] font-bold border transition-all ${active ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-500 border-gray-300 hover:border-gray-400'}`}
    >
        {label}
    </button>
);

const MessageCard = ({ msg, isExpanded, onToggle, idx }: any) => {
    const getIcon = (type: string) => {
        switch(type) {
            case 'alert': return 'fa-exclamation-triangle text-red-500 bg-red-100';
            case 'promotion': return 'fa-tag text-green-500 bg-green-100';
            case 'system_update': return 'fa-bolt text-blue-500 bg-blue-100';
            default: return 'fa-envelope text-gray-500 bg-gray-100';
        }
    };
    const iconClass = getIcon(msg.type);
    
    return (
        <div 
            onClick={onToggle}
            className={`bg-white p-4 rounded-xl shadow-sm border cursor-pointer hover:shadow-md transition-all ${!msg.isRead ? 'border-l-4 border-l-primary-500 border-gray-100' : 'border-l-4 border-l-transparent border-gray-100'} animate-[slideUp_0.3s_ease-out]`}
            style={{ animationDelay: `${idx * 50}ms` }}
        >
            <div className="flex gap-3">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${iconClass}`}>
                    <i className={`fas ${iconClass.split(' ')[0]} text-xs`}></i>
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start mb-1">
                        <h4 className={`text-sm truncate pr-2 ${!msg.isRead ? 'font-bold text-gray-900' : 'font-medium text-gray-700'}`}>
                            {msg.subject}
                        </h4>
                        <span className="text-[10px] text-gray-400 whitespace-nowrap">
                            {new Date(msg.timestamp).toLocaleDateString()}
                        </span>
                    </div>
                    {msg.sender === 'admin' && <span className="text-[9px] bg-purple-100 text-purple-700 px-1.5 rounded uppercase font-bold mb-1.5 inline-block">Support Reply</span>}
                    <p className={`text-xs text-gray-500 leading-relaxed ${isExpanded ? '' : 'line-clamp-2'}`}>
                        {msg.content}
                    </p>
                </div>
            </div>
        </div>
    );
};

const EmptyState = ({ icon, message }: any) => (
    <div className="text-center py-12 flex flex-col items-center justify-center h-full">
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
            <i className={`fas ${icon} text-2xl text-gray-300`}></i>
        </div>
        <p className="text-gray-500 text-sm font-medium">{message}</p>
    </div>
);

const StatCard = ({ label, value, color = 'text-gray-900' }: any) => (
    <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm text-center">
        <div className="text-[10px] text-gray-400 uppercase font-bold mb-1">{label}</div>
        <div className={`text-xl font-bold ${color}`}>{value}</div>
    </div>
);

const HealthRow = ({ label, status }: any) => (
    <div className="flex justify-between items-center py-1.5 border-b border-gray-100 last:border-0">
        <span className="text-gray-600 font-medium">{label}</span>
        <span className="flex items-center gap-1.5 text-green-600 font-bold bg-green-50 px-2 py-0.5 rounded-full text-[10px]">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div> {status}
        </span>
    </div>
);
