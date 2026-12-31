"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/utils/supabase/client"
import { Button } from "@/components/ui/button"
import { GamerCard } from "@/components/ui/gamer-ui"
import { Plus, Megaphone, Trash2, Edit2, Check, X, Loader2 } from "lucide-react"
import { toast } from "sonner"
import DOMPurify from "dompurify"
import { AnnouncementForm } from "./announcement-form"
import { formatDistanceToNow } from "date-fns"

export function AnnouncementManager() {
    const [announcements, setAnnouncements] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [isAdding, setIsAdding] = useState(false)
    const [editingAnnouncement, setEditingAnnouncement] = useState<any>(null)
    const supabase = createClient()

    useEffect(() => {
        fetchAnnouncements()
    }, [])

    async function fetchAnnouncements() {
        setLoading(true)
        const { data, error } = await supabase
            .from("announcements")
            .select("*")
            .order("created_at", { ascending: false })

        if (error) {
            toast.error("Failed to fetch announcements")
        } else {
            setAnnouncements(data || [])
        }
        setLoading(false)
    }

    async function deleteAnnouncement(id: string) {
        if (!confirm("Are you sure you want to delete this announcement?")) return

        const { error } = await supabase
            .from("announcements")
            .delete()
            .eq("id", id)

        if (error) {
            toast.error("Failed to delete announcement")
        } else {
            toast.success("Announcement deleted")
            fetchAnnouncements()
        }
    }

    async function toggleActive(announcement: any) {
        const { error } = await supabase
            .from("announcements")
            .update({ is_active: !announcement.is_active })
            .eq("id", announcement.id)

        if (error) {
            toast.error("Failed to update status")
        } else {
            fetchAnnouncements()
        }
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-zinc-100 flex items-center gap-2">
                    <Megaphone className="w-5 h-5 text-red-500" />
                    Global Announcements
                </h3>
                <Button
                    onClick={() => setIsAdding(true)}
                    disabled={isAdding || editingAnnouncement}
                    className="bg-red-500 hover:bg-red-600 text-white"
                >
                    <Plus className="w-4 h-4 mr-2" />
                    New Announcement
                </Button>
            </div>

            {isAdding && (
                <GamerCard className="p-6 border-red-500/30 bg-red-500/5">
                    <div className="flex items-center justify-between mb-6">
                        <h4 className="text-lg font-bold text-white uppercase tracking-wider">Deploy New Transmission</h4>
                        <Button variant="ghost" size="icon" onClick={() => setIsAdding(false)}>
                            <X className="w-4 h-4" />
                        </Button>
                    </div>
                    <AnnouncementForm
                        onSuccess={() => {
                            setIsAdding(false)
                            fetchAnnouncements()
                        }}
                        onCancel={() => setIsAdding(false)}
                    />
                </GamerCard>
            )}

            {editingAnnouncement && (
                <GamerCard className="p-6 border-blue-500/30 bg-blue-500/5">
                    <div className="flex items-center justify-between mb-6">
                        <h4 className="text-lg font-bold text-white uppercase tracking-wider">Edit Transmission</h4>
                        <Button variant="ghost" size="icon" onClick={() => setEditingAnnouncement(null)}>
                            <X className="w-4 h-4" />
                        </Button>
                    </div>
                    <AnnouncementForm
                        initialData={editingAnnouncement}
                        onSuccess={() => {
                            setEditingAnnouncement(null)
                            fetchAnnouncements()
                        }}
                        onCancel={() => setEditingAnnouncement(null)}
                    />
                </GamerCard>
            )}

            <div className="grid gap-4">
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-12 gap-3 text-zinc-500">
                        <Loader2 className="w-8 h-8 animate-spin" />
                        <p className="font-mono text-xs uppercase tracking-widest">Retrieving Data...</p>
                    </div>
                ) : announcements.length === 0 ? (
                    <div className="text-center py-12 border border-dashed border-white/10 rounded-xl bg-white/5">
                        <p className="text-zinc-500 font-mono text-sm">No active transmissions in current sector.</p>
                    </div>
                ) : (
                    announcements.map((ann) => (
                        <GamerCard key={ann.id} className="p-0 border-white/5 bg-card/40 overflow-hidden">
                            <div className="flex items-center justify-between p-4 bg-white/[0.02] border-b border-white/5">
                                <div className="flex items-center gap-3">
                                    <div className={`w-2 h-2 rounded-full ${ann.is_active ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]' : 'bg-zinc-600'}`} />
                                    <div>
                                        <h4 className="font-bold text-white leading-none">{ann.title}</h4>
                                        <p className="text-[10px] text-zinc-500 font-mono mt-1 uppercase tracking-wider">
                                            Established: {formatDistanceToNow(new Date(ann.created_at), { addSuffix: true })}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className={`px-2 py-0.5 rounded text-[10px] font-mono border ${ann.repeatable ? 'border-amber-500/30 bg-amber-500/10 text-amber-500' : 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400'}`}>
                                        {ann.repeatable ? 'REPEATABLE' : 'ONCE'}
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 text-zinc-400 hover:text-white hover:bg-white/10"
                                        onClick={() => toggleActive(ann)}
                                    >
                                        {ann.is_active ? <X className="w-4 h-4" /> : <Check className="w-4 h-4" />}
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 text-zinc-400 hover:text-blue-400 hover:bg-blue-500/10"
                                        onClick={() => setEditingAnnouncement(ann)}
                                    >
                                        <Edit2 className="w-4 h-4" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 text-zinc-400 hover:text-red-400 hover:bg-red-500/10"
                                        onClick={() => deleteAnnouncement(ann.id)}
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </Button>
                                </div>
                            </div>
                            <div className="p-4 bg-black/20">
                                <div
                                    className="text-sm text-zinc-400 prose prose-invert prose-sm max-w-none line-clamp-2 overflow-hidden"
                                    dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(ann.content || "") }}
                                />
                            </div>
                        </GamerCard>
                    ))
                )}
            </div>
        </div>
    )
}
