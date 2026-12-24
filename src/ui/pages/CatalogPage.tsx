import React, { useEffect, useMemo, useState } from 'react';
import { Search, Plus, Pencil, EyeOff, Eye, Trash2, PackagePlus } from 'lucide-react';
import { db } from '@infra/db';
import { useAuthStore } from '@infra/store/authStore';
import { CatalogItem } from '@core/domain/types';
import { starterPackStatus } from '@core/domain/catalog';
import { StarterPackId } from '@core/shared/starterCatalog';
import { catalogService } from '@infra/services/catalogService';
import { Toast } from '../components/Toast';

const csv = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean);
const norm = (s: string) => (s || '').toLowerCase();

export const CatalogPage: React.FC = () => {
    const { user } = useAuthStore();
    const [items, setItems] = useState<CatalogItem[]>([]);
    const [search, setSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('All');
    const [showHidden, setShowHidden] = useState(false);
    const [busy, setBusy] = useState(false);
    const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' | 'info' } | null>(null);
    const [editing, setEditing] = useState<CatalogItem | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    useEffect(() => {
        const load = () => setItems(db.getCatalog(true));
        load();
        return db.subscribe(load);
    }, []);

    const visibleItems = useMemo(() => items.filter(i => showHidden ? i.isActive === false : i.isActive !== false), [items, showHidden]);
    const hiddenCount = useMemo(() => items.filter(i => i.isActive === false).length, [items]);
    const packs = useMemo(() => starterPackStatus(items), [items]);
    const missingTotal = packs.reduce((n, p) => n + p.missing, 0);

    const categories = useMemo(() => ['All', ...Array.from(new Set(visibleItems.map(i => i.category)))], [visibleItems]);

    const filtered = useMemo(() => visibleItems.filter(i => {
        if (categoryFilter !== 'All' && i.category !== categoryFilter) return false;
        const q = norm(search).trim();
        if (!q) return true;
        return norm(i.name).includes(q) ||
            (i.aliases || []).some(a => norm(a).includes(q)) ||
            (i.variants || []).some(v => norm(v).includes(q)) ||
            norm(i.subcategory || '').includes(q);
    }), [visibleItems, categoryFilter, search]);

    // category -> subcategory -> items
    const grouped = useMemo(() => {
        const out: Record<string, Record<string, CatalogItem[]>> = {};
        filtered.forEach(i => {
            const c = i.category || 'Other'; const s = i.subcategory || 'General';
            ((out[c] ||= {})[s] ||= []).push(i);
        });
        return out;
    }, [filtered]);

    const handleInstall = async (ids: StarterPackId[]) => {
        if (!user) return;
        setBusy(true);
        try {
            const r = await db.installStarterPacks(ids, user);
            if (r.added > 0) db.logActivity('all', 'CATALOG_ADD', `Added ${r.added} starter items to the catalog`, user).catch(() => {});
            setToast({ msg: r.added > 0 ? `Added ${r.added} items to your catalog.` : 'Nothing new to add.', type: r.added > 0 ? 'success' : 'info' });
        } catch (e: any) {
            setToast({ msg: e.message || 'Could not add the items.', type: 'error' });
        } finally {
            setBusy(false);
        }
    };

    const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!user) return;
        const f = new FormData(e.currentTarget);
        const data: Partial<CatalogItem> = {
            name: String(f.get('name') || '').trim(),
            category: String(f.get('category') || 'Other'),
            subcategory: String(f.get('subcategory') || '').trim(),
            defaultUnit: String(f.get('unit') || 'kg') as any,
            aliases: csv(String(f.get('aliases') || '')),
            variants: csv(String(f.get('variants') || '')),
        };
        setBusy(true);
        try {
            if (editing) await db.updateCatalogItem(editing.id, data);
            else await db.addCatalogItem(data, user);
            setToast({ msg: editing ? 'Item updated.' : 'Item added.', type: 'success' });
            setIsModalOpen(false); setEditing(null);
        } catch (err: any) {
            setToast({ msg: err.message || 'Could not save the item.', type: 'error' });
        } finally {
            setBusy(false);
        }
    };

    const handleRemove = async (item: CatalogItem) => {
        const isStarter = !!item.starterKey;
        const ok = window.confirm(isStarter
            ? `Hide "${item.name}"? It will stop appearing in suggestions. You can restore it under "Hidden items".`
            : `Delete "${item.name}"? This cannot be undone.`);
        if (!ok) return;
        try { await db.removeCatalogItem(item.id); setToast({ msg: isStarter ? 'Item hidden.' : 'Item deleted.', type: 'success' }); }
        catch (err: any) { setToast({ msg: err.message, type: 'error' }); }
    };

    const handleRestore = async (item: CatalogItem) => {
        try { await db.restoreCatalogItem(item.id); setToast({ msg: 'Item restored.', type: 'success' }); }
        catch (err: any) { setToast({ msg: err.message, type: 'error' }); }
    };

    const field = "w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-slate-700 text-sm";
    const label = "block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1";

    return (
        <div className="space-y-8 animate-slide-up pb-20">
            {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight">Catalog</h1>
                    <p className="text-slate-500 font-medium mt-1">The products your business sells. They appear as suggestions when you add stock.</p>
                </div>
                <button onClick={() => { setEditing(null); setIsModalOpen(true); }}
                    className="px-6 py-3 bg-slate-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-700 transition flex items-center gap-2 self-start">
                    <Plus size={16} /> Add item
                </button>
            </div>

            {/* Starter packs */}
            <div className="bg-white p-8 rounded-[2.5rem] shadow-premium border border-slate-100">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Starter packs</h2>
                        <p className="text-sm text-slate-500 font-medium mt-1">
                            {missingTotal > 0
                                ? 'Common cuts and braai-shop goods to build on. Adding a pack copies the items into YOUR catalog, which you can then change freely.'
                                : 'All starter items are in your catalog.'}
                        </p>
                    </div>
                    {missingTotal > 0 && (
                        <button disabled={busy} onClick={() => handleInstall(packs.filter(p => p.missing > 0).map(p => p.id))}
                            className="px-5 py-3 bg-primary-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-primary-700 transition disabled:opacity-50 flex items-center gap-2 shrink-0">
                            <PackagePlus size={14} /> Add everything missing ({missingTotal})
                        </button>
                    )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {packs.map(p => (
                        <div key={p.id} className="p-5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-4">
                            <div>
                                <p className="font-black text-slate-800 text-sm">{p.label}</p>
                                <p className="text-[11px] text-slate-400 font-medium">{p.description}</p>
                                <p className="text-[10px] font-black uppercase tracking-widest mt-2 text-slate-500">{p.added} of {p.total} added</p>
                            </div>
                            {p.missing > 0 ? (
                                <button disabled={busy} onClick={() => handleInstall([p.id])}
                                    className="px-4 py-2 bg-white border border-slate-200 rounded-xl font-black text-[10px] uppercase tracking-widest text-slate-700 hover:bg-slate-100 transition disabled:opacity-50 shrink-0">
                                    {p.added === 0 ? 'Add pack' : `Add ${p.missing} missing`}
                                </button>
                            ) : <span className="text-emerald-600 text-[10px] font-black uppercase tracking-widest shrink-0">Complete</span>}
                        </div>
                    ))}
                </div>
            </div>

            {/* Search and filters */}
            <div className="space-y-4">
                <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, other name or variant (e.g. tenderloin, boneless)..."
                        className="w-full pl-12 pr-4 py-4 bg-white border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary-500 font-medium" />
                </div>
                <div className="flex flex-wrap gap-2 items-center">
                    {categories.map(c => (
                        <button key={c} onClick={() => setCategoryFilter(c)}
                            className={`px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition ${categoryFilter === c ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-500 hover:bg-slate-50'}`}>
                            {c}
                        </button>
                    ))}
                    {(hiddenCount > 0 || showHidden) && (
                        <button onClick={() => { setShowHidden(v => !v); setCategoryFilter('All'); }}
                            className="ml-auto px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 flex items-center gap-2">
                            {showHidden ? <><Eye size={12} /> Back to catalog</> : <><EyeOff size={12} /> Hidden items ({hiddenCount})</>}
                        </button>
                    )}
                </div>
            </div>

            {/* List */}
            {filtered.length === 0 ? (
                <div className="bg-white p-12 rounded-[2.5rem] border border-slate-100 text-center">
                    <p className="text-slate-500 font-medium">
                        {items.length === 0 ? 'Your catalog is empty. Add a starter pack above, or add your own items.' : 'No items match.'}
                    </p>
                </div>
            ) : Object.keys(grouped).sort().map(cat => (
                <div key={cat} className="bg-white rounded-[2.5rem] shadow-premium border border-slate-100 overflow-hidden">
                    <div className="px-8 py-5 bg-slate-50 border-b border-slate-100 flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${catalogService.getColorClasses(cat)}`}>
                            <i className={`fas ${catalogService.getIcon(cat)}`}></i>
                        </div>
                        <h3 className="font-black text-slate-900">{cat}</h3>
                    </div>
                    {Object.keys(grouped[cat]).sort().map(sub => (
                        <div key={sub}>
                            <p className="px-8 pt-5 pb-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">{sub}</p>
                            {grouped[cat][sub].map(item => (
                                <div key={item.id} className="px-8 py-4 flex items-center justify-between gap-4 border-t border-slate-50 hover:bg-slate-50/60">
                                    <div className="min-w-0">
                                        <p className="font-black text-slate-800 text-sm">{item.name}
                                            <span className="ml-3 text-[10px] font-black uppercase tracking-widest text-slate-400">{item.defaultUnit}</span>
                                        </p>
                                        {(item.aliases && item.aliases.length > 0) && <p className="text-[11px] text-slate-400 font-medium truncate">Also: {item.aliases.join(', ')}</p>}
                                        {(item.variants && item.variants.length > 0) && <p className="text-[11px] text-slate-400 font-medium truncate">Options: {item.variants.join(' / ')}</p>}
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        {showHidden ? (
                                            <button onClick={() => handleRestore(item)} className="px-4 py-2 rounded-xl border border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-white">Restore</button>
                                        ) : (<>
                                            <button aria-label={`Edit ${item.name}`} onClick={() => { setEditing(item); setIsModalOpen(true); }} className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-white"><Pencil size={16} /></button>
                                            <button aria-label={`${item.starterKey ? 'Hide' : 'Delete'} ${item.name}`} onClick={() => handleRemove(item)} className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-white">
                                                {item.starterKey ? <EyeOff size={16} /> : <Trash2 size={16} />}
                                            </button>
                                        </>)}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            ))}

            {/* Add / edit */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-xl rounded-[2.5rem] p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
                        <h3 className="text-2xl font-black text-slate-900 mb-6">{editing ? 'Edit item' : 'Add catalog item'}</h3>
                        <form onSubmit={handleSave} className="space-y-5" key={editing?.id || 'new'}>
                            <div><label className={label}>Name</label><input name="name" required defaultValue={editing?.name} className={field} placeholder="e.g. Rump Steak" /></div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className={label}>Category</label>
                                    <select name="category" defaultValue={editing?.category || 'Beef'} className={field}>
                                        {catalogService.getTypes().map(c => <option key={c} value={c}>{c}</option>)}
                                    </select></div>
                                <div><label className={label}>Sold by</label>
                                    <select name="unit" defaultValue={editing?.defaultUnit || 'kg'} className={field}>
                                        <option value="kg">Weight (kg)</option><option value="unit">Unit (each)</option><option value="pack">Pack</option>
                                    </select></div>
                            </div>
                            <div><label className={label}>Group (optional)</label><input name="subcategory" defaultValue={editing?.subcategory} className={field} placeholder="e.g. Braai / Grilling Cuts" /></div>
                            <div><label className={label}>Other names (separate with commas)</label><input name="aliases" defaultValue={(editing?.aliases || []).join(', ')} className={field} placeholder="e.g. Tenderloin, Fillet" /></div>
                            <div><label className={label}>Options (separate with commas)</label><input name="variants" defaultValue={(editing?.variants || []).join(', ')} className={field} placeholder="e.g. Bone-in, Boneless" /></div>
                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => { setIsModalOpen(false); setEditing(null); }} className="flex-1 py-4 rounded-2xl border border-slate-200 font-black text-xs uppercase tracking-widest text-slate-500 hover:bg-slate-50">Cancel</button>
                                <button type="submit" disabled={busy} className="flex-1 py-4 rounded-2xl bg-slate-900 text-white font-black text-xs uppercase tracking-widest hover:bg-slate-700 disabled:opacity-50">{editing ? 'Save changes' : 'Add item'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
