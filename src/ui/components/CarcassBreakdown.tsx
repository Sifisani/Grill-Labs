import React, { useState, useEffect, useContext } from 'react';
import { db } from '@infra/db';
import { InventoryItem, MasterCatalogItem } from '@core/domain/types';
import { Toast } from '../components/Toast';
import { useAuthStore } from '@infra/store/authStore';

interface CarcassBreakdownProps {
    selectedButcheryId: string;
    onClose: () => void;
    onSuccess: () => void;
}

// Standard Yield Ratios (Industry Averages)
const YIELD_TEMPLATES = {
    'Beef': [
        { name: 'Stewing Beef', ratio: 0.35, priceMultiplier: 0.9 },
        { name: 'T-Bone Steak', ratio: 0.10, priceMultiplier: 1.8 },
        { name: 'Rump Steak', ratio: 0.10, priceMultiplier: 1.6 },
        { name: 'Mince', ratio: 0.20, priceMultiplier: 1.1 },
        { name: 'Boerewors', ratio: 0.15, priceMultiplier: 1.2 },
        { name: 'Soup Bones', ratio: 0.10, priceMultiplier: 0.3 }
    ],
    'Pork': [
        { name: 'Pork Chops', ratio: 0.25, priceMultiplier: 1.5 },
        { name: 'Pork Stew', ratio: 0.30, priceMultiplier: 0.9 },
        { name: 'Pork Belly', ratio: 0.15, priceMultiplier: 1.4 },
        { name: 'Ribs', ratio: 0.10, priceMultiplier: 1.6 },
        { name: 'Sausage', ratio: 0.20, priceMultiplier: 1.1 }
    ],
    'Lamb': [
        { name: 'Lamb Chops', ratio: 0.30, priceMultiplier: 1.7 },
        { name: 'Lamb Stew', ratio: 0.30, priceMultiplier: 1.0 },
        { name: 'Leg of Lamb', ratio: 0.20, priceMultiplier: 1.5 },
        { name: 'Ribs', ratio: 0.10, priceMultiplier: 1.4 },
        { name: 'Offal', ratio: 0.10, priceMultiplier: 0.5 }
    ]
};

export const CarcassBreakdown: React.FC<CarcassBreakdownProps> = ({ selectedButcheryId, onClose, onSuccess }) => {
    const { user } = useAuthStore();
    const [step, setStep] = useState(1); // 1: Input, 2: Breakdown
    const [animalType, setAnimalType] = useState<'Beef' | 'Pork' | 'Lamb'>('Beef');
    const [totalCost, setTotalCost] = useState<number>(0);
    const [totalWeight, setTotalWeight] = useState<number>(0);
    const [targetMargin, setTargetMargin] = useState<number>(30);
    
    const [catalogItems, setCatalogItems] = useState<MasterCatalogItem[]>([]);
    const [selectedCuts, setSelectedCuts] = useState<any[]>([...YIELD_TEMPLATES['Beef']]);
    const [isAddingCut, setIsAddingCut] = useState(false);

    const [breakdown, setBreakdown] = useState<any[]>([]);
    const [toast, setToast] = useState<any>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        const load = () => setCatalogItems(db.getCatalog() as any);
        load();
        return db.subscribe(load);
    }, []);

    const handleAnimalTypeChange = (type: 'Beef' | 'Pork' | 'Lamb') => {
        setAnimalType(type);
        setSelectedCuts([...YIELD_TEMPLATES[type]]);
        setIsAddingCut(false);
    };

    const handleRemoveCut = (index: number) => {
        const updated = [...selectedCuts];
        updated.splice(index, 1);
        setSelectedCuts(updated);
    };

    const handleAddCut = (name: string) => {
        if (!name) return;
        const newCut = { name, ratio: 0, priceMultiplier: 1.0 };
        setSelectedCuts([...selectedCuts, newCut]);
        setIsAddingCut(false);
    };

    // Calculate Breakdown based on inputs
    useEffect(() => {
        if (totalCost > 0 && totalWeight > 0 && selectedCuts.length > 0) {
            const costPerKg = totalCost / totalWeight;
            const targetRevenue = totalCost * (1 + (targetMargin / 100));
            const targetAvgPrice = targetRevenue / totalWeight;

            const totalRatio = selectedCuts.reduce((sum, cut) => sum + (cut.ratio || 0), 0);
            
            // Distribute prices based on multipliers to hit target revenue
            const calculated = selectedCuts.map(cut => {
                const effectiveRatio = totalRatio > 0 ? (cut.ratio || 0) / totalRatio : 1 / selectedCuts.length;
                const weight = totalWeight * effectiveRatio;
                const suggestedPrice = targetAvgPrice * (cut.priceMultiplier || 1.0);
                
                return {
                    ...cut,
                    weight: parseFloat(weight.toFixed(2)),
                    price: parseFloat(suggestedPrice.toFixed(2)),
                    cost: parseFloat(costPerKg.toFixed(2)), // Uniform cost allocation
                    revenue: weight * suggestedPrice
                };
            });

            setBreakdown(calculated);
        }
    }, [totalCost, totalWeight, targetMargin, selectedCuts]);

    const handlePriceChange = (index: number, newPrice: number) => {
        const updated = [...breakdown];
        updated[index].price = newPrice;
        updated[index].revenue = updated[index].weight * newPrice;
        setBreakdown(updated);
    };

    const handleWeightChange = (index: number, newWeight: number) => {
        const updated = [...breakdown];
        updated[index].weight = newWeight;
        updated[index].revenue = updated[index].weight * updated[index].price;
        setBreakdown(updated);
    };

    const projectedRevenue = breakdown.reduce((sum, item) => sum + (item.weight * item.price), 0);
    const projectedProfit = projectedRevenue - totalCost;
    const projectedMargin = totalCost > 0 ? (projectedProfit / projectedRevenue) * 100 : 0;

    const commitStock = async () => {
        if (!user) {
            setToast({ msg: 'You must be logged in to perform this action', type: 'error' });
            return;
        }

        setIsSubmitting(true);
        try {
            // 1. Create Batch Record (Optional for future, for now just log)
            console.log(`Processing Carcass: ${animalType} - R${totalCost}`);

            // 2. Add/Update Inventory Items
            const batchId = `BATCH-${Date.now()}`;
            
            for (const item of breakdown) {
                // Check if item exists to update, or create new
                // For MVP, we'll just add to inventory with a specific naming convention or match existing?
                // Better: Try to match existing items by name & type, else create.
                
                const existingItems = db.getInventory(selectedButcheryId);
                const match = existingItems.find(i => i.name === item.name && i.category === animalType);

                if (match) {
                    await db.updateInventoryWithLog(match.id, {
                        stockDelta: item.weight, // added on top of whatever the stock is now
                        costPrice: item.cost, // Update weighted average cost? For now, overwrite or simple avg?
                        // Let's keep it simple: Update cost to this batch cost.
                        sellingPrice: item.price // Update selling price to suggested? Maybe optional?
                    }, user, 'receive_stock');
                } else {
                    await db.addInventoryItem({
                        butcheryId: selectedButcheryId,
                        name: item.name,
                        category: animalType,
                        currentStock: item.weight,
                        sellingPrice: item.price,
                        costPrice: item.cost,
                        minStock: 5,
                        maxStock: 100,
                        unit: 'kg',
                        supplierInfo: `Carcass Batch ${new Date().toLocaleDateString()}`
                    }, user);
                }
            }

            setToast({ msg: 'Carcass processed & stock updated!', type: 'success' });
            setTimeout(() => {
                onSuccess();
                onClose();
            }, 1500);

        } catch (err) {
            console.error(err);
            setToast({ msg: 'Failed to process carcass', type: 'error' });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[150] bg-slate-950/90 backdrop-blur-xl flex items-center justify-center p-4 animate-[fadeIn_0.3s]">
            {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
            
            <div className="bg-white rounded-[3rem] w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] animate-pop">
                {/* Header */}
                <div className="bg-slate-900 p-8 flex justify-between items-center shrink-0">
                    <div>
                        <h2 className="text-3xl font-black text-white tracking-tight">Carcass Yield Engine</h2>
                        <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
                            {step === 1 ? 'Step 1: Input Cost & Weight' : 'Step 2: Optimize Pricing Strategy'}
                        </p>
                    </div>
                    <button onClick={onClose} className="w-10 h-10 rounded-full bg-white/10 text-white hover:bg-white/20 flex items-center justify-center transition-colors">
                        <i className="fas fa-times"></i>
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto bg-slate-50 p-8">
                    {step === 1 ? (
                        <div className="max-w-2xl mx-auto space-y-8">
                            <div className="grid grid-cols-3 gap-4">
                                {['Beef', 'Pork', 'Lamb'].map(type => (
                                    <button 
                                        key={type}
                                        onClick={() => handleAnimalTypeChange(type as any)}
                                        className={`p-6 rounded-[2rem] border-2 transition-all flex flex-col items-center gap-3 ${animalType === type ? 'bg-primary-600 border-primary-600 text-white shadow-xl scale-105' : 'bg-white border-slate-200 text-slate-400 hover:border-slate-300'}`}
                                    >
                                        <i className={`fas ${type === 'Beef' ? 'fa-drumstick-bite' : type === 'Pork' ? 'fa-bacon' : 'fa-bone'} text-3xl`}></i>
                                        <span className="font-black text-sm uppercase tracking-widest">{type}</span>
                                    </button>
                                ))}
                            </div>

                            <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 space-y-6">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Total Carcass Cost (R)</label>
                                    <input 
                                        type="number" 
                                        autoFocus
                                        className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-3xl font-black text-slate-900 outline-none focus:ring-2 focus:ring-primary-500"
                                        placeholder="0.00"
                                        value={totalCost || ''}
                                        onChange={e => setTotalCost(parseFloat(e.target.value))}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Total Weight (kg)</label>
                                        <input 
                                            type="number" 
                                            className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-2xl font-black text-slate-900 outline-none focus:ring-2 focus:ring-primary-500"
                                            placeholder="0.00"
                                            value={totalWeight || ''}
                                            onChange={e => setTotalWeight(parseFloat(e.target.value))}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Target Margin (%)</label>
                                        <input 
                                            type="number" 
                                            className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-2xl font-black text-slate-900 outline-none focus:ring-2 focus:ring-primary-500"
                                            value={targetMargin}
                                            onChange={e => setTargetMargin(parseFloat(e.target.value))}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 space-y-6">
                                <div className="flex justify-between items-center mb-2">
                                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Selected Cuts</h3>
                                    <button onClick={() => setIsAddingCut(true)} className="text-[10px] font-black text-primary-600 uppercase tracking-widest hover:text-primary-700 flex items-center gap-1">
                                        <i className="fas fa-plus"></i> Customize Cuts
                                    </button>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {selectedCuts.map((cut, idx) => (
                                        <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 flex items-center gap-3">
                                            <span className="text-xs font-bold text-slate-700">{cut.name}</span>
                                            <button onClick={() => handleRemoveCut(idx)} className="text-slate-400 hover:text-red-500 transition-colors">
                                                <i className="fas fa-times"></i>
                                            </button>
                                        </div>
                                    ))}
                                    {selectedCuts.length === 0 && (
                                        <p className="text-xs text-slate-400 font-bold italic w-full">No cuts selected. Please add cuts to proceed.</p>
                                    )}
                                </div>
                                {isAddingCut && (
                                    <div className="mt-4 p-5 bg-slate-50 rounded-2xl border border-slate-200 animate-[fadeIn_0.2s]">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Select from Master Catalog</label>
                                        <select 
                                            className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-primary-500 font-bold text-slate-700 text-sm"
                                            onChange={(e) => handleAddCut(e.target.value)}
                                            defaultValue=""
                                        >
                                            <option value="" disabled>Choose a cut...</option>
                                            {catalogItems.filter(i => i.category === animalType && !selectedCuts.find(sc => sc.name === i.name)).map(item => (
                                                <option key={item.id} value={item.name}>{item.name}</option>
                                            ))}
                                        </select>
                                        <button onClick={() => setIsAddingCut(false)} className="mt-4 text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-slate-600">Cancel</button>
                                    </div>
                                )}
                            </div>

                            <button 
                                disabled={!totalCost || !totalWeight || selectedCuts.length === 0}
                                onClick={() => setStep(2)}
                                className="w-full py-6 bg-slate-900 text-white rounded-[2rem] font-black shadow-premium hover:bg-primary-600 transition-all uppercase tracking-widest text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Calculate Yield Strategy <i className="fas fa-arrow-right ml-2"></i>
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-col h-full">
                            {/* Stats Bar */}
                            <div className="grid grid-cols-4 gap-4 mb-8">
                                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Cost / kg</p>
                                    <p className="text-xl font-black text-slate-900">R{(totalCost / totalWeight).toFixed(2)}</p>
                                </div>
                                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Proj. Revenue</p>
                                    <p className="text-xl font-black text-slate-900">R{projectedRevenue.toFixed(0)}</p>
                                </div>
                                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Proj. Profit</p>
                                    <p className={`text-xl font-black ${projectedProfit > 0 ? 'text-green-500' : 'text-red-500'}`}>R{projectedProfit.toFixed(0)}</p>
                                </div>
                                <div className={`p-4 rounded-2xl border shadow-sm ${projectedMargin >= targetMargin ? 'bg-green-50 border-green-200' : 'bg-amber-50 border-amber-200'}`}>
                                    <p className={`text-[9px] font-black uppercase tracking-widest ${projectedMargin >= targetMargin ? 'text-green-600' : 'text-amber-600'}`}>Net Margin</p>
                                    <p className={`text-xl font-black ${projectedMargin >= targetMargin ? 'text-green-700' : 'text-amber-700'}`}>{projectedMargin.toFixed(1)}%</p>
                                </div>
                            </div>

                            {/* Breakdown Table */}
                            <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-200 overflow-hidden flex-1">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-50 border-b border-slate-100">
                                        <tr>
                                            <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Cut Name</th>
                                            <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest w-32">Weight (kg)</th>
                                            <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest w-32">Price / kg</th>
                                            <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Total Value</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {breakdown.map((item, idx) => (
                                            <tr key={idx} className="hover:bg-slate-50/50 transition-colors group">
                                                <td className="px-6 py-4 font-bold text-slate-800 text-sm">{item.name}</td>
                                                <td className="px-6 py-4">
                                                    <input 
                                                        type="number" 
                                                        className="w-20 bg-slate-100 border-none rounded-lg px-2 py-1 text-center font-bold text-slate-900 focus:ring-2 focus:ring-primary-500 text-xs"
                                                        value={item.weight}
                                                        onChange={e => handleWeightChange(idx, parseFloat(e.target.value))}
                                                    />
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-1">
                                                        <span className="text-xs font-bold text-slate-400">R</span>
                                                        <input 
                                                            type="number" 
                                                            className="w-20 bg-white border border-slate-200 rounded-lg px-2 py-1 text-center font-bold text-slate-900 focus:ring-2 focus:ring-primary-500 text-xs shadow-sm"
                                                            value={item.price}
                                                            onChange={e => handlePriceChange(idx, parseFloat(e.target.value))}
                                                        />
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-right font-black text-slate-900 text-sm">
                                                    R{item.revenue.toFixed(0)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="mt-8 flex gap-4">
                                <button onClick={() => setStep(1)} className="px-8 py-5 font-black text-slate-400 uppercase text-xs tracking-widest hover:text-slate-900 transition-colors">Back</button>
                                <button 
                                    onClick={commitStock}
                                    disabled={isSubmitting}
                                    className="flex-1 bg-slate-950 text-white py-5 rounded-[2rem] font-black shadow-premium hover:bg-primary-600 transition-all uppercase tracking-widest text-xs flex items-center justify-center gap-3"
                                >
                                    {isSubmitting ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-check-circle"></i>}
                                    Process Batch & Update Stock
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
