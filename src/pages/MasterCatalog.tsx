import React, { useState, useEffect, useContext } from 'react';
import { db } from '@infra/db';
import { AuthContext } from '@ui/contexts/AuthContext';
import { MasterCatalogItem } from '@core/domain/types';
import { MEAT_LEXICON } from '../constants/lexicon';
import { Search, Plus, Trash2, Edit, CheckCircle, XCircle, Upload, Image as ImageIcon, Database } from 'lucide-react';
import { motion } from 'framer-motion';

export const MasterCatalog = () => {
    const { user } = useContext(AuthContext);
    const [items, setItems] = useState<MasterCatalogItem[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [editingItem, setEditingItem] = useState<MasterCatalogItem | null>(null);

    // Form State
    const [formData, setFormData] = useState<Partial<MasterCatalogItem>>({
        name: '',
        category: 'Beef',
        defaultUnit: 'kg',
        tags: [],
        isVerified: false
    });

    useEffect(() => {
        const loadItems = () => {
            setItems(db.getMasterCatalog());
        };
        loadItems();
        const unsub = db.subscribe(loadItems);
        return () => unsub();
    }, []);

    const handleSeed = async () => {
        if (confirm("This will populate the Master Catalog with default items. Continue?")) {
            setIsSubmitting(true);
            try {
                for (const item of MEAT_LEXICON) {
                    // Check if item already exists to avoid duplicates
                    const exists = items.some(i => i.name === item.name);
                    if (!exists) {
                        await db.addToMasterCatalog({
                            name: item.name,
                            category: item.category,
                            defaultUnit: item.unit as any,
                            tags: item.tags,
                            imageUrl: 'https://picsum.photos/200', // Placeholder
                            isVerified: true
                        });
                    }
                }
                alert("Catalog seeded successfully!");
            } catch (e) {
                console.error(e);
                alert("Failed to seed catalog");
            } finally {
                setIsSubmitting(false);
            }
        }
    };

    const handleSave = async () => {
        if (!formData.name) return;
        setIsSubmitting(true);
        try {
            if (editingItem) {
                await db.updateMasterCatalogItem(editingItem.id, formData);
            } else {
                await db.addToMasterCatalog({
                    ...formData,
                    tags: formData.tags || [],
                    imageUrl: formData.imageUrl || 'https://picsum.photos/200'
                });
            }
            setIsModalOpen(false);
            setFormData({ name: '', category: 'Beef', defaultUnit: 'kg', tags: [], isVerified: false });
        } catch (e) {
            console.error(e);
            alert("Failed to save item");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (confirm("Are you sure you want to delete this master item?")) {
            await db.deleteFromMasterCatalog(id);
        }
    };

    const filteredItems = items.filter(i => {
        const itemName = i.name || '';
        const itemCat = i.category || 'Other';
        return itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
               itemCat.toLowerCase().includes(searchTerm.toLowerCase());
    });

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Master Catalog</h1>
                    <p className="text-slate-500">Centralized product database for all branches.</p>
                </div>
                <div className="flex space-x-2">
                    {items.length === 0 && (
                        <button 
                            onClick={handleSeed}
                            disabled={isSubmitting}
                            className="bg-slate-100 text-slate-700 px-4 py-2 rounded-lg flex items-center hover:bg-slate-200 transition-colors border border-slate-200"
                        >
                            <Database size={20} className="mr-2" />
                            Seed Defaults
                        </button>
                    )}
                    <button 
                        onClick={() => { setEditingItem(null); setIsModalOpen(true); }}
                        className="bg-orange-600 text-white px-4 py-2 rounded-lg flex items-center hover:bg-orange-700 transition-colors"
                    >
                        <Plus size={20} className="mr-2" />
                        Add Master Item
                    </button>
                </div>
            </div>

            {/* Search Bar */}
            <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={20} />
                <input 
                    type="text" 
                    placeholder="Search master catalog..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent outline-none transition-all"
                />
            </div>

            {/* Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredItems.map((item) => (
                    <motion.div 
                        key={item.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden hover:shadow-md transition-shadow"
                    >
                        <div className="h-32 bg-slate-100 relative">
                            <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                            {item.isVerified && (
                                <div className="absolute top-2 right-2 bg-blue-500 text-white text-xs px-2 py-1 rounded-full flex items-center shadow-sm">
                                    <CheckCircle size={12} className="mr-1" /> Verified
                                </div>
                            )}
                        </div>
                        <div className="p-4">
                            <div className="flex justify-between items-start mb-2">
                                <div>
                                    <h3 className="font-bold text-slate-900">{item.name}</h3>
                                    <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">{item.category}</span>
                                </div>
                                <div className="flex space-x-1">
                                    <button 
                                        onClick={() => {
                                            setEditingItem(item);
                                            setFormData(item);
                                            setIsModalOpen(true);
                                        }}
                                        className="p-1 text-slate-400 hover:text-blue-500 transition-colors"
                                    >
                                        <Edit size={16} />
                                    </button>
                                    <button onClick={() => handleDelete(item.id)} className="p-1 text-slate-400 hover:text-red-500 transition-colors">
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-2 mt-3">
                                <span className="px-2 py-1 bg-slate-100 text-slate-600 text-xs rounded-md border border-slate-200">
                                    Unit: {item.defaultUnit}
                                </span>
                                {item.tags?.map(tag => (
                                    <span key={tag} className="px-2 py-1 bg-orange-50 text-orange-600 text-xs rounded-md border border-orange-100">
                                        #{tag}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </motion.div>
                ))}

                {filteredItems.length === 0 && (
                    <div className="col-span-full text-center py-12 text-slate-400">
                        <p>No items found in the master catalog.</p>
                    </div>
                )}
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <motion.div 
                        initial={{ scale: 0.95, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden"
                    >
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                            <h2 className="text-xl font-bold text-slate-900">
                                {editingItem ? 'Edit Master Item' : 'New Master Item'}
                            </h2>
                            <button onClick={() => setIsModalOpen(false)}><XCircle className="text-slate-400 hover:text-slate-600" /></button>
                        </div>
                        
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Item Name</label>
                                <input 
                                    type="text" 
                                    value={formData.name}
                                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
                                    placeholder="e.g. T-Bone Steak"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
                                    <select 
                                        value={formData.category}
                                        onChange={(e) => setFormData({...formData, category: e.target.value})}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
                                    >
                                        <option value="Beef">Beef</option>
                                        <option value="Pork">Pork</option>
                                        <option value="Chicken">Chicken</option>
                                        <option value="Lamb">Lamb</option>
                                        <option value="Processed">Processed</option>
                                        <option value="Spices">Spices</option>
                                        <option value="Packaging">Packaging</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Default Unit</label>
                                    <select 
                                        value={formData.defaultUnit}
                                        onChange={(e) => setFormData({...formData, defaultUnit: e.target.value as any})}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
                                    >
                                        <option value="kg">Per kg</option>
                                        <option value="unit">Per Unit</option>
                                        <option value="pack">Per Pack</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Tags (comma separated)</label>
                                <input 
                                    type="text" 
                                    value={formData.tags?.join(', ')}
                                    onChange={(e) => setFormData({...formData, tags: e.target.value.split(',').map(t => t.trim()).filter(t => t)})}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
                                    placeholder="premium, braai, special"
                                />
                            </div>

                            <div className="flex items-center space-x-2 pt-2">
                                <input 
                                    type="checkbox" 
                                    id="isVerified"
                                    checked={formData.isVerified}
                                    onChange={(e) => setFormData({...formData, isVerified: e.target.checked})}
                                    className="rounded text-orange-600 focus:ring-orange-500"
                                />
                                <label htmlFor="isVerified" className="text-sm text-slate-700">Mark as Verified (Official Item)</label>
                            </div>
                        </div>

                        <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end space-x-3">
                            <button 
                                onClick={() => setIsModalOpen(false)}
                                className="px-4 py-2 text-slate-600 hover:text-slate-800 font-medium"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={handleSave}
                                disabled={isSubmitting || !formData.name}
                                className="px-6 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                {isSubmitting ? 'Saving...' : 'Save Item'}
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </div>
    );
};
