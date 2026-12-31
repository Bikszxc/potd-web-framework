"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash, Save, Loader2, PlayCircle, CheckCircle2, Skull, Edit } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { adminFetchWeeklyChallengeTemplates, adminCreateWeeklyChallengeTemplate, adminDeleteWeeklyChallengeTemplate, adminUpdateWeeklyChallengeTemplate } from "@/app/actions/pineapple-pass-actions";
import { createClient } from "@/utils/supabase/client";
import { PlayerStatJsonViewer } from "@/components/admin/player-stat-json-viewer";
import { toast } from "sonner"; // Assuming toast is available, fallback to alert if not

export default function WeeklyChallengesManager() {
    const supabase = createClient();
    const [templates, setTemplates] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    // Form State
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [statPath, setStatPath] = useState("kills.zombies");
    const [isCustomPath, setIsCustomPath] = useState(false);
    const [statReq, setStatReq] = useState(500);
    const [xpReward, setXpReward] = useState(500);
    const [resetOnDeath, setResetOnDeath] = useState(false);

    // Edit State
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editId, setEditId] = useState<string | null>(null);

    const loadTemplates = async () => {
        setLoading(true);
        const res = await adminFetchWeeklyChallengeTemplates();
        if (res.success) {
            setTemplates(res.data || []);
        } else {
            console.error(res.error);
        }
        setLoading(false);
    };

    useEffect(() => {
        loadTemplates();
    }, []);

    const handleCreateTemplate = async () => {
        if (!title || !description || !statPath || statReq <= 0 || xpReward <= 0) {
            alert("Please fill out all fields correctly.");
            return;
        }

        setIsSaving(true);
        const res = await adminCreateWeeklyChallengeTemplate({
            title,
            description,
            stat_path_notation: statPath,
            stat_requirement: statReq,
            xp_reward: xpReward,
            reset_on_death: resetOnDeath
        });

        setIsSaving(false);
        if (!res.success) {
            alert("Error creating template: " + res.error);
        } else {
            setIsCreateOpen(false);
            setTitle("");
            setDescription("");
            setResetOnDeath(false);
            loadTemplates();
        }
    };

    const handleEditClick = (t: any) => {
        setEditId(t.id);
        setTitle(t.title);
        setDescription(t.description);

        // Handle custom path dropdown logic
        const commonPaths = ["kills.zombies", "kills.bandits", "hours_survived", "distance_traveled"];
        if (commonPaths.includes(t.stat_path_notation)) {
            setStatPath(t.stat_path_notation);
            setIsCustomPath(false);
        } else {
            setStatPath(t.stat_path_notation);
            setIsCustomPath(true);
        }

        setStatReq(t.stat_requirement);
        setXpReward(t.xp_reward);
        setResetOnDeath(t.reset_on_death);
        setIsEditOpen(true);
    };

    const handleUpdateTemplate = async () => {
        if (!editId || !title || !description || !statPath || statReq <= 0 || xpReward <= 0) {
            alert("Please fill out all fields correctly.");
            return;
        }

        setIsSaving(true);
        const res = await adminUpdateWeeklyChallengeTemplate(editId, {
            title,
            description,
            stat_path_notation: statPath,
            stat_requirement: statReq,
            xp_reward: xpReward,
            reset_on_death: resetOnDeath
        });

        setIsSaving(false);
        if (!res.success) {
            alert("Error updating template: " + res.error);
        } else {
            setIsEditOpen(false);
            setEditId(null);
            setTitle("");
            setDescription("");
            setResetOnDeath(false);
            loadTemplates();
        }
    };

    const handleDeleteTemplate = async (id: string) => {
        if (!confirm("Are you sure? This will delete the template. Note: You cannot delete a template that is currently active.")) return;

        const res = await adminDeleteWeeklyChallengeTemplate(id);
        if (!res.success) {
            alert("Error deleting: " + res.error);
        } else {
            loadTemplates();
        }
    };

    const handleForceRotation = async () => {
        if (!confirm("Are you sure? This will manually trigger the rotation RPC and cycle out the current active challenges for a new set of 3.")) return;

        const { error } = await supabase.rpc('rotate_weekly_challenges');
        if (error) {
            alert("Failed to rotate challenges: " + error.message);
        } else {
            alert("Rotation successful! The active challenges have been refreshed.");
            loadTemplates();
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-zinc-900/50 p-6 rounded-xl border border-white/5">
                <div>
                    <h2 className="text-xl font-semibold text-white">Weekly Challenges</h2>
                    <p className="text-sm text-zinc-400">Manage challenge templates and trigger rotations.</p>
                </div>
                <div className="flex gap-4">
                    <Button variant="outline" className="border-white/10 text-white hover:bg-zinc-800" onClick={handleForceRotation}>
                        <PlayCircle className="w-4 h-4 mr-2 text-zinc-400" /> Force Rotate Reset
                    </Button>

                    <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
                        <DialogTrigger asChild>
                            <Button className="bg-blue-600 hover:bg-blue-700 text-white font-bold" onClick={() => {
                                // Reset form state for new creation
                                setEditId(null);
                                setTitle("");
                                setDescription("");
                                setStatPath("kills.zombies");
                                setIsCustomPath(false);
                                setStatReq(500);
                                setXpReward(500);
                                setResetOnDeath(false);
                            }}>
                                <Plus className="w-4 h-4 mr-2" /> Add Template
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="bg-zinc-950 border-white/10 text-white sm:max-w-[500px]">
                            <DialogHeader>
                                <DialogTitle>Create Challenge Template</DialogTitle>
                                <DialogDescription>Configure a new challenge that can be selected during the weekly rotation.</DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4 py-4">
                                <div className="space-y-2">
                                    <Label>Challenge Title</Label>
                                    <Input placeholder="e.g. Zombie Slayer" value={title} onChange={(e) => setTitle(e.target.value)} className="bg-black border-white/10 text-white" />
                                </div>
                                <div className="space-y-2">
                                    <Label>Description</Label>
                                    <Input placeholder="e.g. Kill 500 zombies" value={description} onChange={(e) => setDescription(e.target.value)} className="bg-black border-white/10 text-white" />
                                </div>
                                <div className="space-y-2">
                                    <Label>Player Stat JSON Path</Label>
                                    <div className="flex gap-2">
                                        <Select value={isCustomPath ? "custom" : statPath} onValueChange={(val) => {
                                            if (val === "custom") {
                                                setIsCustomPath(true);
                                                setStatPath("");
                                            } else {
                                                setIsCustomPath(false);
                                                setStatPath(val);
                                            }
                                        }}>
                                            <SelectTrigger className="bg-black border-white/10 w-[180px] shrink-0">
                                                <SelectValue placeholder="Select event..." />
                                            </SelectTrigger>
                                            <SelectContent className="bg-zinc-900 border-white/10 text-white">
                                                <SelectItem value="kills.zombies">Zombie Kills</SelectItem>
                                                <SelectItem value="kills.bandits">Bandit Kills</SelectItem>
                                                <SelectItem value="hours_survived">Hours Survived</SelectItem>
                                                <SelectItem value="distance_traveled">Distance Traveled</SelectItem>
                                                <SelectItem value="custom" className="text-yellow-500 font-bold">Custom Path...</SelectItem>
                                            </SelectContent>
                                        </Select>

                                        {isCustomPath && (
                                            <div className="flex gap-2 flex-1">
                                                <Input
                                                    placeholder="e.g. kills.dogs"
                                                    value={statPath}
                                                    onChange={(e) => setStatPath(e.target.value)}
                                                    className="bg-black border-yellow-500/50 text-white font-mono flex-1 focus-visible:ring-yellow-500/50"
                                                />
                                                <PlayerStatJsonViewer />
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>Stat Target Amount</Label>
                                        <Input type="number" min={1} value={statReq} onChange={(e) => setStatReq(parseInt(e.target.value))} className="bg-black border-white/10" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-yellow-500 font-bold">XP Reward</Label>
                                        <Input type="number" min={1} value={xpReward} onChange={(e) => setXpReward(parseInt(e.target.value))} className="bg-black border-white/10 text-yellow-500 font-bold" />
                                    </div>
                                </div>
                                <div className="flex items-center space-x-2 pt-2 border-t border-white/10">
                                    <input
                                        type="checkbox"
                                        id="resetOnDeath"
                                        checked={resetOnDeath}
                                        onChange={(e) => setResetOnDeath(e.target.checked)}
                                        className="w-4 h-4 rounded border-white/10 bg-black text-red-500 focus:ring-red-500"
                                    />
                                    <Label htmlFor="resetOnDeath" className="text-sm font-bold text-red-400 flex items-center gap-1 cursor-pointer">
                                        <Skull className="w-4 h-4" /> Reset Progress on Death
                                    </Label>
                                </div>
                            </div>
                            <DialogFooter>
                                <Button variant="ghost" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
                                <Button onClick={handleCreateTemplate} disabled={isSaving} className="bg-blue-600 hover:bg-blue-700 text-white">
                                    {isSaving ? "Saving..." : "Create Template"}
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>

                    <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                        <DialogContent className="bg-zinc-950 border-white/10 text-white sm:max-w-[500px]">
                            <DialogHeader>
                                <DialogTitle>Edit Challenge Template</DialogTitle>
                                <DialogDescription>Modify the properties of this existing challenge template.</DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4 py-4">
                                <div className="space-y-2">
                                    <Label>Challenge Title</Label>
                                    <Input placeholder="e.g. Zombie Slayer" value={title} onChange={(e) => setTitle(e.target.value)} className="bg-black border-white/10 text-white" />
                                </div>
                                <div className="space-y-2">
                                    <Label>Description</Label>
                                    <Input placeholder="e.g. Kill 500 zombies" value={description} onChange={(e) => setDescription(e.target.value)} className="bg-black border-white/10 text-white" />
                                </div>
                                <div className="space-y-2">
                                    <Label>Player Stat JSON Path</Label>
                                    <div className="flex gap-2">
                                        <Select value={isCustomPath ? "custom" : statPath} onValueChange={(val) => {
                                            if (val === "custom") {
                                                setIsCustomPath(true);
                                                setStatPath("");
                                            } else {
                                                setIsCustomPath(false);
                                                setStatPath(val);
                                            }
                                        }}>
                                            <SelectTrigger className="bg-black border-white/10 w-[180px] shrink-0">
                                                <SelectValue placeholder="Select event..." />
                                            </SelectTrigger>
                                            <SelectContent className="bg-zinc-900 border-white/10 text-white">
                                                <SelectItem value="kills.zombies">Zombie Kills</SelectItem>
                                                <SelectItem value="kills.bandits">Bandit Kills</SelectItem>
                                                <SelectItem value="hours_survived">Hours Survived</SelectItem>
                                                <SelectItem value="distance_traveled">Distance Traveled</SelectItem>
                                                <SelectItem value="custom" className="text-yellow-500 font-bold">Custom Path...</SelectItem>
                                            </SelectContent>
                                        </Select>

                                        {isCustomPath && (
                                            <div className="flex gap-2 flex-1">
                                                <Input
                                                    placeholder="e.g. kills.dogs"
                                                    value={statPath}
                                                    onChange={(e) => setStatPath(e.target.value)}
                                                    className="bg-black border-yellow-500/50 text-white font-mono flex-1 focus-visible:ring-yellow-500/50"
                                                />
                                                <PlayerStatJsonViewer />
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>Stat Target Amount</Label>
                                        <Input type="number" min={1} value={statReq} onChange={(e) => setStatReq(parseInt(e.target.value))} className="bg-black border-white/10" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-yellow-500 font-bold">XP Reward</Label>
                                        <Input type="number" min={1} value={xpReward} onChange={(e) => setXpReward(parseInt(e.target.value))} className="bg-black border-white/10 text-yellow-500 font-bold" />
                                    </div>
                                </div>
                                <div className="flex items-center space-x-2 pt-2 border-t border-white/10">
                                    <input
                                        type="checkbox"
                                        id="editResetOnDeath"
                                        checked={resetOnDeath}
                                        onChange={(e) => setResetOnDeath(e.target.checked)}
                                        className="w-4 h-4 rounded border-white/10 bg-black text-red-500 focus:ring-red-500"
                                    />
                                    <Label htmlFor="editResetOnDeath" className="text-sm font-bold text-red-400 flex items-center gap-1 cursor-pointer">
                                        <Skull className="w-4 h-4" /> Reset Progress on Death
                                    </Label>
                                </div>
                            </div>
                            <DialogFooter>
                                <Button variant="ghost" onClick={() => setIsEditOpen(false)}>Cancel</Button>
                                <Button onClick={handleUpdateTemplate} disabled={isSaving} className="bg-blue-600 hover:bg-blue-700 text-white">
                                    {isSaving ? "Saving..." : "Save Changes"}
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            {loading ? (
                <div className="flex justify-center p-8">
                    <Loader2 className="w-8 h-8 animate-spin text-zinc-500" />
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {templates.length === 0 && <p className="text-zinc-500 col-span-full">No templates found.</p>}
                    {templates.map(t => (
                        <Card key={t.id} className={`bg-black/50 border-white/5 flex flex-col ${t.is_currently_active ? 'border-blue-500/50' : ''}`}>
                            <CardHeader className="pb-3 border-b border-white/5 relative">
                                {t.is_currently_active && (
                                    <div className="absolute top-2 right-2 text-blue-500 text-xs flex items-center gap-1 font-bold bg-blue-500/10 px-2 py-0.5 rounded">
                                        <CheckCircle2 className="w-3 h-3" /> ACTIVE WEEK
                                    </div>
                                )}
                                <CardTitle className="text-base text-white pr-20">{t.title}</CardTitle>
                                <CardDescription className="text-xs line-clamp-2 min-h-[32px]">{t.description}</CardDescription>
                            </CardHeader>
                            <CardContent className="p-4 flex-1 space-y-2">
                                {t.reset_on_death && (
                                    <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded inline-flex items-center gap-1 mb-2">
                                        <Skull className="w-3 h-3" /> Resets on death
                                    </div>
                                )}
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-zinc-500">Stat Target</span>
                                    <span className="text-zinc-300 font-mono">{t.stat_path_notation} ({t.stat_requirement})</span>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-zinc-500">XP Reward</span>
                                    <span className="text-yellow-500 font-bold">+{t.xp_reward} XP</span>
                                </div>
                            </CardContent>
                            <CardFooter className="p-2 border-t border-white/5 bg-zinc-900/50 flex gap-2">
                                <Button variant="ghost" className="flex-1 h-8 text-xs text-blue-400 hover:text-blue-300 hover:bg-blue-500/10" onClick={() => handleEditClick(t)}>
                                    <Edit className="w-3 h-3 mr-1" /> Edit
                                </Button>
                                <Button variant="ghost" className="flex-1 h-8 text-xs text-red-500 hover:text-red-400 hover:bg-red-500/10" onClick={() => handleDeleteTemplate(t.id)}>
                                    <Trash className="w-3 h-3 mr-1" /> Delete
                                </Button>
                            </CardFooter>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
