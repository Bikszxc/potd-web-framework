"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash, Globe, Save, HelpCircle, AlertCircle, Loader2, Check, ChevronsUpDown, Edit2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { createPineapplePassDraft, publishPineapplePass, searchPzItems, fetchWebsiteCosmetics, trackItemForProcessingIfMissing, fetchPineapplePassDetails, PineapplePassInput } from "@/app/actions/pineapple-pass-actions";
import { cn } from "@/lib/utils";
import Link from "next/link";
import Image from "next/image";
import { PlayerStatJsonViewer } from "@/components/admin/player-stat-json-viewer";

type PassManagerProps = {
    seasons: any[];
    modifiers: any[];
    passes: any[];
};

type RewardDraft = {
    category: "IN_GAME" | "WEBSITE" | "NONE";
    type: string; // ITEM, WEAPON, MONEY, ROLE, PROFILE_BANNER, AVATAR_BORDER, NONE
    itemId: string;
    amount: number;
    weaponType: "Melee" | "Ranged";
    rarity: string;
    modIndex: number;
    wmDetailId?: string;
};

type LevelDraft = {
    level: number;
    xp_required: number;
    free: RewardDraft;
    premium: RewardDraft;
};

const defaultReward: RewardDraft = {
    category: "NONE",
    type: "NONE",
    itemId: "",
    amount: 1,
    weaponType: "Melee",
    rarity: "good",
    modIndex: 1
};

export default function PineapplePassManager({ seasons, modifiers, passes }: PassManagerProps) {
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    // Pass config state
    const [seasonId, setSeasonId] = useState("");
    const [matrix, setMatrix] = useState<{ stat_path_notation: string, xp_per_unit: number }[]>([]);
    const [levels, setLevels] = useState<LevelDraft[]>([]);

    const [isSaving, setIsSaving] = useState(false);
    const [cosmetics, setCosmetics] = useState<any[]>([]);

    const [editingPassId, setEditingPassId] = useState<string | null>(null);
    const [loadingPassId, setLoadingPassId] = useState<string | null>(null);

    const [publishingPassId, setPublishingPassId] = useState<string | null>(null);
    const [publishEndDate, setPublishEndDate] = useState<string>("");

    useEffect(() => {
        fetchWebsiteCosmetics().then(setCosmetics);
    }, []);

    // Matrix
    const addMatrixRow = () => setMatrix([...matrix, { stat_path_notation: "", xp_per_unit: 1 }]);
    const updateMatrixRow = (index: number, field: string, value: any) => {
        const newMatrix = [...matrix];
        newMatrix[index] = { ...newMatrix[index], [field]: value };
        setMatrix(newMatrix);
    };
    const removeMatrixRow = (index: number) => setMatrix(matrix.filter((_, i) => i !== index));

    // Levels
    const addLevel = () => {
        const nextLevelNumber = levels.length > 0 ? Math.max(...levels.map(l => l.level)) + 1 : 1;
        setLevels([...levels, {
            level: nextLevelNumber,
            xp_required: nextLevelNumber * 100,
            free: { ...defaultReward },
            premium: { ...defaultReward }
        }]);
    };

    const removeLevel = (index: number) => {
        setLevels(levels.filter((_, i) => i !== index));
    };

    const updateLevelProp = (index: number, prop: keyof LevelDraft, value: any) => {
        const newLevels = [...levels];
        newLevels[index] = { ...newLevels[index], [prop]: value };
        setLevels(newLevels);
    };

    // Reward Modal State
    const [editingRewardTrack, setEditingRewardTrack] = useState<{ levelIndex: number, track: 'free' | 'premium' } | null>(null);

    const handleSaveReward = (reward: RewardDraft, targetTrack: 'free' | 'premium') => {
        if (!editingRewardTrack) return;
        const { levelIndex, track: originalTrack } = editingRewardTrack;
        const newLevels = [...levels];

        if (originalTrack !== targetTrack) {
            // Swap if target is already occupied
            const oldTarget = { ...newLevels[levelIndex][targetTrack] };
            newLevels[levelIndex][targetTrack] = reward;
            newLevels[levelIndex][originalTrack] = oldTarget;
        } else {
            newLevels[levelIndex][targetTrack] = reward;
        }

        setLevels(newLevels);
        setEditingRewardTrack(null);
    };

    const clearReward = (levelIndex: number, track: 'free' | 'premium') => {
        const newLevels = [...levels];
        newLevels[levelIndex][track] = { ...defaultReward };
        setLevels(newLevels);
    };

    const handleEditPass = async (passId: string) => {
        setLoadingPassId(passId);
        const pass = await fetchPineapplePassDetails(passId);
        if (pass) {
            setSeasonId(pass.season_id);
            setEditingPassId(pass.id);

            setMatrix(pass.matrix.map((m: any) => ({ stat_path_notation: m.stat_path_notation, xp_per_unit: m.xp_per_unit })));

            const DraftLevelsMap = new Map<number, LevelDraft>();
            pass.levels.forEach((l: any) => {
                if (!DraftLevelsMap.has(l.level)) {
                    DraftLevelsMap.set(l.level, { level: l.level, xp_required: l.xp_required, free: { ...defaultReward }, premium: { ...defaultReward } });
                }
                const track = l.track_type.toLowerCase() as 'free' | 'premium';

                let rewDraft: RewardDraft = { ...defaultReward, category: l.reward_category, type: l.reward_type };
                if (l.reward_type === 'ITEM') {
                    rewDraft.itemId = l.reward_data.item_id || "";
                    rewDraft.amount = l.reward_data.count || 1;
                } else if (l.reward_type === 'WEAPON') {
                    rewDraft.itemId = l.reward_data.item_id || "";
                    rewDraft.weaponType = l.reward_data.weaponType || "Melee";
                    rewDraft.rarity = l.reward_data.rarity || "good";
                    rewDraft.modIndex = l.reward_data.modIndex || 1;
                    rewDraft.wmDetailId = l.wm_detail_id || l.reward_data.wmDetailId || null;
                } else if (l.reward_type === 'MONEY') {
                    rewDraft.amount = l.reward_data.amount || 100;
                } else if (l.reward_type === 'ROLE') {
                    rewDraft.itemId = l.reward_data.roleName || "";
                } else if (['PROFILE_BANNER', 'AVATAR_BORDER'].includes(l.reward_type)) {
                    rewDraft.itemId = l.reward_data.item_id || "";
                }
                DraftLevelsMap.get(l.level)![track] = rewDraft;
            });

            const sortedLevels = Array.from(DraftLevelsMap.values()).sort((a, b) => a.level - b.level);
            setLevels(sortedLevels);
            setIsDialogOpen(true);
        } else {
            alert("Error loading pass details.");
        }
        setLoadingPassId(null);
    };

    const handleCreateNew = () => {
        setEditingPassId(null);
        setSeasonId("");
        setMatrix([]);
        setLevels([]);
        setIsDialogOpen(true);
        if (levels.length === 0) addLevel();
    };

    const handleSaveDraft = async () => {
        if (!seasonId) {
            alert("Error: A matched Season is required.");
            return;
        }

        setIsSaving(true);
        try {
            // Flatten levels into the schema format
            const flattenedLevels: any[] = [];
            levels.forEach(l => {
                // Free
                if (l.free.category !== 'NONE') {
                    flattenedLevels.push({
                        level: l.level,
                        track_type: "FREE",
                        xp_required: l.xp_required,
                        reward_category: l.free.category,
                        reward_type: l.free.type,
                        reward_data: formatRewardData(l.free)
                    });
                }
                // Premium
                if (l.premium.category !== 'NONE') {
                    flattenedLevels.push({
                        level: l.level,
                        track_type: "PREMIUM",
                        xp_required: l.xp_required,
                        reward_category: l.premium.category,
                        reward_type: l.premium.type,
                        reward_data: formatRewardData(l.premium)
                    });
                }
            });

            const input: PineapplePassInput = {
                pass_id: editingPassId || undefined,
                season_id: seasonId,
                matrix: matrix.filter(m => m.stat_path_notation.trim() !== ""),
                levels: flattenedLevels
            };

            const res = await createPineapplePassDraft(input);
            if (res.success) {
                alert(editingPassId ? "Draft Updated!" : "Pass Draft Created! Refresh to manage.");
                setIsDialogOpen(false);
                setSeasonId("");
                setMatrix([]);
                setLevels([]);
                setEditingPassId(null);
            } else {
                alert("Error: " + res.error);
            }
        } catch (e: any) {
            alert("Error: " + e.message);
        } finally {
            setIsSaving(false);
        }
    };

    const formatRewardData = (r: RewardDraft) => {
        if (r.type === 'ITEM') return { item_id: r.itemId, count: r.amount };
        if (r.type === 'MONEY') return { amount: r.amount };
        if (r.type === 'ROLE') return { roleName: r.itemId };
        if (r.type === 'WEAPON') return { item_id: r.itemId, count: 1, weaponType: r.weaponType, rarity: r.rarity, modIndex: r.modIndex, wmDetailId: r.wmDetailId };
        if (['PROFILE_BANNER', 'AVATAR_BORDER'].includes(r.type)) return { item_id: r.itemId };
        return {};
    };

    const confirmPublish = async () => {
        if (!publishEndDate) {
            alert("End date is required.");
            return;
        }
        if (!confirm("Are you sure? This will unpublish any currently active pass.")) return;

        setIsSaving(true);
        const res = await publishPineapplePass(publishingPassId!, new Date(publishEndDate).toISOString());
        setIsSaving(false);

        if (res.success) {
            alert("Pass Published! It is now visible to players.");
            setPublishingPassId(null);
            setPublishEndDate("");
        } else {
            alert("Error: " + res.error);
        }
    };

    const getRewardDesc = (r: RewardDraft) => {
        if (r.type === 'ITEM') return `${r.amount}x ${r.itemId}`;
        if (r.type === 'WEAPON') return `${r.rarity} ${r.itemId} (${r.weaponType})`;
        if (r.type === 'MONEY') return `$${r.amount}`;
        if (r.type === 'ROLE') return `Role: ${r.itemId}`;
        if (['PROFILE_BANNER', 'AVATAR_BORDER'].includes(r.type)) return `${r.type.replace('_', ' ')}`;
        return "Unknown";
    };

    const activePasses = passes?.filter(p => p.status === 'published' && (p.seasons as any)?.is_active === true) || [];
    const pastPasses = passes?.filter(p => p.status === 'published' && (p.seasons as any)?.is_active === false) || [];
    const draftPasses = passes?.filter(p => p.status === 'draft') || [];

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-zinc-900/50 p-6 rounded-xl border border-white/5">
                <div>
                    <h2 className="text-xl font-semibold text-white">Manage Passes</h2>
                    <p className="text-sm text-zinc-400">Deploy your configured tracks to players.</p>
                </div>
                <div className="flex gap-4">
                    <Button variant="outline" className="border-white/10 text-white hover:bg-zinc-800" asChild>
                        <Link href="/admin/seasons">Create New Season</Link>
                    </Button>

                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button className="bg-yellow-500 hover:bg-yellow-600 text-black font-bold" onClick={handleCreateNew}>
                                <Plus className="w-4 h-4 mr-2" /> Create Pass Builder
                            </Button>
                        </DialogTrigger>
                        {/* WIDER UI per user request */}
                        <DialogContent className="sm:max-w-[90vw] md:max-w-[85vw] lg:max-w-[85vw] w-[95vw] max-w-full bg-zinc-950 border-white/10 text-white h-[90vh] flex flex-col p-0">
                            <DialogHeader className="p-6 pb-4 border-b border-white/5 bg-zinc-900/50">
                                <DialogTitle className="text-2xl">Pineapple Pass Builder</DialogTitle>
                                <DialogDescription>Configure pass settings, matrix, and rewards layout.</DialogDescription>
                            </DialogHeader>

                            <div className="flex-1 overflow-y-auto p-6 space-y-8">
                                {/* TWO PANEL LAYOUT for General Settings */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                    {/* Link Season */}
                                    <div className="space-y-4 bg-black/30 p-5 rounded-xl border border-white/5">
                                        <h3 className="text-lg font-medium text-white pb-2 border-b border-white/10">1. Link Season</h3>
                                        <p className="text-sm text-zinc-400">The Pass title and theme are inherited from the linked season.</p>
                                        <div className="space-y-2">
                                            <Label>Select Associated Season</Label>
                                            <Select value={seasonId} onValueChange={setSeasonId}>
                                                <SelectTrigger className="bg-black border-white/10 h-10 w-full max-w-sm">
                                                    <SelectValue placeholder="Required..." />
                                                </SelectTrigger>
                                                <SelectContent className="bg-zinc-900 border-white/10 text-white">
                                                    {seasons.map((s) => (
                                                        <SelectItem key={s.id} value={s.id}>{s.name || `Season ID: ${s.id}`}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    {/* XP Matrix */}
                                    <div className="space-y-4 bg-black/30 p-5 rounded-xl border border-white/5">
                                        <div className="flex justify-between items-center pb-2 border-b border-white/10">
                                            <h3 className="text-lg font-medium text-white flex items-center gap-2">
                                                2. XP Matrix
                                                <HelpCircle className="w-4 h-4 text-zinc-500" />
                                            </h3>
                                            <Button variant="outline" size="sm" onClick={addMatrixRow} className="bg-zinc-800 border-white/10 hover:bg-zinc-700">
                                                <Plus className="w-4 h-4 mr-2" /> Add Rule
                                            </Button>
                                        </div>
                                        <p className="text-sm text-zinc-400 mb-4">
                                            Select which player_stats events give XP.
                                        </p>

                                        {matrix.length === 0 && <p className="text-sm text-zinc-600 italic">No XP rules configured.</p>}

                                        <div className="space-y-3 max-h-[250px] overflow-y-auto pr-2 custom-scrollbar">
                                            {matrix.map((row, idx) => (
                                                <div key={idx} className="flex gap-4 items-end bg-zinc-900/50 p-3 rounded-lg border border-white/5">
                                                    <div className="flex-1 space-y-1">
                                                        <Label className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Stat Target Event</Label>
                                                        <div className="flex gap-2">
                                                            <Select
                                                                value={["kills.zombies", "kills.bandits", "hours_survived", "distance_traveled"].includes(row.stat_path_notation || "") ? row.stat_path_notation : "custom"}
                                                                onValueChange={(val) => {
                                                                    if (val !== 'custom') {
                                                                        updateMatrixRow(idx, "stat_path_notation", val);
                                                                    } else {
                                                                        updateMatrixRow(idx, "stat_path_notation", ""); // Clear to start typing Custom
                                                                    }
                                                                }}
                                                            >
                                                                <SelectTrigger className="w-[180px] h-9 bg-zinc-900 border-white/5 text-xs text-zinc-300 shadow-inner shrink-0">
                                                                    <SelectValue placeholder="Select Event" />
                                                                </SelectTrigger>
                                                                <SelectContent className="bg-zinc-950 border-white/10 text-white z-[9999]">
                                                                    <SelectItem value="kills.zombies" className="text-xs">Zombie Kills</SelectItem>
                                                                    <SelectItem value="kills.bandits" className="text-xs">Bandit Kills</SelectItem>
                                                                    <SelectItem value="hours_survived" className="text-xs">Hours Survived</SelectItem>
                                                                    <SelectItem value="distance_traveled" className="text-xs">Travel Distance</SelectItem>
                                                                    <SelectItem value="custom" className="text-xs font-bold text-yellow-500">Custom Path...</SelectItem>
                                                                </SelectContent>
                                                            </Select>

                                                            {!["kills.zombies", "kills.bandits", "hours_survived", "distance_traveled", ""].includes(row.stat_path_notation) || (row.stat_path_notation === "" && matrix.length > 0 && ["kills.zombies", "kills.bandits", "hours_survived", "distance_traveled"].includes(row.stat_path_notation) === false) ? (
                                                                <div className="flex gap-2 flex-1">
                                                                    <Input
                                                                        placeholder="e.g. kills.dogs"
                                                                        value={row.stat_path_notation || ""}
                                                                        onChange={(e) => updateMatrixRow(idx, "stat_path_notation", e.target.value)}
                                                                        className="flex-1 h-9 bg-zinc-900 border-yellow-500/50 text-xs font-mono text-white placeholder:text-zinc-600 focus-visible:ring-yellow-500/50 transition-all"
                                                                    />
                                                                    <PlayerStatJsonViewer />
                                                                </div>
                                                            ) : null}
                                                        </div>
                                                    </div>
                                                    <div className="space-y-2 w-28">
                                                        <Label className="text-xs">XP Awarded</Label>
                                                        <Input
                                                            type="number" min="1"
                                                            value={row.xp_per_unit || 1}
                                                            onChange={(e) => updateMatrixRow(idx, "xp_per_unit", parseInt(e.target.value) || 1)}
                                                            className="bg-black/50 border-white/10 h-9"
                                                        />
                                                    </div>
                                                    <Button variant="destructive" size="icon" className="h-9 w-9" onClick={() => removeMatrixRow(idx)}>
                                                        <Trash className="w-4 h-4" />
                                                    </Button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Levels & Rewards */}
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center pb-2 border-b border-white/10">
                                        <h3 className="text-lg font-medium text-white flex items-center gap-2">
                                            3. Levels & Rewards Configuration
                                        </h3>
                                        <Button variant="outline" size="sm" onClick={addLevel} className="bg-green-500/10 text-green-400 border-green-500/20 hover:bg-green-500/20">
                                            <Plus className="w-4 h-4 mr-2" /> Add Level
                                        </Button>
                                    </div>

                                    {levels.length === 0 && <p className="text-sm text-zinc-600 italic">No levels generated yet.</p>}

                                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                                        {levels.map((level, idx) => (
                                            <Card key={idx} className="bg-zinc-900/40 border-white/5 relative shadow-lg">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="absolute top-2 right-2 text-zinc-500 hover:text-red-400 z-10"
                                                    onClick={() => removeLevel(idx)}
                                                >
                                                    <Trash className="w-4 h-4" />
                                                </Button>

                                                <CardHeader className="pb-3 border-b border-white/5 bg-zinc-950 rounded-t-xl px-4 py-3">
                                                    <div className="flex gap-4">
                                                        <div className="space-y-1 w-20">
                                                            <Label className="text-[10px] text-zinc-500 uppercase font-bold">Level</Label>
                                                            <Input type="number" min="1" value={level.level} onChange={(e) => updateLevelProp(idx, "level", parseInt(e.target.value) || 1)} className="h-8 text-sm bg-black border-white/10 font-bold text-yellow-500" />
                                                        </div>
                                                        <div className="space-y-1 flex-1 pr-6">
                                                            <Label className="text-[10px] text-zinc-500 uppercase font-bold">Total XP Required</Label>
                                                            <Input type="number" min="0" value={level.xp_required} onChange={(e) => updateLevelProp(idx, "xp_required", parseInt(e.target.value) || 0)} className="h-8 text-sm bg-black border-white/10" />
                                                        </div>
                                                    </div>
                                                </CardHeader>

                                                <CardContent className="p-4 flex flex-col gap-2">
                                                    {level.free.category !== 'NONE' && (
                                                        <div className="flex justify-between items-center bg-black/60 p-3 rounded-lg border border-white/10 hover:border-white/20 transition-colors">
                                                            <div className="overflow-hidden">
                                                                <div className="flex gap-2 items-center text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">
                                                                    Free Track
                                                                </div>
                                                                <p className="font-bold text-sm text-white truncate">{level.free.type}</p>
                                                                <p className="text-xs text-zinc-400 truncate">{getRewardDesc(level.free)}</p>
                                                            </div>
                                                            <div className="flex gap-1 shrink-0 ml-2">
                                                                <Button size="icon" variant="ghost" className="h-8 w-8 text-zinc-400 hover:text-white" onClick={() => setEditingRewardTrack({ levelIndex: idx, track: 'free' })}><Edit2 className="w-3.5 h-3.5" /></Button>
                                                                <Button size="icon" variant="ghost" className="h-8 w-8 text-zinc-500 hover:text-red-400 hover:bg-red-400/10" onClick={() => clearReward(idx, 'free')}><Trash className="w-3.5 h-3.5" /></Button>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {level.premium.category !== 'NONE' && (
                                                        <div className="flex justify-between items-center bg-yellow-500/5 p-3 rounded-lg border border-yellow-500/20 hover:border-yellow-500/40 transition-colors">
                                                            <div className="overflow-hidden">
                                                                <div className="flex gap-2 items-center text-xs font-bold text-yellow-600 uppercase tracking-widest mb-1">
                                                                    Premium Track
                                                                </div>
                                                                <p className="font-bold text-sm text-yellow-500 truncate">{level.premium.type}</p>
                                                                <p className="text-xs text-yellow-500/70 truncate">{getRewardDesc(level.premium)}</p>
                                                            </div>
                                                            <div className="flex gap-1 shrink-0 ml-2">
                                                                <Button size="icon" variant="ghost" className="h-8 w-8 text-yellow-500/70 hover:text-yellow-500" onClick={() => setEditingRewardTrack({ levelIndex: idx, track: 'premium' })}><Edit2 className="w-3.5 h-3.5" /></Button>
                                                                <Button size="icon" variant="ghost" className="h-8 w-8 text-yellow-500/50 hover:text-red-400 hover:bg-red-400/10" onClick={() => clearReward(idx, 'premium')}><Trash className="w-3.5 h-3.5" /></Button>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {(level.free.category === 'NONE' || level.premium.category === 'NONE') && (
                                                        <Button variant="outline" className="w-full border-dashed border-white/10 text-zinc-400 h-12 mt-2" onClick={() => setEditingRewardTrack({ levelIndex: idx, track: level.free.category === 'NONE' ? 'free' : 'premium' })}>
                                                            <Plus className="w-4 h-4 mr-2" /> Add Reward
                                                        </Button>
                                                    )}
                                                </CardContent>
                                            </Card>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="p-6 border-t border-white/5 bg-zinc-950 flex justify-end gap-3 rounded-b-lg">
                                <Button variant="ghost" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                                <Button onClick={handleSaveDraft} disabled={isSaving} className="bg-yellow-500 hover:bg-yellow-600 text-black font-bold">
                                    <Save className="w-4 h-4 mr-2" /> {isSaving ? "Saving..." : (editingPassId ? "Save Changes" : "Save Draft")}
                                </Button>
                            </div>
                        </DialogContent>
                    </Dialog>

                    {/* NESTED REWARD DIALOG */}
                    {
                        editingRewardTrack && (
                            <RewardModal
                                open={!!editingRewardTrack}
                                onOpenChange={(v) => !v && setEditingRewardTrack(null)}
                                initialReward={levels[editingRewardTrack.levelIndex][editingRewardTrack.track].category === 'NONE' ? { ...defaultReward, category: "IN_GAME", type: "ITEM" } : levels[editingRewardTrack.levelIndex][editingRewardTrack.track]}
                                onSave={handleSaveReward}
                                modifiers={modifiers}
                                cosmetics={cosmetics}
                                initialTrack={editingRewardTrack.track}
                                levelNumber={levels[editingRewardTrack.levelIndex].level}
                            />
                        )
                    }
                </div >
            </div >

            {/* Publish Dialog */}
            < Dialog open={!!publishingPassId
            } onOpenChange={(v) => !v && setPublishingPassId(null)}>
                <DialogContent className="bg-zinc-950 border-white/10 text-white sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Publish Pineapple Pass</DialogTitle>
                        <DialogDescription>
                            Set the official end date for this pass. Note: Publishing this draft will immediately unpublish any currently active pass.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="end_date" className="text-yellow-500 font-bold">End Date (Required)</Label>
                            <Input
                                id="end_date"
                                type="datetime-local"
                                value={publishEndDate}
                                onChange={(e) => setPublishEndDate(e.target.value)}
                                className="bg-black border-white/10 text-white"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setPublishingPassId(null)}>Cancel</Button>
                        <Button
                            className="bg-yellow-500 hover:bg-yellow-600 text-black font-bold"
                            disabled={!publishEndDate || isSaving}
                            onClick={confirmPublish}
                        >
                            {isSaving ? "Publishing..." : "Confirm Publish"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <div className="mt-8">
                <h2 className="text-xl font-semibold text-white mb-4">Pass Library</h2>
                <Tabs defaultValue="active" className="w-full">
                    <TabsList className="bg-zinc-900 border border-white/5 mb-4 p-1">
                        <TabsTrigger value="active" className="data-[state=active]:bg-yellow-500 data-[state=active]:text-black">Active Passes ({activePasses.length})</TabsTrigger>
                        <TabsTrigger value="drafts" className="data-[state=active]:bg-zinc-800">Drafts ({draftPasses.length})</TabsTrigger>
                        <TabsTrigger value="past" className="data-[state=active]:bg-zinc-800">Past Passes ({pastPasses.length})</TabsTrigger>
                    </TabsList>

                    {['active', 'drafts', 'past'].map(tabValue => {
                        const list = tabValue === 'active' ? activePasses : (tabValue === 'drafts' ? draftPasses : pastPasses);
                        return (
                            <TabsContent key={tabValue} value={tabValue} className="m-0">
                                {list.length === 0 ? (
                                    <p className="text-sm text-zinc-500 italic">No {tabValue} passes found.</p>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                                        {list.map(p => (
                                            <Card key={p.id} className={`bg-black/50 border-white/5 transition-colors cursor-pointer hover:border-white/20 ${p.status === 'published' ? 'border-yellow-500/50' : ''}`}>
                                                <CardContent className="p-4">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <span className="font-medium text-white line-clamp-1 block text-sm">
                                                            {(p.seasons as any)?.name || `Season ID: ${(p.seasons as any)?.id}`}
                                                        </span>
                                                        {p.status === 'published' ? (
                                                            <div className="bg-yellow-500 text-black text-[10px] uppercase font-bold px-2 py-0.5 rounded-sm">
                                                                {(p.seasons as any)?.is_active ? "Live" : "Past"}
                                                            </div>
                                                        ) : (
                                                            <div className="bg-zinc-800 text-zinc-400 text-[10px] uppercase font-bold px-2 py-0.5 rounded-sm">Draft</div>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2 text-xs text-zinc-500">
                                                        <span>{p.levels?.length || 0} Levels</span>
                                                        <span>&bull;</span>
                                                        <span>{p.matrix?.length || 0} Rules</span>
                                                    </div>
                                                </CardContent>
                                                <CardFooter className="p-2 border-t border-white/5 bg-zinc-900/50 flex gap-1">
                                                    <Button variant="ghost" className="flex-1 h-8 text-xs hover:text-white" onClick={() => handleEditPass(p.id)} disabled={loadingPassId === p.id}>
                                                        {loadingPassId === p.id ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Edit2 className="w-3 h-3 mr-1" />} Edit
                                                    </Button>
                                                    {p.status === 'draft' && (
                                                        <Button variant="ghost" className="flex-1 h-8 text-xs hover:text-yellow-500" onClick={() => setPublishingPassId(p.id)}>
                                                            Publish
                                                        </Button>
                                                    )}
                                                </CardFooter>
                                            </Card>
                                        ))}
                                    </div>
                                )}
                            </TabsContent>
                        );
                    })}
                </Tabs>
            </div>
        </div >
    );
}

// ============================================================================
// DIALOGS & COMBOBOXES
// ============================================================================

function RewardModal({ open, onOpenChange, initialReward, onSave, modifiers, cosmetics, initialTrack, levelNumber }: {
    open: boolean, onOpenChange: (v: boolean) => void, initialReward: RewardDraft, onSave: (r: RewardDraft, track: 'free' | 'premium') => void, modifiers: any[], cosmetics: any[], initialTrack: 'free' | 'premium', levelNumber: number
}) {
    const [reward, setReward] = useState<RewardDraft>(initialReward);
    const [isPremiumOnly, setIsPremiumOnly] = useState(initialTrack === 'premium');

    // Map initial reward to the corresponding Tab
    const defaultTab = ["ITEM", "WEAPON", "MONEY", "ROLE"].includes(initialReward.type) ? initialReward.type.toLowerCase() : (["PROFILE_BANNER", "AVATAR_BORDER"].includes(initialReward.type) ? "website" : "item");
    const [activeTab, setActiveTab] = useState(defaultTab);

    // When tab changes, update the category and type appropriately
    const handleTabChange = (val: string) => {
        setActiveTab(val);
        const newReward = { ...reward, itemId: "" };
        if (val === 'item') { newReward.category = "IN_GAME"; newReward.type = "ITEM"; newReward.amount = 1; }
        else if (val === 'weapon') { newReward.category = "IN_GAME"; newReward.type = "WEAPON"; newReward.weaponType = "Melee"; newReward.modIndex = 1; newReward.amount = 1; }
        else if (val === 'money') { newReward.category = "IN_GAME"; newReward.type = "MONEY"; newReward.amount = 100; }
        else if (val === 'role') { newReward.category = "IN_GAME"; newReward.type = "ROLE"; }
        else if (val === 'website') { newReward.category = "WEBSITE"; newReward.type = "PROFILE_BANNER"; }
        setReward(newReward);
    };

    const commitChanges = () => {
        if (!reward.itemId && reward.type !== 'MONEY') {
            alert("Reward identifier is required!");
            return;
        }

        // if weapon, assign wmDetailId before saving
        if (reward.type === 'WEAPON') {
            const selectedMod = modifiers.find(m => m.weapon_type === reward.weaponType && m.rarity === reward.rarity && m.mod_index === reward.modIndex);
            if (selectedMod) {
                reward.wmDetailId = selectedMod.id;
            }
        }

        onSave(reward, isPremiumOnly ? 'premium' : 'free');
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[600px] bg-zinc-950 border-white/10 text-white">
                <DialogHeader>
                    <DialogTitle>Configure Reward</DialogTitle>
                    <DialogDescription>
                        Setting reward for Level {levelNumber}
                    </DialogDescription>
                </DialogHeader>

                <div className="flex items-center space-x-3 mt-4 px-1">
                    <Switch id="premium-mode" checked={isPremiumOnly} onCheckedChange={setIsPremiumOnly} />
                    <Label htmlFor="premium-mode" className="text-yellow-500 font-bold cursor-pointer">Is Premium Only?</Label>
                </div>

                <Tabs value={activeTab} onValueChange={handleTabChange} className="mt-4">
                    <TabsList className="bg-black border border-white/5 p-1 w-full justify-start overflow-x-auto">
                        <TabsTrigger value="item" className="data-[state=active]:bg-zinc-800">Item</TabsTrigger>
                        <TabsTrigger value="weapon" className="data-[state=active]:bg-zinc-800">Weapon</TabsTrigger>
                        <TabsTrigger value="money" className="data-[state=active]:bg-zinc-800">Money</TabsTrigger>
                        <TabsTrigger value="role" className="data-[state=active]:bg-zinc-800">Role</TabsTrigger>
                        <TabsTrigger value="website" className="data-[state=active]:bg-zinc-800">Website Cosmetic</TabsTrigger>
                    </TabsList>

                    <div className="bg-black/50 border border-white/5 rounded-lg p-5 mt-4 min-h-[250px]">
                        <TabsContent value="item" className="space-y-4 m-0">
                            <div className="space-y-1.5">
                                <Label className="text-xs text-zinc-400">Search Item ID</Label>
                                <ItemSearchCombobox value={reward.itemId} onChange={(val) => setReward({ ...reward, itemId: val })} requireWeapon={false} />
                            </div>
                            <div className="space-y-1.5 w-1/3">
                                <Label className="text-xs text-zinc-400">Amount to Give</Label>
                                <Input type="number" min={1} value={reward.amount} onChange={(e) => setReward({ ...reward, amount: parseInt(e.target.value) || 1 })} className="bg-black border-white/10" />
                            </div>
                        </TabsContent>

                        <TabsContent value="weapon" className="space-y-4 m-0">
                            <div className="space-y-1.5">
                                <Label className="text-xs text-yellow-500">Weapon ID (Requires Weapon Type)</Label>
                                <ItemSearchCombobox value={reward.itemId} onChange={(val) => setReward({ ...reward, itemId: val })} requireWeapon={true} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <Label className="text-xs text-zinc-400">Combat Type</Label>
                                    <Select value={reward.weaponType} onValueChange={(val: any) => setReward({ ...reward, weaponType: val, modIndex: 1 })}>
                                        <SelectTrigger className="bg-black border-white/10"><SelectValue /></SelectTrigger>
                                        <SelectContent className="bg-zinc-900 border-white/10 text-white">
                                            <SelectItem value="Melee">Melee</SelectItem>
                                            <SelectItem value="Ranged">Ranged</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs text-zinc-400">Rarity</Label>
                                    <Select value={reward.rarity} onValueChange={(val) => setReward({ ...reward, rarity: val })}>
                                        <SelectTrigger className="bg-black border-white/10 capitalize"><SelectValue /></SelectTrigger>
                                        <SelectContent className="bg-zinc-900 border-white/10 text-white">
                                            {["good", "great", "epic", "insane", "legendary"].map(r => (
                                                <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-zinc-400">Modifier Blueprint</Label>
                                <Select value={(reward.modIndex || 1).toString()} onValueChange={(val) => setReward({ ...reward, modIndex: parseInt(val) })}>
                                    <SelectTrigger className="bg-black border-white/10 w-full text-left truncate"><SelectValue /></SelectTrigger>
                                    <SelectContent className="bg-zinc-900 text-white border-white/10 max-w-[400px]">
                                        {modifiers.filter(m => m.weapon_type === reward.weaponType && m.rarity === reward.rarity).map(m => (
                                            <SelectItem key={m.id} value={m.mod_index.toString()}>
                                                {m.mod_index} - {m.modifier_name}
                                            </SelectItem>
                                        ))}
                                        {modifiers.filter(m => m.weapon_type === reward.weaponType && m.rarity === reward.rarity).length === 0 && (
                                            <SelectItem value="1" disabled>No modifiers found for {reward.weaponType} ({reward.rarity})</SelectItem>
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>
                        </TabsContent>

                        <TabsContent value="money" className="space-y-4 m-0">
                            <div className="space-y-1.5">
                                <Label className="text-xs text-green-400 font-bold">In-Game Money Amount</Label>
                                <div className="relative w-1/2">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">$</span>
                                    <Input type="number" min={1} value={reward.amount} onChange={(e) => setReward({ ...reward, amount: parseInt(e.target.value) || 1 })} className="pl-7 bg-black border-white/10" />
                                </div>
                            </div>
                        </TabsContent>

                        <TabsContent value="role" className="space-y-4 m-0">
                            <div className="space-y-1.5">
                                <Label className="text-xs text-purple-400 font-bold">Role Name</Label>
                                <Input placeholder="e.g. VIP, Donator, Member..." value={reward.itemId} onChange={(e) => setReward({ ...reward, itemId: e.target.value })} className="bg-black border-white/10" />
                                <p className="text-xs text-zinc-500">Text must exactly match the Role name configured on the backend.</p>
                            </div>
                        </TabsContent>

                        <TabsContent value="website" className="space-y-4 m-0">
                            <div className="space-y-1.5 mb-4">
                                <Label className="text-xs text-zinc-400">Type of Cosmetic</Label>
                                <Select value={reward.type} onValueChange={(val) => setReward({ ...reward, type: val, itemId: "" })}>
                                    <SelectTrigger className="bg-black border-white/10 w-1/2"><SelectValue /></SelectTrigger>
                                    <SelectContent className="bg-zinc-900 border-white/10 text-white">
                                        <SelectItem value="PROFILE_BANNER">Profile Banner</SelectItem>
                                        <SelectItem value="AVATAR_BORDER">Avatar Border</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-blue-400 font-bold">Select {reward.type === 'PROFILE_BANNER' ? 'Banner' : 'Border'}</Label>
                                <CosmeticCombobox value={reward.itemId} onChange={(val) => setReward({ ...reward, itemId: val })} type={reward.type as any} cosmetics={cosmetics} />
                            </div>
                        </TabsContent>
                    </div>

                </Tabs>

                <DialogFooter className="mt-2">
                    <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={commitChanges} className="bg-yellow-500 text-black hover:bg-yellow-600">Save Reward</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function ItemSearchCombobox({ value, onChange, requireWeapon }: { value: string, onChange: (v: string) => void, requireWeapon: boolean }) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");
    const [results, setResults] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [queueing, setQueueing] = useState(false);

    useEffect(() => {
        if (!open) return;
        const delayDebounceTask = setTimeout(async () => {
            setLoading(true);
            const data = await searchPzItems(search, requireWeapon);
            setResults(data);
            setLoading(false);
        }, 400);

        return () => clearTimeout(delayDebounceTask);
    }, [search, open]);

    const handleQueueItem = async (itemId: string) => {
        setQueueing(true);

        // if we are NOT requiring a weapon, ensure they aren't trying to queue an explicitly known weapon
        if (!requireWeapon) {
            const checkData = await searchPzItems(itemId, true);
            if (checkData && checkData.some(i => i.item_id === itemId || i.display_name === itemId)) {
                alert(`Error: '${itemId}' is already tracked as a Weapon. Please use the Weapon tab for this item.`);
                setQueueing(false);
                return;
            }
        }

        const res = await trackItemForProcessingIfMissing(itemId);
        if (res.success) {
            onChange(itemId);
            setOpen(false);
        } else {
            alert("Error queueing item: " + res.error);
        }
        setQueueing(false);
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between h-10 bg-black border-white/10 text-white hover:bg-zinc-900 text-sm font-normal">
                    {value ? value : "Search item id..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                className="w-[450px] p-0 bg-zinc-950 border-white/10 text-white z-[9999]"
                align="start"
                onPointerDownOutside={(e) => e.preventDefault()}
                onInteractOutside={(e) => e.preventDefault()}
            >
                <Command className="bg-transparent" shouldFilter={false}>
                    <CommandInput placeholder="Type Base.Axe..." value={search} onValueChange={setSearch} className="text-white" />
                    <CommandList className="max-h-[250px] overflow-auto">
                        <CommandEmpty className="p-4 text-center text-sm text-zinc-500">
                            {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : (
                                <div className="space-y-3">
                                    <p>No item found matching "{search}".</p>
                                    {search && (
                                        <Button size="sm" variant="outline" className="w-full text-xs border-dashed" onClick={() => handleQueueItem(search)} disabled={queueing}>
                                            {queueing ? <Loader2 className="w-3 h-3 animate-spin mr-2" /> : null}
                                            Queue '{search}' via Bridge Data Sync
                                        </Button>
                                    )}
                                </div>
                            )}
                        </CommandEmpty>
                        <CommandGroup>
                            {results.map((item) => (
                                <CommandItem
                                    key={item.item_id}
                                    value={item.display_name} // Still search/filter by display name primarily
                                    className="text-white aria-selected:bg-zinc-800 cursor-pointer text-sm flex items-center p-2"
                                    onSelect={(currentValue) => {
                                        if (requireWeapon && item.item_type !== 'Weapon') {
                                            alert("Error: This slot requires a WEAPON. Selected item type: " + (item.item_type || 'Unknown'));
                                            return;
                                        }
                                        onChange(item.item_id); // we still want to save the item_id as the value
                                        setOpen(false);
                                    }}
                                >
                                    <Check className={cn("mr-3 h-4 w-4 text-yellow-500 shrink-0", value === item.item_id ? "opacity-100" : "opacity-0")} />

                                    {item.icon_url ? (
                                        <Image src={item.icon_url} alt={item.display_name} width={32} height={32} className="w-8 h-8 rounded border border-white/10 bg-zinc-900 object-contain mr-3 shrink-0" unoptimized />
                                    ) : (
                                        <div className="w-8 h-8 rounded border border-white/10 bg-zinc-900 flex items-center justify-center mr-3 shrink-0 text-xs text-zinc-600">?</div>
                                    )}

                                    <div className="flex-1 overflow-hidden flex flex-col justify-center">
                                        <div className="flex items-center gap-2">
                                            <span className="truncate font-medium">{item.display_name}</span>
                                            {item.item_type === 'Weapon' && <span className="text-[9px] text-yellow-500 bg-yellow-500/10 px-1 py-0.5 rounded uppercase font-bold tracking-wider shrink-0">Weapon</span>}
                                        </div>
                                        <span className="truncate text-xs text-zinc-500 font-mono">{item.item_id}</span>
                                    </div>
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}

function CosmeticCombobox({ value, onChange, type, cosmetics }: { value: string, onChange: (v: string) => void, type: "PROFILE_BANNER" | "AVATAR_BORDER", cosmetics: any[] }) {
    const [open, setOpen] = useState(false);

    const mappedType = type === 'PROFILE_BANNER' ? 'profile_banner' : 'avatar_border';
    const filtered = cosmetics.filter(c => c.type === mappedType);
    const selected = filtered.find(c => c.id === value);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between h-12 bg-black border-white/10 text-white hover:bg-zinc-900 text-sm font-normal">
                    {selected ? (
                        <div className="flex items-center gap-3">
                            {selected.asset_url && <Image src={selected.asset_url} alt={selected.name} width={32} height={32} className="rounded object-cover border border-white/10 bg-zinc-900" />}
                            <span>{selected.name}</span>
                        </div>
                    ) : "Select cosmetic..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                className="w-[450px] p-0 bg-zinc-950 border-white/10 text-white z-[9999]"
                align="start"
                onPointerDownOutside={(e) => e.preventDefault()}
                onInteractOutside={(e) => e.preventDefault()}
            >
                <Command className="bg-transparent">
                    <CommandInput placeholder={`Search ${type.replace('_', ' ')}...`} className="text-white" />
                    <CommandList className="max-h-[300px] overflow-auto">
                        <CommandEmpty className="p-3 text-center text-sm text-zinc-500">Not found.</CommandEmpty>
                        <CommandGroup>
                            {filtered.map((item) => (
                                <CommandItem
                                    key={item.id}
                                    value={item.name}
                                    className="text-white aria-selected:bg-zinc-800 cursor-pointer flex items-center gap-3 p-2"
                                    onSelect={() => {
                                        onChange(item.id);
                                        setOpen(false);
                                    }}
                                >
                                    <Check className={cn("h-4 w-4 text-yellow-500 shrink-0", value === item.id ? "opacity-100" : "opacity-0")} />
                                    {item.asset_url && <Image src={item.asset_url} alt={item.name} width={40} height={40} className="rounded object-cover border border-white/5 bg-zinc-900" />}
                                    <span className="truncate flex-1">{item.name}</span>
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
