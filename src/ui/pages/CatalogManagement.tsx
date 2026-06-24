
import React, { useState, useEffect, useRef } from 'react';
import { db } from '@infra/db';
import { MasterCatalogItem } from '@core/domain/types';
import { Toast } from '@ui/components/Toast';
import { catalogService } from '@infra/services/catalogService';

export const CatalogManagement: React.FC = () => {
  const [catalogItems, setCatalogItems] = useState<MasterCatalogItem[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toast, setToast] = useState<any>(null);
  const [version, setVersion] = useState(0);
  
  // Form State
  const [selectedType, setSelectedType] = useState('Beef');
  
  useEffect(() => {
    const load = () => {
        setCatalogItems(db.getMasterCatalog());
        setVersion(db.getCatalogVersion());
    };
    load();
    return db.subscribe(load);
  }, []);

  const handleAddItem = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const tagsString = formData.get('tags') as string;
    const tags = tagsString.split(',').map(t => t.trim().toLowerCase()).filter(t => t !== '');
    const category = formData.get('category') as string;

    try {
        // CTO: Use static image based on category to save bandwidth
        const imageUrl = catalogService.getStaticImage(category);
        
        await db.addToMasterCatalog({
            name: formData.get('name') as string,
            category,
            tags,
            imageUrl,
            defaultUnit: formData.get('unit') as 'kg' | 'unit',
            isVerified: true
        });

        setIsModalOpen(false);
        setToast({ msg: 'Item added and version bumped!', type: 'success' });
    } catch (err: any) {
        setToast({ msg: err.message || 'Upload failed', type: 'error' });
    }
  };

  const handleDelete = async (id: string) => {
      if (window.confirm("Delete this curated item? This will force a catalog update for all users.")) {
          await db.deleteFromMasterCatalog(id);
          setToast({ msg: 'Item purged and version bumped', type: 'success' });
      }
  };

  return (
    <div className="space-y-8 pb-20">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 animate-slide-up">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h2 className="text-3xl font-black text-slate-900 tracking-tight">Master Curator</h2>
            <div className="bg-slate-900 text-white px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                v{version}
            </div>
          </div>
          <p className="text-slate-500 font-medium tracking-wide">Optimized enterprise catalog syncing active</p>
        </div>
        <div className="flex gap-4">
            <button 
                onClick={async () => {
                    await db.migrateInventorySchema();
                    setToast({ msg: 'Inventory schema migrated successfully.', type: 'success' });
                }}
                className="bg-primary-50 text-primary-600 px-6 py-3 rounded-2xl font-black text-xs border border-primary-100 shadow-sm hover:bg-primary-100 transition-all flex items-center gap-2"
            >
                <i className="fas fa-database"></i> MIGRATE SCHEMA
            </button>
            <button 
                onClick={() => window.location.reload()}
                className="bg-white text-slate-900 px-6 py-3 rounded-2xl font-black text-xs border border-slate-200 shadow-sm hover:bg-slate-50 transition-all flex items-center gap-2"
            >
                <i className="fas fa-sync-alt"></i> SYNC REFRESH
            </button>
            <button onClick={() => setIsModalOpen(true)} className="bg-primary-600 text-white px-8 py-3 rounded-2xl font-black text-xs shadow-premium hover:bg-primary-700 transition-all flex items-center gap-3">
                <i className="fas fa-plus"></i> CURATE ASSET
            </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
          {catalogItems.map(item => (
              <div key={item.id} className="bg-white rounded-[2.5rem] shadow-premium border border-slate-100 p-3 group flex flex-col animate-slide-up">
                  <div className="aspect-square rounded-[2rem] bg-slate-50 overflow-hidden relative mb-4 shadow-inner">
                      <img src={item.imageUrl} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" alt="" />
                      <div className="absolute top-4 left-4 bg-white/90 backdrop-blur px-3 py-1.5 rounded-2xl shadow-sm border border-white/50 flex items-center gap-2">
                          <i className="fas fa-check-circle text-primary-600 text-[10px]"></i>
                          <span className="text-[9px] font-black uppercase text-slate-800 tracking-widest">Verified</span>
                      </div>
                      <button 
                        onClick={() => handleDelete(item.id)}
                        className="absolute bottom-4 right-4 w-10 h-10 bg-white/90 text-red-500 rounded-full flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-all hover:bg-red-50"
                      >
                          <i className="fas fa-trash-alt"></i>
                      </button>
                  </div>
                  <div className="px-4 pb-6 flex-1 flex flex-col">
                      <p className="text-[10px] font-black text-primary-600 uppercase tracking-widest mb-1">{item.category}</p>
                      <h4 className="font-black text-slate-800 text-lg leading-tight mb-3">{item.name}</h4>
                      
                      <div className="flex flex-wrap gap-1.5 mt-auto">
                          {(item.tags || []).map((tag, i) => (
                              <span key={i} className="text-[8px] font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded-lg">#{tag}</span>
                          ))}
                      </div>
                  </div>
              </div>
          ))}

          {catalogItems.length === 0 && (
              <div className="col-span-full py-32 text-center opacity-20">
                  <i className="fas fa-cloud-upload-alt text-8xl mb-6"></i>
                  <p className="text-2xl font-black uppercase tracking-[0.2em]">Asset collection is empty</p>
              </div>
          )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-2xl flex items-center justify-center p-6 animate-[fadeIn_0.3s]">
          <div className="bg-white rounded-[3rem] p-12 max-w-4xl w-full shadow-2xl animate-pop max-h-[95vh] flex flex-col md:flex-row gap-12">
            <div className="flex-1">
                <div 
                    className="aspect-square rounded-[2.5rem] border-4 border-slate-100 bg-slate-50 overflow-hidden relative shadow-inner"
                >
                    <img src={catalogService.getStaticImage(selectedType)} className="w-full h-full object-cover" alt="Category Preview" />
                    <div className="absolute bottom-0 inset-x-0 bg-slate-900/80 backdrop-blur p-4 text-center">
                        <p className="text-[10px] font-black text-white uppercase tracking-widest">Static Category Asset</p>
                    </div>
                </div>
                <div className="mt-6 text-center">
                    <p className="text-xs text-slate-400 font-medium">
                        <i className="fas fa-info-circle mr-2"></i>
                        Image assigned automatically based on category to optimize performance.
                    </p>
                </div>
            </div>

            <div className="flex-1 flex flex-col">
                <div className="flex justify-between items-center mb-8">
                    <h3 className="text-2xl font-black text-slate-900">Asset Metadata</h3>
                    <button onClick={() => setIsModalOpen(false)} className="text-slate-300 hover:text-slate-950"><i className="fas fa-times text-xl"></i></button>
                </div>
                <form onSubmit={handleAddItem} className="space-y-6 flex-1">
                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Professional Item Name</label>
                        <input required name="name" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-black text-slate-800" placeholder="e.g. Premium Beef T-Bone Steak" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Category</label>
                            <select 
                                name="category" 
                                value={selectedType}
                                onChange={(e) => setSelectedType(e.target.value)}
                                className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold"
                            >
                                {catalogService.getTypes().map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Default Unit</label>
                            <select name="unit" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold">
                                <option value="kg">kilograms (kg)</option>
                                <option value="unit">units (ea)</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Semantic Tags (Comma separated)</label>
                        <input required name="tags" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-slate-600" placeholder="braai, steak, red meat, beef" />
                    </div>
                    <div className="pt-10 flex gap-4 mt-auto">
                        <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-5 font-black text-slate-400 uppercase text-xs">Cancel</button>
                        <button type="submit" className="flex-[2] bg-slate-950 text-white py-5 rounded-2xl font-black shadow-premium hover:bg-primary-600 transition-all uppercase tracking-widest text-xs">CURATE & PUBLISH</button>
                    </div>
                </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
