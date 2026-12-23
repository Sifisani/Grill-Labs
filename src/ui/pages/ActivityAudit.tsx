import React, { useState, useEffect, useContext } from 'react';
import { db } from '@infra/db';
import { useAuthStore } from '@infra/store/authStore';
import { SystemActivity, User as TeamUser } from '@core/domain/types';
import { AUDIT_CATEGORIES, categoryOf, isOnline } from '@core/domain/audit';
import { Search, Filter, Clock, User, Tag, ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';

interface ActivityAuditProps {
    selectedButcheryId: string;
    onBack: () => void;
}

export const ActivityAudit: React.FC<ActivityAuditProps> = ({ selectedButcheryId, onBack }) => {
    const { user } = useAuthStore();
    const [activities, setActivities] = useState<SystemActivity[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('all');

    const [team, setTeam] = useState<TeamUser[]>([]);
    const [now, setNow] = useState(Date.now());

    useEffect(() => {
        const load = async () => {
            // Logged events plus every sale and void for this branch, newest first
            const acts = await db.getAuditFeed(selectedButcheryId, 200);
            setActivities(acts);
            if (user) setTeam(db.getUsers(user.ownerId || user.id));
        };
        load();
        const unsub = db.subscribe(load);
        const tick = setInterval(() => setNow(Date.now()), 30000); // keeps "online now" honest between updates
        return () => { unsub(); clearInterval(tick); };
    }, [selectedButcheryId, user?.id]);

    const formatTime = (isoString: string) => {
        const date = new Date(isoString);
        return date.toLocaleString([], { 
            month: 'short', day: 'numeric', 
            hour: '2-digit', minute: '2-digit', second: '2-digit' 
        });
    };

    const filteredActivities = activities.filter(a => {
        const matchesSearch = a.message.toLowerCase().includes(searchTerm.toLowerCase()) || 
                              (a.userName || '').toLowerCase().includes(searchTerm.toLowerCase());
        const matchesType = filterType === 'all' || categoryOf(a.type) === filterType;
        return matchesSearch && matchesType;
    });

    const getTypeIcon = (type: string) => {
        switch (categoryOf(type)) {
            case 'sales': return <i className="fas fa-shopping-cart text-green-600"></i>;
            case 'inventory': return <i className="fas fa-boxes text-blue-600"></i>;
            case 'wastage': return <i className="fas fa-trash text-red-600"></i>;
            case 'team': return <i className="fas fa-user-shield text-purple-600"></i>;
            default: return <i className="fas fa-bolt text-slate-600"></i>;
        }
    };

    const getTypeColor = (type: string) => {
        switch (categoryOf(type)) {
            case 'sales': return 'bg-green-50 border-green-100';
            case 'inventory': return 'bg-blue-50 border-blue-100';
            case 'wastage': return 'bg-red-50 border-red-100';
            case 'team': return 'bg-purple-50 border-purple-100';
            default: return 'bg-slate-50 border-slate-100';
        }
    };

    const memberName = (m: any) => `${m.firstName || ''} ${m.lastName || ''}`.trim() || m.name || m.email;

    return (
        <div className="space-y-6 animate-slide-up pb-20">
            <div className="flex items-center gap-4">
                <button 
                    onClick={onBack}
                    className="p-2 bg-white rounded-xl shadow-sm hover:bg-slate-50 transition-colors border border-slate-200"
                >
                    <ArrowLeft size={20} className="text-slate-600" />
                </button>
                <div>
                    <h1 className="text-2xl font-black text-slate-900">Activity Audit Log</h1>
                    <p className="text-slate-500 text-sm font-medium">Detailed history of all system events and user actions.</p>
                </div>
            </div>

            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
                <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">
                    Team presence &bull; {team.filter(m => isOnline(m.lastSeenAt, now)).length} online now
                </h2>
                <div className="flex flex-wrap gap-3">
                    {team.map(m => {
                        const online = isOnline(m.lastSeenAt, now);
                        return (
                            <div key={m.id} className="flex items-center gap-3 px-4 py-2 rounded-2xl bg-slate-50 border border-slate-100">
                                <span className={`w-2.5 h-2.5 rounded-full ${online ? 'bg-green-500 animate-pulse' : 'bg-slate-300'}`}></span>
                                <div>
                                    <p className="text-xs font-black text-slate-800">{memberName(m)}</p>
                                    <p className="text-[10px] text-slate-400 uppercase tracking-widest">
                                        {m.role} &bull; {online ? 'online' : m.lastSeenAt ? `last seen ${formatTime(m.lastSeenAt)}` : 'not seen yet'}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                    {team.length === 0 && <p className="text-xs text-slate-400 italic">No team members yet.</p>}
                </div>
            </div>

            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200 flex flex-col md:flex-row gap-4">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={20} />
                    <input 
                        type="text" 
                        placeholder="Search by user or action..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all font-medium"
                    />
                </div>
                <div className="relative w-full md:w-64">
                    <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={20} />
                    <select 
                        value={filterType}
                        onChange={(e) => setFilterType(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all font-medium appearance-none"
                    >
                        <option value="all">All Activity Types</option>
                        <option value="sales">Sales & Voids</option>
                        <option value="inventory">Stock & Items</option>
                        <option value="wastage">Wastage</option>
                        <option value="team">Team & Logins</option>
                    </select>
                </div>
            </div>

            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-widest text-slate-500">
                                <th className="p-4 font-black">Type</th>
                                <th className="p-4 font-black">Action Details</th>
                                <th className="p-4 font-black">User</th>
                                <th className="p-4 font-black">Timestamp</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredActivities.map((a, idx) => (
                                <motion.tr 
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: idx * 0.02 }}
                                    key={a.id} 
                                    className="border-b border-slate-100 hover:bg-slate-50 transition-colors"
                                >
                                    <td className="p-4">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${getTypeColor(a.type)}`}>
                                            {getTypeIcon(a.type)}
                                        </div>
                                    </td>
                                    <td className="p-4">
                                        <p className="font-bold text-slate-800 text-sm">{a.message}</p>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center gap-2">
                                            <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-black text-slate-600 uppercase">
                                                {(a.userName || '?').charAt(0)}
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-slate-700">{a.userName || 'System'}</p>
                                                <p className="text-[10px] text-slate-400 uppercase tracking-widest">{a.userRole || 'system'}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center gap-2 text-slate-500 text-xs font-medium">
                                            <Clock size={14} />
                                            {formatTime(a.timestamp)}
                                        </div>
                                    </td>
                                </motion.tr>
                            ))}
                            {filteredActivities.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="p-12 text-center text-slate-400">
                                        <i className="fas fa-search text-3xl mb-3 opacity-50"></i>
                                        <p className="font-medium">No activities found matching your criteria.</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};
