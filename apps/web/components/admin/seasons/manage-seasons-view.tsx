"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { CalendarDays, Plus, Trophy, Archive, AlertTriangle, Loader2, MoreVertical, Pencil, Trash2, Upload, CloudLightning } from "lucide-react"
import { startNewSeason, endCurrentSeason, updateSeason, deleteSeason } from "@/app/actions/admin-leaderboard-actions"
import { toast } from "sonner"
import { format } from "date-fns"
import { SeasonLogoUploadDialog } from "@/components/admin/seasons/season-logo-upload-dialog"
import { SeasonRewardsInput, SeasonRewards } from "@/components/admin/seasons/season-rewards-input"

interface ManageSeasonsViewProps {
    initialSeasons: {
        active: any
        upcoming: any[]
        history: any[]
    }
}

export function ManageSeasonsView({ initialSeasons }: ManageSeasonsViewProps) {
    // Note: We rely on server revalidation to update the UI, but we keep local state for optimistic vibes or just simplicity if needed.
    // Actually, since we revalidatePath, props *should* update if this was a server component children, but since it's client, 
    // we need to either router.refresh() or just trust the initialSeasons prompt update if the parent re-renders.
    // For now we'll just use the initialSeasons passed down.

    const [seasons, setSeasons] = useState(initialSeasons)

    useEffect(() => {
        setSeasons(initialSeasons)
    }, [initialSeasons])

    const [isDialogOpen, setIsDialogOpen] = useState(false)
    const [dialogMode, setDialogMode] = useState<"create" | "edit">("create")
    const [editingSeason, setEditingSeason] = useState<any>(null)
    const [isLoading, setIsLoading] = useState(false)

    // Upload Dialog State
    const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false)

    // Form State
    const [formData, setFormData] = useState({
        name: "",
        logoUrl: "",
        startAt: "",
        endAt: "",
        rewards: { overall: [], earners: [], factions: [] } as SeasonRewards
    })

    const openCreateDialog = () => {
        setDialogMode("create")
        setFormData({ name: "", logoUrl: "", startAt: "", endAt: "", rewards: { overall: [], earners: [], factions: [] } })
        setEditingSeason(null)
        setIsDialogOpen(true)
    }

    const openEditDialog = (season: any) => {
        setDialogMode("edit")
        setEditingSeason(season)

        // Helper to convert UTC date string to local "YYYY-MM-DDTHH:mm" for input
        const toLocalISO = (dateStr: string) => {
            const date = new Date(dateStr)
            const pad = (num: number) => String(num).padStart(2, '0')
            const year = date.getFullYear()
            const month = pad(date.getMonth() + 1)
            const day = pad(date.getDate())
            const hours = pad(date.getHours())
            const minutes = pad(date.getMinutes())
            return `${year}-${month}-${day}T${hours}:${minutes}`
        }

        setFormData({
            name: season.name,
            logoUrl: season.logo_url || "",
            startAt: season.start_at ? toLocalISO(season.start_at) : "",
            endAt: season.end_at ? toLocalISO(season.end_at) : "",
            rewards: season.rewards || { overall: [], earners: [], factions: [] }
        })
        setIsDialogOpen(true)
    }

    const handleLogoUploaded = (url: string) => {
        setFormData(prev => ({ ...prev, logoUrl: url }))
    }

    const handleSubmit = async () => {
        if (!formData.name) return toast.error("Season name is required")
        if (!formData.logoUrl) return toast.error("Season logo is required")

        setIsLoading(true)

        // Convert local datetime inputs to UTC ISO strings
        const startAtISO = formData.startAt ? new Date(formData.startAt).toISOString() : undefined
        const endAtISO = formData.endAt ? new Date(formData.endAt).toISOString() : undefined

        let result
        if (dialogMode === "create") {
            result = await startNewSeason(formData.name, formData.logoUrl, startAtISO, endAtISO, formData.rewards)
        } else {
            result = await updateSeason(editingSeason.id, {
                name: formData.name,
                logo_url: formData.logoUrl,
                start_at: startAtISO,
                end_at: endAtISO,
                rewards: formData.rewards
            })
        }

        setIsLoading(false)

        if (result.error) {
            toast.error(result.error)
        } else {
            toast.success(dialogMode === "create" ? "Season created" : "Season updated")
            setIsDialogOpen(false)
            // Ideally router.refresh() or similar here, relying on server revalidation
        }
    }

    const handleDelete = async (id: string) => {
        if (!confirm("Delete this season permanently?")) return
        const result = await deleteSeason(id)
        if (result.error) toast.error(result.error)
        else toast.success("Season deleted")
    }

    const handleEndSeason = async () => {
        if (!confirm("End current season?")) return
        setIsLoading(true)
        const result = await endCurrentSeason()
        setIsLoading(false)
        if (result.error) toast.error(result.error)
        else toast.success("Season ended")
    }

    return (
        <div className="space-y-8">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold text-white">Seasons</h2>
                    <p className="text-sm text-zinc-400">Manage competitive seasons, schedules, and archives.</p>
                </div>

                <Button onClick={openCreateDialog} disabled={!!seasons.active && dialogMode === 'create'}>
                    <Plus className="w-4 h-4 mr-2" />
                    New Season
                </Button>
            </div>

            {/* Main Form Dialog */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="bg-zinc-950 border-white/10 text-white sm:max-w-md max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{dialogMode === "create" ? "Start New Season" : "Edit Season"}</DialogTitle>
                        <DialogDescription className="text-zinc-400">
                            Configure season details and branding.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label>Season Name</Label>
                            <Input
                                placeholder="e.g. Season 4: Winter Protocol"
                                className="bg-black/20 border-white/10"
                                value={formData.name}
                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Start Date</Label>
                                <Input
                                    type="datetime-local"
                                    className="bg-black/20 border-white/10"
                                    value={formData.startAt}
                                    onChange={e => setFormData({ ...formData, startAt: e.target.value })}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>End Date (Optional)</Label>
                                <Input
                                    type="datetime-local"
                                    className="bg-black/20 border-white/10"
                                    value={formData.endAt}
                                    onChange={e => setFormData({ ...formData, endAt: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label>Season Logo</Label>

                            <div className="border-2 border-dashed border-white/10 rounded-lg p-4 bg-black/20 flex flex-col items-center gap-4">
                                {formData.logoUrl ? (
                                    <div className="relative group">
                                        <div className="h-32 w-32 rounded-lg overflow-hidden border border-white/10">
                                            <img src={formData.logoUrl} className="w-full h-full object-cover" />
                                        </div>
                                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                            <Button size="sm" variant="secondary" onClick={() => setIsUploadDialogOpen(true)}>
                                                Change
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center gap-2 text-zinc-500 py-4">
                                        <Upload className="w-8 h-8 opacity-50" />
                                        <span className="text-xs">No logo selected</span>
                                    </div>
                                )}

                                {!formData.logoUrl && (
                                    <Button variant="outline" onClick={() => setIsUploadDialogOpen(true)} className="w-full border-white/10 hover:bg-white/5">
                                        <Upload className="w-4 h-4 mr-2" /> Upload Logo
                                    </Button>
                                )}
                            </div>

                            {/* Hidden/Disabled Input for URL visibility/debug */}
                            <Input
                                disabled
                                value={formData.logoUrl}
                                className="bg-black/10 border-white/5 text-zinc-500 text-xs hidden"
                            />
                        </div>

                        {/* Rewards Input */}
                        <div className="border-t border-white/10 pt-4">
                            <SeasonRewardsInput
                                value={formData.rewards}
                                onChange={(r) => setFormData({ ...formData, rewards: r })}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsDialogOpen(false)} className="border-white/10">Cancel</Button>
                        <Button onClick={handleSubmit} disabled={isLoading}>
                            {isLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                            {dialogMode === "create" ? "Create Season" : "Save Changes"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Logo Upload Dialog */}
            <SeasonLogoUploadDialog
                isOpen={isUploadDialogOpen}
                onClose={() => setIsUploadDialogOpen(false)}
                onUploadSuccess={handleLogoUploaded}
            />

            <div className="grid gap-8">
                {/* Active Season */}
                <section>
                    <div className="flex items-center gap-2 mb-4">
                        <Trophy className="w-5 h-5 text-emerald-500" />
                        <h3 className="text-lg font-bold text-white">Active Season</h3>
                    </div>
                    {seasons.active ? (
                        <Card className="bg-black/20 border-white/5 overflow-hidden relative group">
                            <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none transition-opacity group-hover:opacity-20">
                                <Trophy className="w-32 h-32" />
                            </div>
                            <CardContent className="p-6">
                                <div className="flex flex-col md:flex-row gap-6 items-start md:items-center justify-between">
                                    <div className="flex items-center gap-6">
                                        <div className="h-24 w-24 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                                            {seasons.active.logo_url ? (
                                                <img src={seasons.active.logo_url} alt="Season Logo" className="w-full h-full object-cover" />
                                            ) : (
                                                <Trophy className="w-8 h-8 text-zinc-600" />
                                            )}
                                        </div>
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-3">
                                                <h3 className="text-2xl font-black text-white">{seasons.active.name}</h3>
                                                <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">LIVE</Badge>
                                            </div>
                                            <p className="text-sm font-mono text-zinc-400">
                                                Started: <span className="text-zinc-200">{format(new Date(seasons.active.start_at), 'PPP')}</span>
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button variant="outline" size="sm" onClick={() => openEditDialog(seasons.active)} className="border-white/10 hover:bg-white/5">
                                            <Pencil className="w-4 h-4 mr-2" /> Edit
                                        </Button>
                                        <Button variant="destructive" size="sm" onClick={handleEndSeason} className="bg-red-950/30 text-red-500 border border-red-500/20 hover:bg-red-950/50">
                                            <AlertTriangle className="w-4 h-4 mr-2" /> End Season
                                        </Button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="p-12 border-2 border-dashed border-white/10 rounded-xl flex flex-col items-center justify-center text-zinc-500 gap-4 bg-white/[0.02]">
                            <Archive className="w-10 h-10 opacity-50" />
                            <div className="text-center">
                                <p className="font-bold text-zinc-300">No active season</p>
                                <p className="text-sm">Start a new season to begin tracking stats.</p>
                            </div>
                            <Button onClick={openCreateDialog}>Start Season</Button>
                        </div>
                    )}
                </section>

                {/* Upcoming Seasons */}
                {seasons.upcoming && seasons.upcoming.length > 0 && (
                    <section>
                        <div className="flex items-center gap-2 mb-4">
                            <CloudLightning className="w-5 h-5 text-blue-400" />
                            <h3 className="text-lg font-bold text-white">Upcoming</h3>
                        </div>
                        <div className="grid gap-4">
                            {seasons.upcoming.map((season) => (
                                <SeasonListItem
                                    key={season.id}
                                    season={season}
                                    onEdit={openEditDialog}
                                    onDelete={handleDelete}
                                    status="upcoming"
                                />
                            ))}
                        </div>
                    </section>
                )}

                {/* History */}
                <section>
                    <div className="flex items-center gap-2 mb-4">
                        <Archive className="w-5 h-5 text-zinc-500" />
                        <h3 className="text-lg font-bold text-white">History</h3>
                    </div>
                    <div className="grid gap-4">
                        {seasons.history?.length > 0 ? (
                            seasons.history.map((season) => (
                                <SeasonListItem
                                    key={season.id}
                                    season={season}
                                    onEdit={openEditDialog}
                                    onDelete={handleDelete}
                                    status="ended"
                                />
                            ))
                        ) : (
                            <p className="text-sm text-zinc-600 italic">No archived seasons.</p>
                        )}
                    </div>
                </section>
            </div>
        </div>
    )
}

function SeasonListItem({ season, onEdit, onDelete, status }: { season: any, onEdit: (s: any) => void, onDelete: (id: string) => void, status: "upcoming" | "ended" }) {
    return (
        <div className="flex items-center justify-between p-4 bg-black/20 border border-white/5 rounded-xl hover:bg-white/5 transition-colors group">
            <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded bg-white/5 border border-white/5 flex items-center justify-center overflow-hidden shrink-0">
                    {season.logo_url ? <img src={season.logo_url} className="w-full h-full object-cover" /> : <CalendarDays className="w-5 h-5 text-zinc-600" />}
                </div>
                <div>
                    <div className="flex items-center gap-2">
                        <div className="font-bold text-white">{season.name}</div>
                        {status === "upcoming" && <Badge variant="secondary" className="text-[10px] h-5 bg-blue-500/10 text-blue-400 border-blue-500/20">SOON</Badge>}
                    </div>
                    <div className="text-xs text-zinc-500 font-mono mt-0.5">
                        {format(new Date(season.start_at), 'MMM d, yyyy')} - {season.end_at ? format(new Date(season.end_at), 'MMM d, yyyy') : '???'}
                    </div>
                </div>
            </div>

            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-zinc-500 hover:text-white">
                        <MoreVertical className="w-4 h-4" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-zinc-950 border-white/10 text-white">
                    <DropdownMenuItem onClick={() => onEdit(season)} className="cursor-pointer">
                        <Pencil className="w-4 h-4 mr-2" /> Edit Details
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onDelete(season.id)} className="cursor-pointer text-red-500 focus:text-red-500 focus:bg-red-500/10">
                        <Trash2 className="w-4 h-4 mr-2" /> Delete
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    )
}
