'use client';

import { siteConfig } from "@/lib/site-config"
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Trophy, Layers, Save, ImageIcon, Upload } from 'lucide-react';
import { GamerButton, GamerCard, GamerHeader, GamerBadge } from '@/components/ui/gamer-ui';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { createMilestoneLevel, deleteMilestoneLevel, addMilestoneReward, deleteMilestoneReward, updateMilestoneLevel } from '@/app/actions/tebex-actions';
import { ImageUploadDialog } from '@/components/profile/image-upload-dialog';

// Interfaces for the new joined structure
interface MilestoneReward {
    id: number;
    command_type: string;
    command_data: string;
    level_id: number;
}

interface MilestoneLevel {
    id: number;
    name: string;
    threshold_amount: number;
    image_url?: string;
    rank_color?: string;
    description?: string;
    perks_list?: string[];
    rewards: MilestoneReward[];
}

interface MilestoneManagerProps {
    initialMilestones: any[];
}

interface ActionItem {
    id: string;
    type: string;
    data: string;
}

export function MilestoneManager({ initialMilestones }: MilestoneManagerProps) {
    const router = useRouter();
    const [levels, setLevels] = useState<MilestoneLevel[]>(initialMilestones || []);
    const [loading, setLoading] = useState(false);

    // Sync state with props when revalidated
    useEffect(() => {
        if (initialMilestones) {
            setLevels(initialMilestones);
        }
    }, [initialMilestones]);

    // Create New Level State
    const [newName, setNewName] = useState('');
    const [newThreshold, setNewThreshold] = useState('');
    const [newImageUrl, setNewImageUrl] = useState('');
    const [newRankColor, setNewRankColor] = useState('#fed405');
    const [newDescription, setNewDescription] = useState('');
    const [newPerks, setNewPerks] = useState<string[]>([]);
    const [currentPerkInput, setCurrentPerkInput] = useState('');
    const [isUploadOpen, setIsUploadOpen] = useState(false);

    // Action Queue for New Level
    const [newActions, setNewActions] = useState<ActionItem[]>([]);
    const [actionType, setActionType] = useState('ROLE');
    const [actionData, setActionData] = useState('');
    const [actionCount, setActionCount] = useState('1');

    // Add Reward to Existing Level State
    const [addRewardLevelId, setAddRewardLevelId] = useState<number | null>(null);
    const [addRewardType, setAddRewardType] = useState('ROLE');
    const [addRewardData, setAddRewardData] = useState('');
    const [addRewardCount, setAddRewardCount] = useState('1');

    // Editing State
    const [editingLevel, setEditingLevel] = useState<MilestoneLevel | null>(null);
    const [editName, setEditName] = useState('');
    const [editColor, setEditColor] = useState('');
    const [editDescription, setEditDescription] = useState('');
    const [editPerks, setEditPerks] = useState<string[]>([]);
    const [editPerkInput, setEditPerkInput] = useState('');

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------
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

    const getBadgeVariant = (type: string) => {
        switch (type) {
            case 'ROLE': return 'gold';
            case 'MONEY': return 'positive';
            case 'ITEM': return 'neutral';
            default: return 'neutral';
        }
    };

    // ------------------------------------------------------------------
    // Create New Level Logic
    // ------------------------------------------------------------------
    const handleAddActionToQueue = () => {
        if (!actionData) return toast.error("Enter action data");

        let finalData = actionData;
        if (actionType === 'ITEM') finalData = `${actionData},${actionCount}`;

        setNewActions(prev => [...prev, {
            id: Math.random().toString(36).substr(2, 9),
            type: actionType,
            data: finalData
        }]);
        setActionData('');
        setActionCount('1');
    };

    const handleUpdateLevelIdentity = async () => {
        if (!editingLevel) return;
        setLoading(true);
        try {
            await updateMilestoneLevel(editingLevel.id, {
                name: editName,
                rank_color: editColor,
                description: editDescription,
                perks_list: editPerks
            });
            toast.success("Rank Identity Updated");
            setEditingLevel(null);
            router.refresh();
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleRemoveActionFromQueue = (id: string) => {
        setNewActions(prev => prev.filter(a => a.id !== id));
    };

    const handleCreateLevel = async () => {
        if (!newName || !newThreshold) return toast.error("Name and Threshold required");
        if (newActions.length === 0) return toast.error("Add at least one reward");

        setLoading(true);
        try {
            await createMilestoneLevel(
                newName,
                parseFloat(newThreshold),
                newImageUrl,
                newActions.map(a => ({ type: a.type, data: a.data })),
                newRankColor,
                newDescription,
                newPerks
            );

            toast.success("Milestone Level Created");
            // Reset
            setNewName('');
            setNewThreshold('');
            setNewImageUrl('');
            setNewDescription('');
            setNewPerks([]);
            setNewActions([]);
            router.refresh();
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setLoading(false);
        }
    };

    // ------------------------------------------------------------------
    // Manage Existing Levels
    // ------------------------------------------------------------------
    const handleDeleteLevel = async (id: number) => {
        if (!confirm('Delete this entire rank?')) return;
        try {
            await deleteMilestoneLevel(id);
            // Optimistic deletion
            setLevels(prev => prev.filter(l => l.id !== id));
            toast.success('Rank deleted');
            router.refresh();
        } catch (err: any) {
            toast.error(err.message);
        }
    };

    const handleAddRewardToLevel = async (levelId: number) => {
        if (!addRewardData) return toast.error("Data required");

        let finalData = addRewardData;
        if (addRewardType === 'ITEM') finalData = `${addRewardData},${addRewardCount}`;

        try {
            await addMilestoneReward(levelId, addRewardType, finalData);
            toast.success("Reward Added");
            setAddRewardData('');
            setAddRewardCount('1');
            router.refresh();
        } catch (err: any) {
            toast.error(err.message);
        }
    };

    const handleDeleteReward = async (id: number, levelId: number) => {
        if (!confirm('Remove this reward?')) return;
        try {
            await deleteMilestoneReward(id);
            // Optimistic update
            setLevels(prev => prev.map(l => {
                if (l.id !== levelId) return l;
                return { ...l, rewards: l.rewards.filter(r => r.id !== id) };
            }));
            toast.success('Reward removed');
            router.refresh();
        } catch (err: any) {
            toast.error(err.message);
        }
    };

    return (
        <div className="space-y-8">
            {/* Create New Level Card */}
            <GamerCard className="overflow-hidden border-l-4 border-l-amber-500/50">
                <div className="p-6 bg-gradient-to-r from-amber-500/5 to-transparent">
                    <GamerHeader
                        title="Create New Milestone"
                        subtitle="Define a spend threshold and its rewards"
                        icon={<Trophy className="w-6 h-6 text-amber-500" />}
                    />
                </div>

                <div className="p-6 pt-0 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {/* Identity */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 text-amber-500 font-bold uppercase text-xs tracking-widest mb-2">
                                <Trophy className="w-4 h-4" />
                                <span>Step 1: Rank Details</span>
                            </div>
                            <div className="space-y-4">
                                <div>
                                    <Label>Rank Name</Label>
                                    <Input
                                        placeholder="e.g. Platinum"
                                        value={newName}
                                        onChange={e => setNewName(e.target.value)}
                                        className="bg-zinc-950/50 border-white/10"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label>Spend Threshold ({siteConfig.currency})</Label>
                                        <Input
                                            type="number"
                                            placeholder="3000"
                                            value={newThreshold}
                                            onChange={e => setNewThreshold(e.target.value)}
                                            className="bg-zinc-950/50 border-white/10 font-mono text-emerald-400"
                                        />
                                    </div>
                                    <div className="col-span-1">
                                        <Label>Rank Color</Label>
                                        <div className="flex gap-2">
                                            <Input
                                                type="color"
                                                value={newRankColor}
                                                onChange={e => setNewRankColor(e.target.value)}
                                                className="h-10 w-12 p-1 bg-zinc-950/50 border-white/10"
                                            />
                                            <Input
                                                value={newRankColor}
                                                onChange={e => setNewRankColor(e.target.value)}
                                                className="h-10 flex-1 bg-zinc-950/50 border-white/10 font-mono text-xs"
                                                placeholder="#FED405"
                                            />
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-4 pt-2">
                                    <div>
                                        <Label>Description <span className="text-zinc-500 text-[10px] uppercase ml-2">(High-level hook)</span></Label>
                                        <Input
                                            placeholder="e.g. Unlock the elite survivor status"
                                            value={newDescription}
                                            onChange={e => setNewDescription(e.target.value)}
                                            className="bg-zinc-950/50 border-white/10"
                                        />
                                    </div>
                                    <div>
                                        <Label>Perks List <span className="text-zinc-500 text-[10px] uppercase ml-2">(Bullet points)</span></Label>
                                        <div className="flex gap-2 mb-2">
                                            <Input
                                                placeholder="Add a perk..."
                                                value={currentPerkInput}
                                                onChange={e => setCurrentPerkInput(e.target.value)}
                                                className="bg-zinc-950/50 border-white/10 h-9 text-sm"
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        if (currentPerkInput) {
                                                            setNewPerks([...newPerks, currentPerkInput]);
                                                            setCurrentPerkInput('');
                                                        }
                                                    }
                                                }}
                                            />
                                            <GamerButton
                                                onClick={() => {
                                                    if (currentPerkInput) {
                                                        setNewPerks([...newPerks, currentPerkInput]);
                                                        setCurrentPerkInput('');
                                                    }
                                                }}
                                                variant="secondary"
                                                className="h-9 px-3"
                                            >
                                                <Plus className="w-4 h-4" />
                                            </GamerButton>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {newPerks.map((perk, idx) => (
                                                <div key={idx} className="bg-white/5 border border-white/10 px-2 py-1 rounded-md text-[10px] flex items-center gap-2 group">
                                                    <span className="text-zinc-300">{perk}</span>
                                                    <button onClick={() => setNewPerks(newPerks.filter((_, i) => i !== idx))} className="text-zinc-500 hover:text-red-400">
                                                        <Trash2 className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <div>
                                    <Label>Rank Image</Label>
                                    <div className="flex gap-2">
                                        <div className="relative flex-1">
                                            <Input
                                                value={newImageUrl}
                                                onChange={e => setNewImageUrl(e.target.value)}
                                                className="bg-zinc-950/50 border-white/10 pl-8 pr-10"
                                                placeholder="Upload or paste URL"
                                                readOnly
                                            />
                                            <ImageIcon className="absolute left-2.5 top-2.5 w-4 h-4 text-zinc-500" />
                                            {newImageUrl && (
                                                <div className="absolute right-2 top-2">
                                                    <img src={newImageUrl} className="w-5 h-5 rounded object-cover border border-white/20" />
                                                </div>
                                            )}
                                        </div>
                                        <GamerButton
                                            onClick={() => setIsUploadOpen(true)}
                                            variant="secondary"
                                            className="px-3 border-dashed border-white/20 hover:border-white/50"
                                        >
                                            <Upload className="w-4 h-4" />
                                        </GamerButton>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Rewards */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 text-amber-500 font-bold uppercase text-xs tracking-widest mb-2">
                                <Layers className="w-4 h-4" />
                                <span>Step 2: Rewards Queue</span>
                            </div>

                            <div className="bg-zinc-950/30 rounded-lg border border-white/5 p-4 space-y-4">
                                {/* Builder */}
                                <div className="flex gap-2 items-end">
                                    <div className="w-1/3 space-y-1">
                                        <Label className="text-xs">Type</Label>
                                        <Select value={actionType} onValueChange={setActionType}>
                                            <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="ROLE">Role</SelectItem>
                                                <SelectItem value="ITEM">Item</SelectItem>
                                                <SelectItem value="MONEY">Money</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="flex-1 space-y-1">
                                        <Label className="text-xs">Data</Label>
                                        <div className="flex gap-2">
                                            <Input
                                                value={actionData}
                                                onChange={e => setActionData(e.target.value)}
                                                className="h-9 text-xs flex-1"
                                                placeholder={actionType === 'ITEM' ? "Base.Axe" : "Value"}
                                                onKeyDown={e => e.key === 'Enter' && handleAddActionToQueue()}
                                            />
                                            {actionType === 'ITEM' && (
                                                <Input
                                                    value={actionCount}
                                                    onChange={e => setActionCount(e.target.value)}
                                                    className="h-9 w-16 text-xs"
                                                    type="number"
                                                    onKeyDown={e => e.key === 'Enter' && handleAddActionToQueue()}
                                                />
                                            )}
                                        </div>
                                    </div>
                                    <GamerButton onClick={handleAddActionToQueue} variant="secondary" className="h-9 w-9 p-0 shrink-0">
                                        <Plus className="w-4 h-4" />
                                    </GamerButton>
                                </div>

                                {/* List */}
                                {newActions.length > 0 ? (
                                    <div className="space-y-2 max-h-[120px] overflow-y-auto pr-2 custom-scrollbar">
                                        {newActions.map(a => (
                                            <div key={a.id} className="flex justify-between items-center bg-white/5 p-2 rounded text-xs">
                                                <div className="flex items-center gap-2">
                                                    <GamerBadge variant={getBadgeVariant(a.type)} className="text-[10px] h-5 px-1">{a.type}</GamerBadge>
                                                    <span className="font-mono text-zinc-300">{formatCommandData(a.type, a.data)}</span>
                                                </div>
                                                <button onClick={() => handleRemoveActionFromQueue(a.id)} className="text-zinc-500 hover:text-red-400">
                                                    <Trash2 className="w-3 h-3" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-4 text-xs text-zinc-600 border border-dashed border-white/5 rounded">No rewards added</div>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="pt-4 border-t border-white/5 flex justify-end">
                        <GamerButton variant="primary" onClick={handleCreateLevel} disabled={loading || !newName || newActions.length === 0}>
                            <Save className="w-4 h-4 mr-2" />
                            {loading ? 'Creating...' : 'Create Milestone Level'}
                        </GamerButton>
                    </div>
                </div>
            </GamerCard>

            <ImageUploadDialog
                isOpen={isUploadOpen}
                onClose={() => setIsUploadOpen(false)}
                onUploadSuccess={(url) => setNewImageUrl(url)}
                aspect={4 / 5}
                bucketName="milestones"
                userId="admin_uploads"
                title="Upload Rank Image"
            />

            <div className="relative py-4">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-white/10"></div></div>
                <div className="relative flex justify-center">
                    <span className="bg-[#0a0a0f] px-4 text-sm text-zinc-500 font-display uppercase tracking-widest">Active Milestones</span>
                </div>
            </div>

            {/* Existing Levels List */}
            <div className="space-y-4">
                {levels.length === 0 ? (
                    <div className="text-center py-12 text-zinc-600 italic">No milestones configured yet.</div>
                ) : (
                    levels.map(level => (
                        <GamerCard key={level.id} className="hover:border-amber-500/30 transition-colors">
                            <div className="p-4 flex flex-col md:flex-row md:items-start justify-between gap-6">
                                {/* Header Info */}
                                <div className="min-w-[200px] flex gap-4">
                                    {/* Preview Image if Available */}
                                    {level.image_url ? (
                                        <div className="w-16 h-16 rounded-lg bg-black/50 border border-white/10 overflow-hidden shrink-0">
                                            <img src={level.image_url} alt={level.name} className="w-full h-full object-cover" />
                                        </div>
                                    ) : (
                                        <div className="w-16 h-16 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                                            <Trophy className="w-6 h-6 text-zinc-600" />
                                        </div>
                                    )}

                                    <div>
                                        <div className="flex items-center gap-3 mb-1">
                                            <h3
                                                className="text-lg font-bold max-w-[150px] truncate"
                                                style={{ color: level.rank_color || '#fed405' }}
                                                title={level.name}
                                            >
                                                {level.name}
                                            </h3>
                                            <GamerBadge variant="gold" className="text-xs">Level {level.id}</GamerBadge>
                                        </div>
                                        <div className="font-mono text-xl text-emerald-400 font-bold tracking-tight">
                                            {level.threshold_amount.toLocaleString()} <span className="text-sm text-zinc-500 font-normal">{siteConfig.currency}</span>
                                        </div>
                                        <div className="mt-2 flex items-center gap-4">
                                            <Dialog open={editingLevel?.id === level.id} onOpenChange={(open) => {
                                                if (open) {
                                                    setEditingLevel(level);
                                                    setEditName(level.name);
                                                    setEditColor(level.rank_color || '#fed405');
                                                    setEditDescription(level.description || '');
                                                    setEditPerks(level.perks_list || []);
                                                    setEditPerkInput('');
                                                } else {
                                                    setEditingLevel(null);
                                                }
                                            }}>
                                                <DialogTrigger asChild>
                                                    <button className="text-xs text-amber-500 hover:text-amber-400 flex items-center gap-1 transition-colors">
                                                        <Save className="w-3 h-3" /> Edit Rank
                                                    </button>
                                                </DialogTrigger>
                                                <DialogContent className="max-w-2xl">
                                                    <DialogHeader><DialogTitle>Edit Rank Identity</DialogTitle></DialogHeader>
                                                    <div className="grid grid-cols-2 gap-6 pt-4">
                                                        <div className="space-y-4">
                                                            <div className="space-y-2">
                                                                <Label>Rank Name</Label>
                                                                <Input value={editName} onChange={e => setEditName(e.target.value)} />
                                                            </div>
                                                            <div className="space-y-2">
                                                                <Label>Rank Color</Label>
                                                                <div className="flex gap-2">
                                                                    <Input type="color" value={editColor} onChange={e => setEditColor(e.target.value)} className="h-10 w-12 p-1" />
                                                                    <Input value={editColor} onChange={e => setEditColor(e.target.value)} className="flex-1 font-mono" />
                                                                </div>
                                                            </div>
                                                            <div className="space-y-2">
                                                                <Label>Description</Label>
                                                                <Input value={editDescription} onChange={e => setEditDescription(e.target.value)} />
                                                            </div>
                                                        </div>
                                                        <div className="space-y-4 text-left">
                                                            <div className="space-y-2">
                                                                <Label>Perks</Label>
                                                                <div className="flex gap-2 mb-2">
                                                                    <Input
                                                                        placeholder="Add perk..."
                                                                        value={editPerkInput}
                                                                        onChange={e => setEditPerkInput(e.target.value)}
                                                                        onKeyDown={e => {
                                                                            if (e.key === 'Enter') {
                                                                                e.preventDefault();
                                                                                if (editPerkInput) {
                                                                                    setEditPerks([...editPerks, editPerkInput]);
                                                                                    setEditPerkInput('');
                                                                                }
                                                                            }
                                                                        }}
                                                                    />
                                                                    <GamerButton onClick={() => {
                                                                        if (editPerkInput) {
                                                                            setEditPerks([...editPerks, editPerkInput]);
                                                                            setEditPerkInput('');
                                                                        }
                                                                    }} variant="secondary">
                                                                        <Plus className="w-4 h-4" />
                                                                    </GamerButton>
                                                                </div>
                                                                <div className="flex flex-wrap gap-2 max-h-[150px] overflow-y-auto pr-1">
                                                                    {editPerks.map((perk, idx) => (
                                                                        <div key={idx} className="bg-white/5 border border-white/10 px-2 py-1 rounded text-xs flex items-center gap-2">
                                                                            <span className="truncate max-w-[120px]">{perk}</span>
                                                                            <button onClick={() => setEditPerks(editPerks.filter((_, i) => i !== idx))} className="text-red-400 hover:text-red-300">
                                                                                <Trash2 className="w-3 h-3" />
                                                                            </button>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="mt-6">
                                                        <GamerButton onClick={handleUpdateLevelIdentity} className="w-full" variant="primary" disabled={loading}>
                                                            {loading ? 'Updating...' : 'Save Changes'}
                                                        </GamerButton>
                                                    </div>
                                                </DialogContent>
                                            </Dialog>
                                            <button
                                                onClick={() => handleDeleteLevel(level.id)}
                                                className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 transition-colors"
                                            >
                                                <Trash2 className="w-3 h-3" /> Delete Rank
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* Reward List (Grid) */}
                                <div className="flex-1 bg-black/20 rounded-lg p-4 border border-white/5">
                                    <div className="flex items-center justify-between mb-3">
                                        <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Rewards ({level.rewards?.length || 0})</span>

                                        {/* Add Reward Dialog */}
                                        <Dialog>
                                            <DialogTrigger asChild>
                                                <button
                                                    onClick={() => setAddRewardLevelId(level.id)}
                                                    className="text-xs text-amber-500 hover:text-amber-400 flex items-center gap-1 transition-colors"
                                                >
                                                    <Plus className="w-3 h-3" /> Add Reward
                                                </button>
                                            </DialogTrigger>
                                            <DialogContent>
                                                <DialogHeader><DialogTitle>Add Reward to {level.name}</DialogTitle></DialogHeader>
                                                <div className="space-y-4 pt-4">
                                                    <div className="space-y-2">
                                                        <Label>Type</Label>
                                                        <Select value={addRewardType} onValueChange={setAddRewardType}>
                                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="ROLE">Role</SelectItem>
                                                                <SelectItem value="ITEM">Item</SelectItem>
                                                                <SelectItem value="MONEY">Money</SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="flex gap-2">
                                                        <Input
                                                            value={addRewardData}
                                                            onChange={e => setAddRewardData(e.target.value)}
                                                            className="flex-1"
                                                            placeholder="Data (e.g. Base.Axe)"
                                                        />
                                                        {addRewardType === 'ITEM' && (
                                                            <Input
                                                                value={addRewardCount}
                                                                onChange={e => setAddRewardCount(e.target.value)}
                                                                className="w-20"
                                                                type="number"
                                                            />
                                                        )}
                                                    </div>
                                                    <GamerButton onClick={() => handleAddRewardToLevel(level.id)} className="w-full" variant="primary">Add Reward</GamerButton>
                                                </div>
                                            </DialogContent>
                                        </Dialog>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        {level.rewards?.map(reward => (
                                            <div key={reward.id} className="flex justify-between items-center bg-white/5 p-2 px-3 rounded text-sm group hover:bg-white/10 transition-colors">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-1.5 h-1.5 rounded-full ${reward.command_type === 'ITEM' ? 'bg-blue-400' :
                                                        reward.command_type === 'MONEY' ? 'bg-emerald-400' : 'bg-amber-400'
                                                        }`} />
                                                    <span className="font-mono text-zinc-300">{formatCommandData(reward.command_type, reward.command_data)}</span>
                                                </div>
                                                <button
                                                    onClick={() => handleDeleteReward(reward.id, level.id)}
                                                    className="opacity-0 group-hover:opacity-100 text-zinc-600 hover:text-red-400 transition-opacity"
                                                >
                                                    <Trash2 className="w-3 h-3" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </GamerCard>
                    ))
                )}
            </div>
        </div>
    );
}
