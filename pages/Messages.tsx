
import React, { useState, useEffect, useContext } from 'react';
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
  // Default tab logic based on role
  const [activeTab, setActiveTab] = useState<'inbox' | 'support' | 'tickets' | 'broadcast' | 'analytics'>('inbox');
  const [messages, setMessages] = useState<Message[]>([]);
  const [adminTickets, setAdminTickets] = useState<Message[]>([]);
  const [expandedMsgId, setExpandedMsgId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string, type: 'success' } | null>(null);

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
      // Set default tab if first open
      if (activeTab === 'tickets' && !isAdmin) setActiveTab('inbox');
    }
  }, [user, isOpen, isAdmin]);

  const refreshMessages = () => {
    if (user) {
      // 1. Fetch User's Personal Messages
      setMessages(db.getUserMessages(user.id));
      
      // 2. If Admin, Fetch All incoming Support Tickets
      if (isAdmin) {
          setAdminTickets(db.getAllSupportTickets());
          setAnalyticsData(db.getMessageAnalytics());
      }
    }
  };

  const handleExpand = (msg: Message) => {
    setExpandedMsgId(prev => prev === msg.id ? null : msg.id);
    if (!msg.isRead && (msg.sender === 'system' || msg.sender === 'admin')) {
        db.markMessageRead(msg.id);
        // Optimistically update local state
        setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, isRead: true } : m));
    }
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
          setToast({ msg: 'Message sent! We will reply shortly.', type: 'success' });
          setSubject('');
          setContent('');
          setIsSending(false);
          refreshMessages();
          setActiveTab('support'); // Stay on support tab to see history
      }, 1000);
  };

  const handleAdminReply = (e: React.FormEvent) => {
      e.preventDefault();
      if (!user || !isAdmin || !replyingTo) return;

      setIsSending(true);
      setTimeout(() => {
          db.replyToTicket(replyingTo, replyContent);
          setToast({ msg: 'Reply sent successfully.', type: 'success' });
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
          
          setToast({ msg: `Broadcast queued for ${result.recipientCount} users via SendGrid (Simulated).`, type: 'success' });
          setSubject('');
          setContent('');
          setScheduleDate('');
          setIsSending(false);
          refreshMessages();
      }, 1500);
  };

  // Filter messages for Standard User Inbox
  // Show: System Updates, Admin Replies, Broadcasts
  const userInboxMessages = messages.filter(m => m.sender === 'system' || m.sender === 'admin');
  
  // Filter messages for User Support History
  const userSupportHistory = messages.filter(m => m.sender === 'user');
  
  const unreadCount = userInboxMessages.filter(m => !m.isRead).length;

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
        
        {/* Header - Changes based on Role */}
        <div className={`px-6 py-4 text-white flex justify-between items-center shadow-md z-10 ${isAdmin ? 'bg-gray-800' : 'bg-primary-600'}`}>
           <div>
             <h2 className="text-xl font-bold flex items-center gap-2">
               {isAdmin ? <><i className="fas fa-headset"></i> Help Desk</> : <><i className="fas fa-comments"></i> Team Support</>}
             </h2>
             <p className={`text-xs ${isAdmin ? 'text-gray-400' : 'text-primary-100'}`}>
                {isAdmin ? 'Manage user inquiries & broadcasts' : 'Chat with Grill Labs Development Team'}
             </p>
           </div>
           <button onClick={onClose} className="text-white/80 hover:text-white hover:bg-white/10 rounded-full w-8 h-8 flex items-center justify-center transition-colors">
             <i className="fas fa-times text-lg"></i>
           </button>
        </div>

        {toast && (
             <div className="absolute top-20 left-4 right-4 z-20">
                <Toast message={toast.msg} type="success" onClose={() => setToast(null)} />
             </div>
        )}

        {/* Tabs - Dynamic based on Role */}
        <div className="flex border-b border-gray-100 bg-gray-50 overflow-x-auto scrollbar-hide">
            {isAdmin ? (
                // Admin Tabs
                <>
                    <button 
                        onClick={() => setActiveTab('inbox')}
                        className={`flex-1 min-w-[80px] py-3 text-xs font-bold border-b-2 transition-colors ${activeTab === 'inbox' ? 'border-gray-800 text-gray-900 bg-white' : 'border-transparent text-gray-500'}`}
                    >
                        System
                    </button>
                    <button 
                        onClick={() => setActiveTab('tickets')}
                        className={`flex-1 min-w-[80px] py-3 text-xs font-bold border-b-2 transition-colors flex items-center justify-center gap-1 ${activeTab === 'tickets' ? 'border-gray-800 text-gray-900 bg-white' : 'border-transparent text-gray-500'}`}
                    >
                        Tickets
                        {adminTickets.length > 0 && <span className="bg-orange-500 text-white px-1.5 rounded-full text-[9px]">{adminTickets.length}</span>}
                    </button>
                    <button 
                        onClick={() => setActiveTab('broadcast')}
                        className={`flex-1 min-w-[80px] py-3 text-xs font-bold border-b-2 transition-colors ${activeTab === 'broadcast' ? 'border-gray-800 text-gray-900 bg-white' : 'border-transparent text-gray-500'}`}
                    >
                        Broadcast
                    </button>
                    <button 
                        onClick={() => setActiveTab('analytics')}
                        className={`flex-1 min-w-[80px] py-3 text-xs font-bold border-b-2 transition-colors ${activeTab === 'analytics' ? 'border-gray-800 text-gray-900 bg-white' : 'border-transparent text-gray-500'}`}
                    >
                        Stats
                    </button>
                </>
            ) : (
                // User Tabs
                <>
                    <button 
                        onClick={() => setActiveTab('inbox')}
                        className={`flex-1 min-w-[80px] py-3 text-xs font-bold border-b-2 transition-colors flex items-center justify-center gap-1 ${activeTab === 'inbox' ? 'border-primary-600 text-primary-700 bg-white' : 'border-transparent text-gray-500'}`}
                    >
                        Inbox 
                        {unreadCount > 0 && <span className="bg-red-500 text-white text-[9px] px-1.5 rounded-full">{unreadCount}</span>}
                    </button>
                    <button 
                        onClick={() => setActiveTab('support')}
                        className={`flex-1 min-w-[80px] py-3 text-xs font-bold border-b-2 transition-colors ${activeTab === 'support' ? 'border-primary-600 text-primary-700 bg-white' : 'border-transparent text-gray-500'}`}
                    >
                        Contact Support
                    </button>
                </>
            )}
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 bg-gray-50 custom-scrollbar relative">
            
            {/* INBOX TAB (Both Roles) */}
            {activeTab === 'inbox' && (
                <div className="space-y-3">
                    {userInboxMessages.length === 0 ? (
                        <div className="text-center py-12 opacity-50">
                            <i className="fas fa-inbox text-4xl mb-3 text-gray-300"></i>
                            <p className="text-gray-500 text-sm">No new messages</p>
                        </div>
                    ) : (
                        userInboxMessages.map((msg, idx) => {
                            const iconClass = getIcon(msg.type);
                            const isAdminReply = msg.sender === 'admin';
                            return (
                                <div 
                                    key={msg.id}
                                    onClick={() => handleExpand(msg)}
                                    className={`bg-white p-4 rounded-xl shadow-sm border cursor-pointer hover:shadow-md transition-all ${!msg.isRead ? 'border-l-4 border-l-primary-500 border-gray-100 bg-blue-50/20' : 'border-l-4 border-l-transparent border-gray-100'} animate-[slideUp_0.3s_ease-out]`}
                                    style={{ animationDelay: `${idx * 50}ms` }}
                                >
                                    <div className="flex gap-3">
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${iconClass}`}>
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
                                            {isAdminReply && <span className="text-[9px] bg-purple-100 text-purple-700 px-1.5 rounded uppercase font-bold mb-1 inline-block">Dev Reply</span>}
                                            <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                                                {msg.content}
                                            </p>
                                        </div>
                                    </div>
                                    {/* Expanded View */}
                                    {expandedMsgId === msg.id && (
                                        <div className="mt-3 pt-3 border-t border-gray-100 text-sm text-gray-700 animate-[fadeIn_0.3s]">
                                            {msg.content}
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {/* USER SUPPORT TAB (User Only) */}
            {activeTab === 'support' && !isAdmin && (
                <div className="space-y-6">
                    <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 animate-[fadeIn_0.3s]">
                        <div className="flex justify-between items-center mb-3">
                             <h3 className="font-bold text-gray-800 text-sm">Create New Ticket</h3>
                             <select 
                                onChange={(e) => applyTemplate(e.target.value)}
                                className="text-xs border border-gray-200 rounded px-2 py-1 bg-gray-50 outline-none cursor-pointer"
                             >
                                 <option value="">Load Template...</option>
                                 {TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                             </select>
                        </div>
                        <form onSubmit={handleSendSupport} className="space-y-3">
                            <input 
                                placeholder="Subject / Topic"
                                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                                value={subject}
                                onChange={e => setSubject(e.target.value)}
                                required
                            />
                            <textarea 
                                placeholder="Describe your issue or suggestion..."
                                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm h-24 focus:ring-2 focus:ring-primary-500 outline-none resize-none"
                                value={content}
                                onChange={e => setContent(e.target.value)}
                                required
                            />
                            <button 
                                type="submit" 
                                disabled={isSending}
                                className="w-full bg-primary-600 text-white py-2 rounded-lg text-sm font-bold shadow-md hover:bg-primary-700 transition-colors disabled:opacity-50"
                            >
                                {isSending ? 'Sending...' : 'Send Message'}
                            </button>
                        </form>
                    </div>

                    <div>
                        <h3 className="font-bold text-gray-500 text-xs uppercase tracking-wider mb-3">Your Ticket History</h3>
                        <div className="space-y-3">
                            {userSupportHistory.length === 0 ? (
                                <p className="text-center text-gray-400 text-sm py-4 italic">No support tickets yet.</p>
                            ) : (
                                userSupportHistory.map((msg, idx) => (
                                    <div key={msg.id} className="bg-white p-3 rounded-lg border border-gray-100 relative group hover:border-primary-100 transition-colors">
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="font-bold text-xs text-gray-700">{msg.subject}</span>
                                            <span className="text-[10px] text-gray-400">{new Date(msg.timestamp).toLocaleDateString()}</span>
                                        </div>
                                        <p className="text-xs text-gray-500 line-clamp-1 group-hover:line-clamp-none transition-all">{msg.content}</p>
                                        <span className="absolute -left-1 top-3 bottom-3 w-1 bg-gray-300 rounded-r"></span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ADMIN TICKETS TAB (Admin Only) */}
            {activeTab === 'tickets' && isAdmin && (
                <div className="space-y-3 animate-[fadeIn_0.3s]">
                    {adminTickets.length === 0 ? (
                        <div className="text-center py-12">
                            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                                <i className="fas fa-check text-green-600 text-2xl"></i>
                            </div>
                            <p className="text-gray-500 font-medium">All caught up!</p>
                            <p className="text-xs text-gray-400">No pending tickets from users.</p>
                        </div>
                    ) : (
                        adminTickets.map((msg) => (
                            <div key={msg.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
                                <div className="flex justify-between items-start mb-2">
                                    <div className="flex items-center gap-2">
                                        <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-bold text-xs">
                                            {msg.userEmail ? msg.userEmail.charAt(0).toUpperCase() : 'U'}
                                        </div>
                                        <div>
                                            <div className="text-xs font-bold text-gray-800">{msg.userEmail || 'Unknown User'}</div>
                                            <div className="text-[10px] text-gray-400">{new Date(msg.timestamp).toLocaleString()}</div>
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => setReplyingTo(msg)}
                                        className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1 rounded-full font-bold transition-colors"
                                    >
                                        Reply
                                    </button>
                                </div>
                                <div className="bg-gray-50 p-2 rounded-lg text-xs text-gray-600 mb-1 font-mono">
                                    Subject: {msg.subject}
                                </div>
                                <p className="text-sm text-gray-800 leading-relaxed pl-1">
                                    {msg.content}
                                </p>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* ADMIN BROADCAST TAB */}
            {activeTab === 'broadcast' && isAdmin && (
                <div className="space-y-4 animate-[fadeIn_0.3s]">
                     <div className="bg-gray-800 p-4 rounded-xl border border-gray-700 text-white">
                         <h3 className="font-bold text-sm mb-1"><i className="fas fa-bullhorn mr-1 text-primary-400"></i> Send Broadcast</h3>
                         <p className="text-xs text-gray-400 mb-4">Send system-wide announcements via SendGrid.</p>
                         
                         <form onSubmit={handleBroadcast} className="space-y-3">
                            <div>
                                <label className="text-xs font-bold text-gray-400 uppercase block mb-1">Target Audience</label>
                                <select 
                                    className="w-full bg-gray-700 border border-gray-600 rounded-lg px-2 py-2 text-sm outline-none text-white focus:ring-1 focus:ring-primary-500"
                                    value={broadcastTarget}
                                    onChange={(e: any) => setBroadcastTarget(e.target.value)}
                                >
                                    <option value="all">All Users</option>
                                    <option value="owners">Business Owners</option>
                                    <option value="managers">Managers</option>
                                    <option value="cashiers">Cashiers</option>
                                </select>
                            </div>
                            
                            <div className="flex justify-between items-center mt-2">
                                <label className="text-xs font-bold text-gray-400 uppercase">Template</label>
                                <select 
                                    onChange={(e) => applyTemplate(e.target.value, true)}
                                    className="text-xs border border-gray-600 rounded px-2 py-1 bg-gray-700 text-white outline-none cursor-pointer"
                                 >
                                     <option value="">Select...</option>
                                     {BROADCAST_TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                                 </select>
                            </div>

                            <input 
                                placeholder="Email Subject"
                                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary-500 text-white placeholder-gray-500"
                                value={subject}
                                onChange={e => setSubject(e.target.value)}
                                required
                            />
                            <textarea 
                                placeholder="Message Content..."
                                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm h-24 outline-none resize-none focus:ring-2 focus:ring-primary-500 text-white placeholder-gray-500"
                                value={content}
                                onChange={e => setContent(e.target.value)}
                                required
                            />

                            <div>
                                <label className="text-xs font-bold text-gray-400 uppercase block mb-1">Schedule (Optional)</label>
                                <input 
                                    type="datetime-local" 
                                    className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm outline-none text-white"
                                    value={scheduleDate}
                                    onChange={e => setScheduleDate(e.target.value)}
                                />
                            </div>

                            <button 
                                type="submit" 
                                disabled={isSending}
                                className="w-full bg-primary-600 text-white py-2.5 rounded-lg text-sm font-bold shadow-md hover:bg-primary-700 transition-colors disabled:opacity-50 mt-2"
                            >
                                {isSending ? 'Processing...' : scheduleDate ? 'Schedule Message' : 'Send Broadcast Now'}
                            </button>
                         </form>
                     </div>
                </div>
            )}

            {/* ANALYTICS TAB */}
            {activeTab === 'analytics' && isAdmin && analyticsData && (
                <div className="space-y-4 animate-[fadeIn_0.3s]">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm text-center">
                            <div className="text-xs text-gray-500 uppercase font-bold mb-1">Total Sent</div>
                            <div className="text-2xl font-bold text-gray-800">{analyticsData.totalSent}</div>
                        </div>
                        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm text-center">
                            <div className="text-xs text-gray-500 uppercase font-bold mb-1">Scheduled</div>
                            <div className="text-2xl font-bold text-blue-600">{analyticsData.scheduledCount}</div>
                        </div>
                        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm text-center">
                            <div className="text-xs text-gray-500 uppercase font-bold mb-1">Open Rate</div>
                            <div className="text-2xl font-bold text-green-600">{analyticsData.openRate}%</div>
                        </div>
                        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm text-center">
                            <div className="text-xs text-gray-500 uppercase font-bold mb-1">Delivered</div>
                            <div className="text-2xl font-bold text-purple-600">100%</div>
                        </div>
                    </div>
                    
                    <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 text-xs text-gray-500">
                        <p className="mb-2 font-bold uppercase">System Health</p>
                        <div className="flex justify-between items-center py-1 border-b border-gray-200">
                            <span>SMTP Service (SendGrid)</span>
                            <span className="text-green-600 font-bold">Operational</span>
                        </div>
                        <div className="flex justify-between items-center py-1 border-b border-gray-200">
                            <span>Socket Connection</span>
                            <span className="text-green-600 font-bold">Active</span>
                        </div>
                        <div className="flex justify-between items-center py-1">
                            <span>Auto-Responder</span>
                            <span className="text-green-600 font-bold">Enabled</span>
                        </div>
                    </div>
                </div>
            )}

            {/* ADMIN REPLY MODAL */}
            {replyingTo && (
                <div className="absolute inset-0 bg-white z-50 flex flex-col animate-[fadeIn_0.2s]">
                    <div className="px-4 py-3 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                        <h3 className="font-bold text-gray-800 text-sm">Reply to {replyingTo.userEmail}</h3>
                        <button onClick={() => setReplyingTo(null)} className="text-gray-400 hover:text-gray-600">Cancel</button>
                    </div>
                    <div className="p-4 flex-1 flex flex-col">
                        <div className="bg-orange-50 p-3 rounded-lg text-xs text-gray-600 mb-4 border-l-2 border-orange-400 italic">
                            "{replyingTo.content}"
                        </div>
                        <textarea 
                            className="flex-1 w-full border border-gray-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-gray-800 outline-none resize-none"
                            placeholder="Type your response..."
                            value={replyContent}
                            onChange={e => setReplyContent(e.target.value)}
                            autoFocus
                        />
                        <button 
                            onClick={handleAdminReply}
                            disabled={!replyContent.trim() || isSending}
                            className="w-full mt-4 bg-gray-900 text-white py-3 rounded-lg font-bold shadow-lg disabled:opacity-50"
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