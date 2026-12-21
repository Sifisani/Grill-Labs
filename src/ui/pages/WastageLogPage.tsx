import React, { useState, useEffect, useContext } from 'react';
import { db } from '@infra/db';
import { useAuthStore } from '@infra/store/authStore';
import { WastageLog } from '@core/domain/types';
import { Trash2, Calendar, Search, Filter, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';

export const WastageLogPage = ({ selectedButcheryId }: { selectedButcheryId: string }) => {
    const { user } = useAuthStore();
    const [logs, setLogs] = useState<WastageLog[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterReason, setFilterReason] = useState<string>('all');

    useEffect(() => {
        if (selectedButcheryId) {
            const loadLogs = async () => {
                const fetchedLogs = await db.getWastageLogs(selectedButcheryId);
                setLogs(fetchedLogs);
            };
            loadLogs();
            const unsub = db.subscribe(loadLogs);
            return () => unsub();
        }
    }, [selectedButcheryId]);

    const filteredLogs = logs.filter(log => {
        const term = searchTerm.toLowerCase();
        const matchesSearch = (log.itemName || '').toLowerCase().includes(term) || 
                              (log.notes || '').toLowerCase().includes(term);
        const matchesReason = filterReason === 'all' || log.reason === filterReason;
        return matchesSearch && matchesReason;
    });

    const totalLoss = filteredLogs.reduce((acc, log) => acc + (Number(log.costLoss) || 0), 0);

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-end">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Wastage Logs</h1>
                    <p className="text-slate-500">Track and analyze inventory loss.</p>
                </div>
                <div className="text-right">
                    <div className="text-sm text-slate-500 uppercase tracking-wider font-medium">Total Loss</div>
                    <div className="text-3xl font-bold text-red-600">R{totalLoss.toFixed(2)}</div>
                </div>
            </div>

            {/* Filters */}
            <div className="flex space-x-4 bg-white p-4 rounded-xl shadow-sm border border-slate-100">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={20} />
                    <input 
                        type="text" 
                        placeholder="Search logs..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
                    />
                </div>
                <div className="w-48">
                    <select 
                        value={filterReason}
                        onChange={(e) => setFilterReason(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
                    >
                        <option value="all">All Reasons</option>
                        <option value="expired">Expired</option>
                        <option value="damaged">Damaged</option>
                        <option value="theft">Theft</option>
                        <option value="other">Other</option>
                    </select>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                            <th className="px-6 py-4">Date</th>
                            <th className="px-6 py-4">Item</th>
                            <th className="px-6 py-4">Quantity</th>
                            <th className="px-6 py-4">Reason</th>
                            <th className="px-6 py-4 text-right">Cost Loss</th>
                            <th className="px-6 py-4">Reported By</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {filteredLogs.map((log) => (
                            <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                                <td className="px-6 py-4 text-sm text-slate-600">
                                    {new Date(log.timestamp).toLocaleDateString()}
                                    <span className="block text-xs text-slate-400">{new Date(log.timestamp).toLocaleTimeString()}</span>
                                </td>
                                <td className="px-6 py-4 font-medium text-slate-900">{log.itemName || '(unnamed item)'}</td>
                                <td className="px-6 py-4 text-sm text-slate-600">{log.quantity}</td>
                                <td className="px-6 py-4">
                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize
                                        ${log.reason === 'expired' ? 'bg-orange-100 text-orange-800' : 
                                          log.reason === 'theft' ? 'bg-red-100 text-red-800' : 
                                          'bg-slate-100 text-slate-800'}`}>
                                        {log.reason}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-right font-medium text-red-600">
                                    R{(Number(log.costLoss) || 0).toFixed(2)}
                                </td>
                                <td className="px-6 py-4 text-sm text-slate-500">
                                    {log.reportedBy || '-'}
                                </td>
                            </tr>
                        ))}
                        {filteredLogs.length === 0 && (
                            <tr>
                                <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                                    <div className="flex flex-col items-center justify-center space-y-2">
                                        <Trash2 size={32} className="opacity-50" />
                                        <p>No wastage logs found matching your filters.</p>
                                    </div>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};
