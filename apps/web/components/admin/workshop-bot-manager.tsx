"use client"

import { useState } from "react"
import { WorkshopTrack } from "@/types/workshop"
import { GamerCard, GamerButton } from "@/components/ui/gamer-ui"
import { addWorkshopTracks, deleteWorkshopTrack } from "@/app/actions/workshop-actions"
import { Trash2, Plus, Loader2, Link2, Clock, Hash, Globe } from "lucide-react"
import { toast } from "sonner"
import { formatDistanceToNow } from "date-fns"

interface WorkshopBotManagerProps {
    initialTracks: WorkshopTrack[]
}

export function WorkshopBotManager({ initialTracks: initialTracksProp }: WorkshopBotManagerProps) {
    const [tracks, setTracks] = useState<WorkshopTrack[]>(initialTracksProp)
    const [input, setInput] = useState("")
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [isDeleting, setIsDeleting] = useState<string | null>(null)

    const handleAdd = async () => {
        if (!input.trim()) return

        setIsSubmitting(true)
        const result = await addWorkshopTracks(input)

        if (result.success) {
            toast.success(`Broadcasting surveillance to ${result.count} new sectors.`)
            setInput("")
            // Refresh would be handled by revalidatePath, but we can optimistically update or just let the page reload
            window.location.reload()
        } else {
            toast.error(result.error || "uplink failed.")
        }
        setIsSubmitting(false)
    }

    const handleDelete = async (id: string) => {
        setIsDeleting(id)
        const result = await deleteWorkshopTrack(id)

        if (result.success) {
            toast.success("Sector removed from surveillance.")
            setTracks(tracks.filter(t => t.id !== id))
        } else {
            toast.error(result.error || "Failed to remove sector.")
        }
        setIsDeleting(null)
    }

    return (
        <div className="space-y-6">
            <GamerCard className="p-6">
                <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-500">
                        <Plus className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="font-bold text-white uppercase tracking-tight">Add Workshop Tracks</h3>
                        <p className="text-zinc-400 text-xs">Enter mod IDs separated by semicolons (e.g., 2392709985;2713914844)</p>
                    </div>
                </div>

                <div className="flex flex-col space-y-4">
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="2392709985;2713914844;..."
                        className="flex bg-zinc-950/50 border border-white/5 rounded-xl px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/50 min-h-[100px] resize-y font-mono"
                    />
                    <div className="flex">
                        <GamerButton
                            onClick={handleAdd}
                            disabled={isSubmitting || !input.trim()}
                            className="bg-indigo-600 hover:bg-indigo-500 w-full"
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                    SYNCING...
                                </>
                            ) : (
                                <>
                                    <Globe className="h-4 w-4 mr-2" />
                                    TRACK MODS
                                </>
                            )}
                        </GamerButton>
                    </div>
                </div>
            </GamerCard>

            <div className="grid gap-4">
                {tracks.length === 0 ? (
                    <div className="p-12 border border-dashed border-white/5 rounded-2xl text-center">
                        <Globe className="h-12 w-12 text-zinc-700 mx-auto mb-4 opacity-20" />
                        <p className="text-zinc-500 text-sm italic">No workshop tracks active in this sector.</p>
                    </div>
                ) : (
                    tracks.map((track) => (
                        <GamerCard key={track.id} className="p-4 group">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="h-12 w-12 rounded-lg bg-zinc-900 border border-white/5 overflow-hidden flex items-center justify-center shrink-0">
                                        {track.mod_image ? (
                                            <img
                                                src={track.mod_image}
                                                alt={track.mod_name || "Mod"}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <Hash className="h-5 w-5 text-zinc-600" />
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <h4 className="font-bold text-white tracking-tight truncate">{track.mod_name}</h4>
                                            <span className="text-[10px] bg-zinc-900 border border-white/5 px-2 py-0.5 rounded-full text-zinc-500 font-mono">
                                                ID: {track.mod_id}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-4 mt-1">
                                            <div className="flex items-center gap-1.5 text-zinc-500">
                                                <Clock className="h-3 w-3" />
                                                <span className="text-[11px]">
                                                    Last Update: {track.last_updated > 0
                                                        ? formatDistanceToNow(new Date(track.last_updated * 1000), { addSuffix: true })
                                                        : 'Never'}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-1.5 text-zinc-500">
                                                <Link2 className="h-3 w-3" />
                                                <span className="text-[11px]">Channel: {track.channel_id}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <GamerButton
                                    onClick={() => handleDelete(track.id)}
                                    disabled={isDeleting === track.id}
                                    className="h-9 w-9 p-0 bg-transparent hover:bg-red-500/10 border-white/5 hover:border-red-500/20 text-zinc-600 hover:text-red-500"
                                >
                                    {isDeleting === track.id ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <Trash2 className="h-4 w-4" />
                                    )}
                                </GamerButton>
                            </div>
                        </GamerCard>
                    ))
                )}
            </div>
        </div>
    )
}
