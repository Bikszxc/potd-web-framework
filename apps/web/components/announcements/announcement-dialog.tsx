"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/utils/supabase/client"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Megaphone, X } from "lucide-react"
import DOMPurify from "dompurify"

// --- STYLES FOR PARITY ---
import "@/components/tiptap-node/blockquote-node/blockquote-node.scss"
import "@/components/tiptap-node/code-block-node/code-block-node.scss"
import "@/components/tiptap-node/horizontal-rule-node/horizontal-rule-node.scss"
import "@/components/tiptap-node/list-node/list-node.scss"
import "@/components/tiptap-node/image-node/image-node.scss"
import "@/components/tiptap-node/heading-node/heading-node.scss"
import "@/components/tiptap-node/paragraph-node/paragraph-node.scss"
import "@/components/tiptap-templates/simple/simple-editor.scss"

export function AnnouncementDialog() {
    const [open, setOpen] = useState(false)
    const [announcement, setAnnouncement] = useState<any>(null)
    const [dontShowAgain, setDontShowAgain] = useState(false)
    const supabase = createClient()

    useEffect(() => {
        // 1. Listen for manual trigger events
        const handleManualOpen = (event: any) => {
            const data = event.detail
            if (data) {
                // Ensure toggle state is synced BEFORE opening
                if (data.repeatable) {
                    const storageKey = `announcement_hide_${data.id}`
                    const isHidden = localStorage.getItem(storageKey)
                    setDontShowAgain(!!isHidden)
                } else {
                    setDontShowAgain(false)
                }
                setAnnouncement(data)
                setOpen(true)
            }
        }

        window.addEventListener('open-announcement', handleManualOpen)

        // 2. Automatic fetch logic
        const fetchLatestAnnouncement = async () => {
            const { data, error } = await supabase
                .from("announcements")
                .select("*")
                .eq("is_active", true)
                .order("created_at", { ascending: false })
                .limit(1)
                .single()

            if (data && !error) {
                const storageKey = data.repeatable
                    ? `announcement_hide_${data.id}`
                    : `announcement_seen_${data.id}`

                const isHidden = localStorage.getItem(storageKey)

                if (!isHidden) {
                    setAnnouncement(data)
                    setOpen(true)
                }
            }
        }

        fetchLatestAnnouncement()

        return () => {
            window.removeEventListener('open-announcement', handleManualOpen)
        }
    }, [])

    useEffect(() => {
        if (announcement && announcement.repeatable) {
            const storageKey = `announcement_hide_${announcement.id}`
            const isHidden = localStorage.getItem(storageKey)
            setDontShowAgain(!!isHidden)
        }
    }, [announcement])

    const handleClose = () => {
        if (announcement) {
            if (announcement.repeatable) {
                const storageKey = `announcement_hide_${announcement.id}`
                if (dontShowAgain) {
                    localStorage.setItem(storageKey, "true")
                } else {
                    localStorage.removeItem(storageKey)
                }
            } else {
                // If not repeatable, we always hide after seeing once
                localStorage.setItem(`announcement_seen_${announcement.id}`, "true")
            }
        }
        setOpen(false)
    }

    if (!announcement) return null

    const sanitizedContent = DOMPurify.sanitize(announcement.content)

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent
                showCloseButton={false}
                className="max-w-6xl sm:max-w-6xl bg-[#0b1121]/95 backdrop-blur-3xl border-blue-500/20 text-white p-0 overflow-hidden shadow-[0_0_50px_rgba(37,99,235,0.15)] ring-1 ring-white/5 transition-none"
            >
                {/* Header Decoration - Blue Pulse */}
                <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-blue-400 to-blue-600 shadow-[0_0_15px_rgba(37,99,235,0.3)] animate-pulse" />

                <div className="p-6 space-y-4">
                    <DialogHeader className="flex flex-row items-center gap-4 text-left space-y-0 text-white">
                        <DialogDescription className="sr-only">
                            Important community broadcast from the administrative team.
                        </DialogDescription>
                        <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center shadow-[inset_0_0_20px_rgba(37,99,235,0.1)]">
                            <Megaphone className="w-6 h-6 text-blue-400" />
                        </div>
                        <div className="flex-1">
                            <DialogTitle className="text-xl font-black uppercase tracking-tighter text-white leading-none">
                                {announcement.title}
                            </DialogTitle>
                            <div className="flex items-center gap-2 mt-1.5">
                                <div className="h-2 w-2 rounded-full bg-blue-500 animate-ping" />
                                <p className="text-[9px] font-mono text-blue-400/60 uppercase tracking-[0.2em] font-bold">
                                    Broadcast Signal Active • Frequency 88.4MHz
                                </p>
                            </div>
                        </div>
                    </DialogHeader>

                    {/* WYSIWYG Content Area Wrapper with Scoped Theme */}
                    <div className="tiptap-theme-wrapper dark">
                        <div className="relative border border-white/5 rounded-xl bg-black/20 overflow-hidden">
                            <div
                                className="tiptap ProseMirror simple-editor text-zinc-300 font-medium text-sm leading-relaxed selection:bg-blue-500/30 overflow-y-auto max-h-[70vh] p-6 scrollbar-thin scrollbar-thumb-blue-500/20"
                                dangerouslySetInnerHTML={{ __html: sanitizedContent }}
                            />
                        </div>
                    </div>

                    <div className="pt-4 border-t border-white/5 flex flex-col sm:flex-row items-center justify-end gap-4">
                        {!announcement.repeatable && (
                            <div className="flex items-center gap-2 px-3 h-10 bg-white/5 rounded-lg border border-white/5 mr-auto">
                                <div className="h-1 w-1 rounded-full bg-zinc-500" />
                                <div className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest font-bold">
                                    Terminal Sequence: Single Read
                                </div>
                            </div>
                        )}

                        {announcement.repeatable && (
                            <div className="flex items-center gap-3 bg-amber-500/5 px-4 h-10 rounded-lg border border-amber-500/20">
                                <Switch
                                    id="dont-show"
                                    checked={dontShowAgain}
                                    onCheckedChange={setDontShowAgain}
                                    className="data-[state=checked]:bg-amber-500 h-5 w-10 scale-90"
                                />
                                <Label htmlFor="dont-show" className="text-[9px] font-mono text-amber-400/80 uppercase tracking-widest cursor-pointer select-none font-bold">
                                    Suppress Transmission
                                </Label>
                            </div>
                        )}

                        <Button
                            onClick={handleClose}
                            className="w-full sm:w-auto px-8 h-10 bg-blue-600 text-white font-black uppercase tracking-[0.2em] shadow-[0_0_20px_rgba(37,99,235,0.2)] transition-all active:scale-[0.98] border border-blue-400/30 text-xs cursor-pointer"
                        >
                            Acknowledge
                        </Button>
                    </div>
                </div>

                {/* Decorative Tech Elements */}
                <div className="absolute top-0 right-0 p-6 pointer-events-none">
                    <div className="w-12 h-12 border-t border-r border-blue-500/30 rounded-tr-2xl" />
                </div>
                <div className="absolute bottom-0 left-0 p-6 pointer-events-none">
                    <div className="w-12 h-12 border-b border-l border-blue-500/30 rounded-bl-2xl" />
                </div>
                {/* Additional Corner Accent */}
                <div className="absolute top-1/2 -right-4 w-8 h-32 bg-blue-500/5 blur-3xl pointer-events-none" />
                <div className="absolute top-1/2 -left-4 w-8 h-32 bg-blue-500/5 blur-3xl pointer-events-none" />
            </DialogContent>
        </Dialog>
    )
}
