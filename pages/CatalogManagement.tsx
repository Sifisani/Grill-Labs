
import React, { useState, useEffect, useRef } from 'react';
import { db } from '../services/db';
import { MasterCatalogItem } from '../types';
import { Toast } from '../components/Toast';
import { catalogService } from '../services/catalogService';

export const CatalogManagement: React.FC = () => {
  const [catalogItems, setCatalogItems] = useState<MasterCatalogItem[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [toast, setToast] = useState<any>(null);
  const [version, setVersion] = useState(0);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const load = () => {
        setCatalogItems(db.getMasterCatalog());
        setVersion(db.getCatalogVersion());
    };
    load();
    return db.subscribe(load);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
  };

  const handleAddItem = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedFile) {
        setToast({ msg: 'Please select an image', type: 'error' });
        return;
    }

    setIsUploading(true);
    const formData = new FormData(e.currentTarget);
    const tagsString = formData.get('tags') as string;
    const tags = tagsString.split(',').map(t => t.trim().toLowerCase()).filter(t => t !== '');

    try {
        const imageUrl = await db.uploadCatalogImage(selectedFile, (p) => setUploadProgress(p));
        
        await db.addToMasterCatalog({
            name: formData.get('name') as string,
            type: formData.get('type') as string,
            tags,
            imageUrl,
            uom: formData.get('uom') as 'kg' | 'unit',
            isVerified: true
        });

        setIsModalOpen(false);
        setPreviewUrl(null);
        setSelectedFile(null);
        setToast({ msg: 'Item added and version bumped!', type: 'success' });
    } catch (err: any) {
        setToast({ msg: err.message || 'Upload failed', type: 'error' });
    } finally {
        setIsUploading(false);
        setUploadProgress(0);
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
                      <p className="text-[10px] font-black text-primary-600 uppercase tracking-widest mb-1">{item.type}</p>
                      <h4 className="font-black text-slate-800 text-lg leading-tight mb-3">{item.name}</h4>
                      
                      <div className="flex flex-wrap gap-1.5 mt-auto">
                          {item.tags.map((tag, i) => (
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
                    onClick={() => fileInputRef.current?.click()}
                    className={`aspect-square rounded-[2.5rem] border-4 border-dashed transition-all flex flex-col items-center justify-center cursor-pointer overflow-hidden relative ${previewUrl ? 'border-primary-500 shadow-premium' : 'border-slate-100 hover:border-slate-300 bg-slate-50'}`}
                >
                    {previewUrl ? (
                        <img src={previewUrl} className="w-full h-full object-cover" alt="" />
                    ) : (
                        <>
                            <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center text-3xl text-slate-300 shadow-sm mb-4"><i className="fas fa-image"></i></div>
                            <p className="text-sm font-black text-slate-400 uppercase tracking-widest">Select Item Photo</p>
                            <p className="text-[10px] text-slate-300 mt-2">Professional lighting recommended</p>
                        </>
                    )}
                    <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
                </div>
                {isUploading && (
                    <div className="mt-8 space-y-3">
                        <div className="flex justify-between items-center text-[10px] font-black text-slate-400 uppercase">
                            <span>Uploading to Firebase...</span>
                            <span>{Math.round(uploadProgress)}%</span>
                        </div>
                        <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-primary-600 transition-all duration-300" style={{ width: `${uploadProgress}%` }}></div>
                        </div>
                    </div>
                )}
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
                            <select name="type" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold">
                                {catalogService.getTypes().map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Default Unit</label>
                            <select name="uom" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 outline-none focus:ring-2 focus:ring-primary-500 font-bold">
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
                        <button type="submit" disabled={isUploading} className="flex-[2] bg-slate-950 text-white py-5 rounded-2xl font-black shadow-premium hover:bg-primary-600 transition-all uppercase tracking-widest text-xs disabled:opacity-50">CURATE & PUBLISH</button>
                    </div>
                </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
