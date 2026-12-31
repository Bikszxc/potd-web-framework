"use client"

import { useState } from "react"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DialogDescription
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Loader2, Info, X } from "lucide-react"
import { getSystemDialog } from "@/app/actions/system-dialog-actions"
import { ReactNode } from "react"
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

interface ContentDialogProps {
    trigger: ReactNode
    dialogKey: string
    title?: string // Override title if needed
}

export function ContentDialog({ trigger, dialogKey, title: titleOverride }: ContentDialogProps) {
    const [open, setOpen] = useState(false)
    const [data, setData] = useState<any>(null)
    const [loading, setLoading] = useState(false)

    async function handleOpenChange(newOpen: boolean) {
        setOpen(newOpen)
        if (newOpen && !data) {
            setLoading(true)
            try {
                const result = await getSystemDialog(dialogKey)
                setData(result)
            } catch (error) {
                console.error("Failed to fetch dialog content", error)
            } finally {
                setLoading(false)
            }
        }
    }

    const sanitizedContent = data?.content ? DOMPurify.sanitize(data.content) : ""

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                {trigger}
            </DialogTrigger>

            <DialogContent
                showCloseButton={false}
                className="max-w-4xl sm:max-w-4xl bg-[#0b1121]/95 backdrop-blur-3xl border-emerald-500/20 text-white p-0 overflow-hidden shadow-[0_0_50px_rgba(16,185,129,0.15)] ring-1 ring-white/5 transition-none"
            >
                {/* Header Decoration - Emerald Pulse */}
                <div className="h-1.5 w-full bg-gradient-to-r from-emerald-600 via-emerald-400 to-emerald-600 shadow-[0_0_15px_rgba(16,185,129,0.3)] animate-pulse" />

                <div className="p-6 space-y-4">
                    <DialogHeader className="flex flex-row items-center gap-4 text-left space-y-0 text-white">
                        <DialogDescription className="sr-only">
                            System information dialog.
                        </DialogDescription>
                        <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shadow-[inset_0_0_20px_rgba(16,185,129,0.1)]">
                            <Info className="w-6 h-6 text-emerald-400" />
                        </div>
                        <div className="flex-1">
                            <DialogTitle className="text-xl font-black uppercase tracking-tighter text-white leading-none">
                                {titleOverride || data?.title || "Loading System Info..."}
                            </DialogTitle>
                            <div className="flex items-center gap-2 mt-1.5">
                                <div className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                                <p className="text-[9px] font-mono text-emerald-400/60 uppercase tracking-[0.2em] font-bold">
                                    Secure Connection Established • {dialogKey.toUpperCase()}
                                </p>
                            </div>
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setOpen(false)}
                            className="text-zinc-500 hover:text-white"
                        >
                            <X className="w-5 h-5" />
                        </Button>
                    </DialogHeader>

                    {/* WYSIWYG Content Area Wrapper with Scoped Theme */}
                    <div className="tiptap-theme-wrapper dark relative min-h-[300px]">
                        {loading ? (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/20 rounded-xl border border-white/5">
                                <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
                            </div>
                        ) : (
                            <div className="relative border border-white/5 rounded-xl bg-black/20 overflow-hidden">
                                <div
                                    className="tiptap ProseMirror simple-editor text-zinc-300 font-medium text-sm leading-relaxed selection:bg-emerald-500/30 overflow-y-auto max-h-[60vh] p-6 scrollbar-thin scrollbar-thumb-emerald-500/20"
                                    dangerouslySetInnerHTML={{ __html: sanitizedContent }}
                                />
                            </div>
                        )}
                    </div>

                    <div className="pt-4 border-t border-white/5 flex flex-col sm:flex-row items-center justify-end gap-4">
                        <div className="flex items-center gap-2 px-3 h-10 bg-white/5 rounded-lg border border-white/5 mr-auto">
                            <div className="h-1 w-1 rounded-full bg-zinc-500" />
                            <div className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest font-bold">
                                System Reference: {dialogKey}
                            </div>
                        </div>

                        <Button
                            onClick={() => setOpen(false)}
                            className="w-full sm:w-auto px-8 h-10 bg-emerald-600 text-white font-black uppercase tracking-[0.2em] shadow-[0_0_20px_rgba(16,185,129,0.2)] transition-all active:scale-[0.98] border border-emerald-400/30 text-xs cursor-pointer hover:bg-emerald-500"
                        >
                            Close Transmission
                        </Button>
                    </div>
                </div>

                {/* Decorative Tech Elements */}
                <div className="absolute top-0 right-0 p-6 pointer-events-none">
                    <div className="w-12 h-12 border-t border-r border-emerald-500/30 rounded-tr-2xl" />
                </div>
                <div className="absolute bottom-0 left-0 p-6 pointer-events-none">
                    <div className="w-12 h-12 border-b border-l border-emerald-500/30 rounded-bl-2xl" />
                </div>
                {/* Additional Corner Accent */}
                <div className="absolute top-1/2 -right-4 w-8 h-32 bg-emerald-500/5 blur-3xl pointer-events-none" />
                <div className="absolute top-1/2 -left-4 w-8 h-32 bg-emerald-500/5 blur-3xl pointer-events-none" />
            </DialogContent>
        </Dialog>
    )
}
