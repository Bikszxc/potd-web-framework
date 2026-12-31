"use client"

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { ArrowLeft, X } from "lucide-react"
import { PostDetailsPanel } from "./post-details-panel"
import { useRouter } from "next/navigation"

interface PostDetailDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    post: any
    currentUser: any
    isLightbox?: boolean
}

export function PostDetailDialog({ open, onOpenChange, post, currentUser }: PostDetailDialogProps) {

    // We want the design to match PostView (Header + Details)
    // PostView has a max-w-3xl container.

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-4xl w-full h-[90vh] p-0 bg-[#0B1120] border-white/10 flex flex-col focus:outline-none overflow-hidden sm:max-w-4xl">
                {/* Background Grid */}
                <div className="absolute inset-0 bg-grid-white/[0.02] pointer-events-none" />

                <DialogTitle className="sr-only">Signal Details</DialogTitle>

                {/* Header (Replicating PostView Header but with Close instead of Back) */}
                <div className="sticky top-0 z-30 flex-none border-b border-white/5 bg-[#0B1120]/80 backdrop-blur-md">
                    <div className="relative p-4 flex items-center gap-4">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onOpenChange(false)}
                            className="text-zinc-400 hover:text-white hover:bg-white/10"
                        >
                            <X className="h-5 w-5" />
                        </Button>
                        <div className="flex flex-col">
                            <h1 className="text-sm font-bold text-white uppercase tracking-widest">
                                Signal Details
                            </h1>
                            <span className="text-[10px] text-zinc-500 font-mono">
                                ID: {post?.id?.slice(0, 8)}...
                            </span>
                        </div>
                    </div>
                </div>

                {/* Content Area - PostDetailsPanel handles scrolling and sticky footer when isLightbox=true */}
                <div className="flex-1 min-h-0 z-10 w-full overflow-hidden">
                    <PostDetailsPanel
                        post={post}
                        currentUser={currentUser}
                        isLightbox={true} // Enable sticky footer and internal scrolling
                        className="h-full"
                    />
                </div>
            </DialogContent>
        </Dialog>
    )
}
