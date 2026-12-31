'use client';

import { siteConfig } from "@/lib/site-config"
import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { TebexMapping } from '@/types/tebex-mapping';
import { TebexPackage } from '@/types/tebex';
import { createTebexMapping, deleteTebexMapping, updatePackageColor, updatePackagePrice, configureTebexPackage, updatePackagePerks } from '@/app/actions/tebex-actions';
import { GamerCard, GamerButton, GamerHeader, GamerBadge } from '@/components/ui/gamer-ui';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Trash2, Plus, Package, Layers, Save, Palette, ListPlus, Wand2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

interface MappingManagerProps {
    initialMappings: TebexMapping[];
    availablePackages: TebexPackage[];
}

interface ActionItem {
    id: string; // Temp ID for UI
    type: string;
    data: string;
}

export function MappingManager({ initialMappings, availablePackages }: MappingManagerProps) {
    const router = useRouter();
    // Mappings state
    const [mappings, setMappings] = useState<TebexMapping[]>(initialMappings);
    const [loading, setLoading] = useState(false);

    // Sync state with props
    useEffect(() => {
        setMappings(initialMappings);
    }, [initialMappings]);

    // Group mappings by Package ID
    const groupedMappings = useMemo(() => {
        const groups = new Map<number, { name: string, color: string, commands: TebexMapping[] }>();

        mappings.forEach(m => {
            // Default to white if no color
            const current = groups.get(m.package_id) || { name: m.package_name || 'Unknown Package', color: m.rank_color || '#ffffff', commands: [] };
            // Update name if we found a non-null one
            if (m.package_name && current.name === 'Unknown Package') current.name = m.package_name;
            // Update color if we found one (prefer non-default if mixing rows, though all should be sync)
            if (m.rank_color && current.color === '#ffffff') current.color = m.rank_color;

            current.commands.push(m);
            groups.set(m.package_id, current);
        });

        return Array.from(groups.entries()).map(([id, data]) => ({
            id,
            name: data.name,
            color: data.color,
            commands: data.commands
        }));
    }, [mappings]);

    // Add New Package Form State
    const [selectedPkgId, setSelectedPkgId] = useState<string>('');
    const [newPkgName, setNewPkgName] = useState('');
    const [newPkgColor, setNewPkgColor] = useState('#ffffff');
    const [newPkgPrice, setNewPkgPrice] = useState('0');

    // Action Queue State
    const [newActions, setNewActions] = useState<ActionItem[]>([]);
    const [actionType, setActionType] = useState('ITEM');
    const [actionData, setActionData] = useState('');
    const [actionCount, setActionCount] = useState('1');

    // Perks State
    const [newPerks, setNewPerks] = useState<string[]>([]);
    const [perkInput, setPerkInput] = useState('');

    // Auto-fill name when package is selected
    useEffect(() => {
        if (selectedPkgId) {
            const pkg = availablePackages.find(p => p.id === parseInt(selectedPkgId));
            if (pkg) {
                setNewPkgName(pkg.name);
            }
        } else {
            setNewPkgName(''); // Clear name if no package is selected
        }
    }, [selectedPkgId, availablePackages]);

    // Add action to local queue
    const handleAddActionToQueue = () => {
        if (!actionData) {
            toast.error("Please enter action data");
            return;
        }

        let finalData = actionData;
        if (actionType === 'ITEM') {
            finalData = `${actionData},${actionCount}`;
        }

        setNewActions(prev => [
            ...prev,
            { id: Math.random().toString(36).substr(2, 9), type: actionType, data: finalData }
        ]);
        setActionData(''); // Clear input
        setActionCount('1');
    };

    const handleRemoveActionFromQueue = (id: string) => {
        setNewActions(prev => prev.filter(a => a.id !== id));
    };

    const handleRegisterPackage = async () => {
        if (!selectedPkgId) {
            toast.error("Please select a package");
            return;
        }
        if (newActions.length === 0) {
            toast.error("Please add at least one action");
            return;
        }

        setLoading(true);
        try {
            await configureTebexPackage(
                parseInt(selectedPkgId),
                newPkgName,
                newPkgColor,
                newActions.map(a => ({ type: a.type, data: a.data })),
                parseFloat(newPkgPrice),
                newPerks
            );

            toast.success("Package configured successfully");

            // Reset Form properly
            setSelectedPkgId('');
            setNewPkgName('');
            setNewPkgColor('#ffffff');
            setNewPkgPrice('0');
            setNewActions([]);
            setNewPerks([]);
            setPerkInput('');

            router.refresh();
        } catch (error: any) {
            toast.error(error.message || "Failed to register package");
        } finally {
            setLoading(false);
        }
    };

    // Add Command to Existing Package State
    const [addCmdPkgId, setAddCmdPkgId] = useState<number | null>(null);
    const [addCmdType, setAddCmdType] = useState('ITEM');
    const [addCmdData, setAddCmdData] = useState('');
    const [addCmdCount, setAddCmdCount] = useState('1');

    const handleCreateMapping = async (pkgId: number, pkgName: string, type: string, data: string, color: string) => {
        if (!pkgId || !data) {
            toast.error("Package ID and Command Data are required");
            return false;
        }

        let finalData = data;
        if (type === 'ITEM') {
            finalData = `${data},${addCmdCount}`;
        }

        setLoading(true);
        try {
            const formData = new FormData();
            formData.append('package_id', pkgId.toString());
            formData.append('package_name', pkgName);
            formData.append('command_type', type);
            formData.append('command_data', finalData);
            formData.append('rank_color', color);

            await createTebexMapping(formData);
            toast.success("Command added successfully");

            setAddCmdData('');
            setAddCmdCount('1');

            router.refresh();
            return true;
        } catch (error: any) {
            toast.error(error.message || "Failed to add mapping");
            return false;
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateColor = async (pkgId: number, color: string) => {
        try {
            await updatePackageColor(pkgId, color);
            toast.success("Rank color updated");
            // Optimistic update
            setMappings(prev => prev.map(m => m.package_id === pkgId ? { ...m, rank_color: color } : m));
            router.refresh();
        } catch (error: any) {
            toast.error(error.message || "Failed to update color");
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Are you sure you want to delete this command?")) return;
        try {
            await deleteTebexMapping(id);
            toast.success("Command deleted");
            setMappings(prev => prev.filter(m => m.id !== id));
            router.refresh();
        } catch (error: any) {
            toast.error(error.message);
        }
    };

    const getBadgeVariant = (type: string) => {
        switch (type) {
            case 'ROLE': return 'gold';
            case 'MONEY': return 'positive';
            default: return 'neutral';
        }
    };

    const formatCommandData = (type: string, data: string) => {
        if (type === 'ITEM' && data.includes(',')) {
            const [name, count] = data.split(',');
            return (
                <span>
                    {name} <span className="text-zinc-500">x{count}</span>
                </span>
            );
        }
        if (type === 'MONEY') return `$${parseInt(data).toLocaleString()}`;
        return data;
    };

    const handleUpdatePerks = async (pkgId: number, perks: string[]) => {
        try {
            await updatePackagePerks(pkgId, perks);
            toast.success("Package perks updated");
            setMappings(prev => prev.map(m => m.package_id === pkgId ? { ...m, perks_list: perks } : m));
            router.refresh();
        } catch (error: any) {
            toast.error(error.message || "Failed to update perks");
        }
    };

    return (
        <div className="space-y-8">
            {/* Add New Package Section */}
            {/* Add New Package Section - Redesigned */}
            <GamerCard className="overflow-hidden border-l-4 border-l-primary/50">
                <div className="p-6 bg-gradient-to-r from-primary/5 to-transparent">
                    <GamerHeader
                        title="Package Configuration"
                        subtitle="Link Tebex packages to in-game rewards"
                        icon={<Wand2 className="w-6 h-6 text-primary" />}
                    />
                </div>

                <div className="p-6 pt-0 space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* Left Column: Identity */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 text-primary font-bold uppercase text-xs tracking-widest mb-2">
                                <Package className="w-4 h-4" />
                                <span>Step 1: Identity</span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2 col-span-2">
                                    <Label>Select Package</Label>
                                    <Select value={selectedPkgId} onValueChange={setSelectedPkgId}>
                                        <SelectTrigger className="bg-zinc-950/50 h-10 border-white/10 focus:ring-primary/50">
                                            <SelectValue placeholder="Select a package..." />
                                        </SelectTrigger>
                                        <SelectContent className="max-h-[300px]">
                                            {availablePackages.length === 0 ? (
                                                <SelectItem value="none" disabled>No packages found</SelectItem>
                                            ) : (
                                                availablePackages.map(pkg => (
                                                    <SelectItem key={pkg.id} value={pkg.id.toString()}>
                                                        {pkg.name} ({pkg.id})
                                                    </SelectItem>
                                                ))
                                            )}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label>Name (Auto)</Label>
                                    <Input
                                        placeholder="Package Name"
                                        value={newPkgName}
                                        onChange={e => setNewPkgName(e.target.value)}
                                        className="bg-zinc-950/50 border-white/10"
                                        readOnly
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Rank Color</Label>
                                    <div className="flex gap-2">
                                        <div className="relative group">
                                            <Input
                                                type="color"
                                                value={newPkgColor}
                                                onChange={e => setNewPkgColor(e.target.value)}
                                                className="w-10 h-10 p-0 border-0 rounded overflow-hidden cursor-pointer"
                                            />
                                            <div className="absolute inset-0 rounded ring-1 ring-white/10 pointer-events-none" />
                                        </div>
                                        <Input
                                            value={newPkgColor}
                                            onChange={e => setNewPkgColor(e.target.value)}
                                            className="bg-zinc-950/50 flex-1 font-mono text-sm border-white/10 uppercase"
                                            placeholder="#ffffff"
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label>Custom Price ({siteConfig.currency})</Label>
                                    <Input
                                        type="number"
                                        placeholder="500"
                                        value={newPkgPrice}
                                        onChange={e => setNewPkgPrice(e.target.value)}
                                        className="bg-zinc-950/50 border-white/10"
                                    />
                                    <p className="text-xs text-zinc-500">Overrides purchasing price for milestone calculation.</p>
                                </div>

                                {/* Perks Section */}
                                <div className="space-y-4 pt-4 border-t border-white/5 col-span-2">
                                    <div className="flex items-center gap-2 text-primary font-bold uppercase text-xs tracking-widest">
                                        <Layers className="w-4 h-4" />
                                        <span>Step 3: Perks (Optional)</span>
                                    </div>
                                    <div className="flex gap-2">
                                        <Input
                                            placeholder="e.g. Permanent Rank, Special Title"
                                            value={perkInput}
                                            onChange={e => setPerkInput(e.target.value)}
                                            onKeyDown={e => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    if (perkInput.trim()) {
                                                        setNewPerks([...newPerks, perkInput.trim()]);
                                                        setPerkInput('');
                                                    }
                                                }
                                            }}
                                            className="bg-zinc-950/50 border-white/10 flex-1"
                                        />
                                        <GamerButton
                                            variant="secondary"
                                            onClick={() => {
                                                if (perkInput.trim()) {
                                                    setNewPerks([...newPerks, perkInput.trim()]);
                                                    setPerkInput('');
                                                }
                                            }}
                                            className="h-10 px-3"
                                        >
                                            <Plus className="w-4 h-4" />
                                        </GamerButton>
                                    </div>

                                    {newPerks.length > 0 && (
                                        <div className="flex flex-wrap gap-2 pt-2">
                                            {newPerks.map((perk, i) => (
                                                <GamerBadge key={i} variant="neutral" className="pl-2 pr-1 py-1 flex items-center gap-2 group/perk">
                                                    {perk}
                                                    <button
                                                        onClick={() => setNewPerks(newPerks.filter((_, idx) => idx !== i))}
                                                        className="text-zinc-500 hover:text-red-400 p-0.5 rounded-full hover:bg-black/20 transition-all"
                                                    >
                                                        <Trash2 className="w-3 h-3" />
                                                    </button>
                                                </GamerBadge>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Right Column: Actions */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 text-primary font-bold uppercase text-xs tracking-widest mb-2">
                                <Layers className="w-4 h-4" />
                                <span>Step 2: Rewards</span>
                            </div>

                            <div className="bg-zinc-950/30 rounded-lg border border-white/5 p-4 space-y-4">
                                {/* Action Input */}
                                <div className="flex gap-2 items-end">
                                    <div className="space-y-2 w-1/3">
                                        <Label>Type</Label>
                                        <Select value={actionType} onValueChange={setActionType}>
                                            <SelectTrigger className="bg-zinc-950/50 border-white/10 h-10"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="ITEM">Item</SelectItem>
                                                <SelectItem value="ROLE">Role</SelectItem>
                                                <SelectItem value="MONEY">Money</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2 flex-1">
                                        <Label>Data (ID/Name)</Label>
                                        <div className="flex gap-2">
                                            <Input
                                                placeholder={
                                                    actionType === 'ITEM' ? "Base.Axe" :
                                                        actionType === 'ROLE' ? "RoleName" :
                                                            actionType === 'MONEY' ? "5000" :
                                                                "Value"
                                                }
                                                value={actionData}
                                                onChange={e => setActionData(e.target.value)}
                                                className="bg-zinc-950/50 border-white/10 h-10 flex-1"
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        handleAddActionToQueue();
                                                    }
                                                }}
                                            />
                                            {actionType === 'ITEM' && (
                                                <div className="w-24 shrink-0">
                                                    <Input
                                                        type="number"
                                                        min="1"
                                                        placeholder="Qty"
                                                        value={actionCount}
                                                        onChange={e => setActionCount(e.target.value)}
                                                        className="bg-zinc-950/50 border-white/10 h-10"
                                                        onKeyDown={e => {
                                                            if (e.key === 'Enter') {
                                                                e.preventDefault();
                                                                handleAddActionToQueue();
                                                            }
                                                        }}
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <GamerButton onClick={handleAddActionToQueue} variant="secondary" className="h-10 px-3 shrink-0">
                                        <Plus className="w-4 h-4" />
                                    </GamerButton>
                                </div>

                                {/* Action List Preview */}
                                {newActions.length > 0 ? (
                                    <div className="space-y-2 max-h-[150px] overflow-y-auto pr-2 custom-scrollbar">
                                        {newActions.map((action, idx) => (
                                            <div key={action.id} className="flex items-center justify-between p-2 rounded bg-white/5 border border-white/5 animate-in fade-in slide-in-from-top-2 duration-200">
                                                <div className="flex items-center gap-2">
                                                    <GamerBadge variant={getBadgeVariant(action.type)} className="text-[10px] h-5 px-1.5">{action.type}</GamerBadge>
                                                    <span className="text-sm font-mono text-zinc-300">{formatCommandData(action.type, action.data)}</span>
                                                </div>
                                                <button onClick={() => handleRemoveActionFromQueue(action.id)} className="text-zinc-500 hover:text-red-400 transition-colors p-1">
                                                    <Trash2 className="w-3 h-3" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-[100px] border border-dashed border-white/10 rounded bg-white/5 text-zinc-500 text-xs">
                                        <ListPlus className="w-4 h-4 mb-1 opacity-50" />
                                        <span>Add at least one reward</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="pt-4 border-t border-white/5 flex justify-end">
                        <GamerButton
                            variant="primary"
                            className="w-full md:w-auto shadow-lg shadow-primary/20"
                            disabled={loading || !selectedPkgId || newActions.length === 0}
                            onClick={handleRegisterPackage}
                        >
                            <Save className="w-4 h-4 mr-2" />
                            {loading ? 'Saving...' : `Save Configuration (${newActions.length} Actions)`}
                        </GamerButton>
                    </div>
                </div>
            </GamerCard>

            <div className="relative">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                    <div className="w-full border-t border-white/10"></div>
                </div>
                <div className="relative flex justify-center">
                    <span className="bg-[#0a0a0f] px-4 text-sm text-zinc-500 font-display uppercase tracking-widest">Configured Packages</span>
                </div>
            </div>

            {/* List of Packages */}
            <div className="grid grid-cols-1 gap-6">
                {groupedMappings.length === 0 ? (
                    <div className="text-center py-12 text-zinc-600 italic">No packages configured yet.</div>
                ) : (
                    groupedMappings.map(group => (
                        <div key={group.id} className="rounded-xl overflow-hidden transition-all" style={{ borderColor: group.color === '#ffffff' ? undefined : `${group.color}40`, borderWidth: 1, borderStyle: 'solid' }}>
                            <GamerCard className="border-0 rounded-none h-full">
                                {/* Package Header */}
                                <div className="bg-white/5 p-4 flex items-center justify-between border-b border-white/5">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 rounded-lg" style={{ backgroundColor: group.color === '#ffffff' ? 'rgba(var(--primary), 0.1)' : `${group.color}20` }}>
                                            <Package className="w-5 h-5" style={{ color: group.color === '#ffffff' ? undefined : group.color }} />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                                <span style={{ color: group.color === '#ffffff' ? undefined : group.color }}>{group.name}</span>
                                                <span className="text-xs font-mono font-normal text-zinc-500 bg-black/30 px-2 py-0.5 rounded">ID: {group.id}</span>
                                            </h3>
                                            <p className="text-xs text-zinc-400">{group.commands.length} actions configured</p>
                                        </div>

                                        {/* Color Picker for Existing Package */}
                                        <div className="flex items-center gap-2 ml-4">
                                            <Label className="text-xs text-zinc-500">Color:</Label>
                                            <div className="flex items-center gap-1 bg-black/30 p-1 rounded border border-white/5">
                                                <input
                                                    type="color"
                                                    value={group.color}
                                                    onChange={(e) => handleUpdateColor(group.id, e.target.value)}
                                                    className="w-6 h-6 bg-transparent cursor-pointer border-none p-0"
                                                    title="Change Rank Color"
                                                />
                                            </div>
                                        </div>

                                        {/* Price Input for Existing Package */}
                                        <div className="flex items-center gap-2 ml-4">
                                            <Label className="text-xs text-zinc-500">Price ({siteConfig.currency}):</Label>
                                            <Input
                                                type="number"
                                                defaultValue={group.commands[0]?.custom_price || 0}
                                                onBlur={(e) => updatePackagePrice(group.id, parseFloat(e.target.value))}
                                                className="w-24 h-8 bg-zinc-950/50 border-white/10 text-xs"
                                                placeholder="0"
                                            />
                                        </div>

                                        {/* Perks Manager for Existing Package */}
                                        <Dialog>
                                            <DialogTrigger asChild>
                                                <button className="flex items-center gap-2 ml-4 text-xs text-zinc-500 hover:text-primary transition-colors">
                                                    <Plus className="w-3 h-3" />
                                                    Perks ({group.commands[0]?.perks_list?.length || 0})
                                                </button>
                                            </DialogTrigger>
                                            <DialogContent>
                                                <DialogHeader>
                                                    <DialogTitle>Manage Perks for {group.name}</DialogTitle>
                                                </DialogHeader>
                                                <div className="space-y-4 pt-4">
                                                    <div className="flex gap-2">
                                                        <Input
                                                            placeholder="Add perk..."
                                                            id={`perk-input-${group.id}`}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') {
                                                                    const val = (e.currentTarget as HTMLInputElement).value.trim();
                                                                    if (val) {
                                                                        const existing = group.commands[0]?.perks_list || [];
                                                                        handleUpdatePerks(group.id, [...existing, val]);
                                                                        (e.currentTarget as HTMLInputElement).value = '';
                                                                    }
                                                                }
                                                            }}
                                                            className="flex-1"
                                                        />
                                                        <GamerButton
                                                            variant="secondary"
                                                            onClick={() => {
                                                                const input = document.getElementById(`perk-input-${group.id}`) as HTMLInputElement;
                                                                const val = input.value.trim();
                                                                if (val) {
                                                                    const existing = group.commands[0]?.perks_list || [];
                                                                    handleUpdatePerks(group.id, [...existing, val]);
                                                                    input.value = '';
                                                                }
                                                            }}
                                                        >
                                                            Add
                                                        </GamerButton>
                                                    </div>

                                                    <div className="space-y-2 max-h-[300px] overflow-y-auto">
                                                        {(group.commands[0]?.perks_list || []).map((perk, i) => (
                                                            <div key={i} className="flex items-center justify-between p-2 rounded bg-white/5 border border-white/5">
                                                                <span className="text-sm">{perk}</span>
                                                                <button
                                                                    onClick={() => {
                                                                        const filtered = (group.commands[0]?.perks_list || []).filter((_, idx) => idx !== i);
                                                                        handleUpdatePerks(group.id, filtered);
                                                                    }}
                                                                    className="text-zinc-500 hover:text-red-400 p-1"
                                                                >
                                                                    <Trash2 className="w-4 h-4" />
                                                                </button>
                                                            </div>
                                                        ))}
                                                        {(group.commands[0]?.perks_list || []).length === 0 && (
                                                            <p className="text-center text-zinc-500 text-sm py-4 italic">No perks added yet.</p>
                                                        )}
                                                    </div>
                                                </div>
                                            </DialogContent>
                                        </Dialog>
                                    </div>
                                    <Dialog>
                                        <DialogTrigger asChild>
                                            <GamerButton variant="secondary" onClick={() => {
                                                setAddCmdPkgId(group.id);
                                            }}>
                                                <Plus className="w-4 h-4 mr-2" />
                                                Add Action
                                            </GamerButton>
                                        </DialogTrigger>
                                        <DialogContent>
                                            <DialogHeader>
                                                <DialogTitle>Add Action to {group.name}</DialogTitle>
                                            </DialogHeader>
                                            <div className="space-y-4 pt-4">
                                                <div className="space-y-2">
                                                    <Label>Type</Label>
                                                    <Select value={addCmdType} onValueChange={setAddCmdType}>
                                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="ITEM">Item</SelectItem>
                                                            <SelectItem value="ROLE">Role</SelectItem>
                                                            <SelectItem value="MONEY">Money</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label>Data</Label>
                                                    <div className="flex gap-2">
                                                        <Input
                                                            placeholder={
                                                                addCmdType === 'ITEM' ? "Base.Axe" :
                                                                    addCmdType === 'ROLE' ? "RoleName" :
                                                                        addCmdType === 'MONEY' ? "5000" :
                                                                            "Value"
                                                            }
                                                            value={addCmdData}
                                                            onChange={e => setAddCmdData(e.target.value)}
                                                            className="flex-1"
                                                        />
                                                        {addCmdType === 'ITEM' && (
                                                            <div className="w-24 shrink-0">
                                                                <Input
                                                                    type="number"
                                                                    min="1"
                                                                    placeholder="Qty"
                                                                    value={addCmdCount}
                                                                    onChange={e => setAddCmdCount(e.target.value)}
                                                                />
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                                <GamerButton
                                                    variant="primary"
                                                    className="w-full"
                                                    onClick={() => handleCreateMapping(group.id, group.name, addCmdType, addCmdData, group.color)}
                                                >
                                                    Add Action
                                                </GamerButton>
                                            </div>
                                        </DialogContent>
                                    </Dialog>
                                </div>

                                {/* Commands List */}
                                <div className="divide-y divide-white/5">
                                    {group.commands.map(cmd => (
                                        <div key={cmd.id} className="p-4 flex items-center justify-between group hover:bg-white/5 transition-colors">
                                            <div className="flex items-center gap-4">
                                                <GamerBadge
                                                    variant={getBadgeVariant(cmd.command_type)}
                                                    className="w-16 justify-center"
                                                >
                                                    {cmd.command_type}
                                                </GamerBadge>
                                                <code className="text-sm text-zinc-300 font-mono bg-black/30 px-2 py-1 rounded">
                                                    {formatCommandData(cmd.command_type, cmd.command_data)}
                                                </code>
                                            </div>
                                            <button
                                                onClick={() => handleDelete(cmd.id)}
                                                className="text-zinc-600 hover:text-red-500 transition-colors p-2"
                                                title="Remove Action"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </GamerCard>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
