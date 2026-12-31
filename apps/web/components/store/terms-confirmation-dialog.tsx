"use client"

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Loader2, ShieldCheck, CheckSquare, Square } from "lucide-react"
import { getSystemDialog } from "@/app/actions/system-dialog-actions"
import { useState, useEffect } from "react"
import DOMPurify from "dompurify"
import { cn } from "@/lib/utils"

// Styles for Tiptap parity
import "@/components/tiptap-node/blockquote-node/blockquote-node.scss"
import "@/components/tiptap-node/code-block-node/code-block-node.scss"
import "@/components/tiptap-node/horizontal-rule-node/horizontal-rule-node.scss"
import "@/components/tiptap-node/list-node/list-node.scss"
import "@/components/tiptap-node/image-node/image-node.scss"
import "@/components/tiptap-node/heading-node/heading-node.scss"
import "@/components/tiptap-node/paragraph-node/paragraph-node.scss"
import "@/components/tiptap-templates/simple/simple-editor.scss"

interface TermsConfirmationDialogProps {
    isOpen: boolean
    onOpenChange: (open: boolean) => void
    onConfirm: () => void
    packageName: string
    price: string
}

export function TermsConfirmationDialog({ isOpen, onOpenChange, onConfirm, packageName, price }: TermsConfirmationDialogProps) {
    const [content, setContent] = useState<string>("")
    const [loading, setLoading] = useState(false)
    const [accepted, setAccepted] = useState(false)

    useEffect(() => {
        if (isOpen && !content) {
            setLoading(true)
            getSystemDialog('store_tos')
                .then(data => {
                    setContent(data?.content || "<p>Terms of service not available.</p>")
                })
                .catch(err => {
                    console.error(err)
                    setContent("<p>Failed to load terms.</p>")
                })
                .finally(() => setLoading(false))
        }
    }, [isOpen, content])

    const handleConfirm = () => {
        if (accepted) {
            onOpenChange(false)
            onConfirm()
        }
    }

    const sanitizedContent = content ? DOMPurify.sanitize(content) : ""

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl bg-[#0b1121]/95 backdrop-blur-3xl border-amber-500/20 text-white p-0 overflow-hidden shadow-[0_0_50px_rgba(245,158,11,0.15)] ring-1 ring-white/5 transition-none">
                {/* Header Decoration - Amber Pulse */}
                <div className="h-1.5 w-full bg-gradient-to-r from-amber-600 via-amber-400 to-amber-600 shadow-[0_0_15px_rgba(245,158,11,0.3)] animate-pulse" />

                <div className="p-6 space-y-4">
                    <DialogHeader className="flex flex-row items-center gap-4 text-left space-y-0 text-white">
                        <DialogDescription className="sr-only">
                            Review terms of service before purchase.
                        </DialogDescription>
                        <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shadow-[inset_0_0_20px_rgba(245,158,11,0.1)]">
                            <ShieldCheck className="w-6 h-6 text-amber-400" />
                        </div>
                        <div className="flex-1">
                            <DialogTitle className="text-xl font-black uppercase tracking-tighter text-white leading-none">
                                Review Terms
                            </DialogTitle>
                            <p className="text-sm text-zinc-400 mt-1 font-mono">
                                Purchasing: <span className="text-white font-bold">{packageName}</span> ({price})
                            </p>
                        </div>
                    </DialogHeader>

                    {/* Reusing Tiptap Theme Wrapper for Consistent Styling */}
                    <div className="tiptap-theme-wrapper dark relative min-h-[300px]">
                        {loading ? (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/20 rounded-xl border border-white/5">
                                <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
                            </div>
                        ) : (
                            <div className="relative border border-white/5 rounded-xl bg-black/20 overflow-hidden flex flex-col h-[400px]">
                                <div className="bg-black/40 px-4 py-2 border-b border-white/5 text-[10px] font-mono text-zinc-500 uppercase tracking-widest flex items-center justify-between">
                                    <span>Document: TER_SVC_V1</span>
                                    <span>Scroll to read</span>
                                </div>
                                <div
                                    className="tiptap ProseMirror simple-editor text-zinc-300 font-medium text-sm leading-relaxed selection:bg-amber-500/30 overflow-y-auto flex-1 p-6 scrollbar-thin scrollbar-thumb-amber-500/20"
                                    dangerouslySetInnerHTML={{ __html: sanitizedContent }}
                                />
                            </div>
                        )}
                    </div>

                    <div className="pt-4 border-t border-white/5 space-y-4">
                        <div
                            className="flex items-center gap-3 p-3 rounded-lg bg-amber-500/5 border border-amber-500/10 cursor-pointer hover:bg-amber-500/10 transition-colors select-none"
                            onClick={() => setAccepted(!accepted)}
                        >
                            <div className={cn(
                                "w-5 h-5 rounded border flex items-center justify-center transition-all",
                                accepted
                                    ? "bg-amber-500 border-amber-500 text-black shadow-[0_0_10px_rgba(245,158,11,0.5)]"
                                    : "bg-transparent border-zinc-500 text-transparent"
                            )}>
                                <CheckSquare className="w-3.5 h-3.5" strokeWidth={3} />
                            </div>
                            <span className="text-sm font-medium text-zinc-300">
                                I have read and agree to the <span className="text-amber-400 font-bold">Terms of Service</span>.
                            </span>
                        </div>

                        <div className="flex justify-end gap-3">
                            <Button
                                variant="ghost"
                                onClick={() => onOpenChange(false)}
                                className="text-zinc-500 hover:text-white"
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleConfirm}
                                disabled={!accepted}
                                className={cn(
                                    "px-6 h-10 font-bold uppercase tracking-wider shadow-lg transition-all",
                                    accepted
                                        ? "bg-amber-500 text-black hover:bg-amber-400 shadow-amber-500/20"
                                        : "bg-zinc-800 text-zinc-500 cursor-not-allowed"
                                )}
                            >
                                Proceed to Payment
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}
