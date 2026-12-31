'use client'

import { useState, useTransition } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { createPost } from "@/app/actions/post-actions"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Loader2, Repeat, Link as LinkIcon, Check, Facebook, Twitter, X } from "lucide-react"
import { PostImageCollage } from "./post-image-collage"
import { GamerPostCard } from "./gamer-post-card"

interface SharePostDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    postToShare: any
    currentUser: any
}

export function SharePostDialog({ open, onOpenChange, postToShare, currentUser }: SharePostDialogProps) {
    const [content, setContent] = useState("")
    const [isPending, startTransition] = useTransition()
    const [copied, setCopied] = useState(false)

    // Construct Share URL
    const shareUrl = typeof window !== 'undefined'
        ? `${window.location.origin}/${postToShare?.author?.username?.replace('@', '')}/posts/${postToShare?.id}`
        : ''

    const handleCopyLink = () => {
        navigator.clipboard.writeText(shareUrl)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        if (!content.trim()) return

        startTransition(async () => {
            const formData = new FormData()
            formData.append("content", content)
            formData.append("authorId", currentUser.id)
            formData.append("sharedPostId", postToShare.id)

            const result = await createPost(formData)
            if (result.success) {
                setContent("")
                onOpenChange(false)
            }
        })
    }

    if (!postToShare) return null

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent showCloseButton={false} className="sm:max-w-[600px] border-white/10 bg-[#0f172a] p-0 gap-0 overflow-hidden shadow-2xl">
                <div className="absolute inset-0 opacity-[0.05] pointer-events-none"
                    style={{ backgroundImage: `linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)`, backgroundSize: '32px 32px' }}
                />
                <DialogHeader className="relative z-10 p-4 border-b border-white/5 bg-white/[0.02] flex flex-row items-center justify-between">
                    <DialogTitle className="text-sm font-mono uppercase tracking-widest text-zinc-400">
                        Share Transmission
                    </DialogTitle>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-zinc-500 hover:text-white"
                        onClick={() => onOpenChange(false)}
                    >
                        <X className="h-4 w-4" />
                        <span className="sr-only">Close</span>
                    </Button>
                </DialogHeader>

                <div className="relative z-10 flex flex-col md:flex-row">
                    {/* Left: Internal Share Form */}
                    <div className="flex-1 p-4 border-b md:border-b-0 md:border-r border-white/5 bg-[#0f172a]/50 backdrop-blur-sm">
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="flex gap-3">
                                <Avatar className="h-10 w-10 border border-white/10 shrink-0">
                                    <AvatarImage src={currentUser?.avatar_url} />
                                    <AvatarFallback>?</AvatarFallback>
                                </Avatar>
                                <div className="flex-1">
                                    <Textarea
                                        placeholder="Add your commentary..."
                                        value={content}
                                        onChange={(e) => setContent(e.target.value)}
                                        className="min-h-[80px] bg-transparent text-white placeholder:text-zinc-600 focus-visible:ring-0 resize-none p-2 leading-relaxed custom-scrollbar"
                                    />
                                </div>
                            </div>

                            {/* Shared Post Preview Card */}
                            <div className="rounded-xl border border-white/10 bg-black/20 overflow-hidden pointer-events-none">
                                <GamerPostCard
                                    {...postToShare}
                                    author={{
                                        ...postToShare.author,
                                        name: postToShare.author.characterName?.trim() || postToShare.author.name || postToShare.author.pz_username || "Unknown",
                                        username: postToShare.author.username,
                                        avatarUrl: postToShare.author.avatarUrl || postToShare.author.avatar_url,
                                        fallback: (postToShare.author.characterName?.trim() || postToShare.author.username || "?").slice(0, 2).toUpperCase(),
                                    }}
                                    content={postToShare.content}
                                    images={postToShare.images}
                                    timestamp={new Date(postToShare.created_at || Date.now()).toLocaleDateString()}
                                    stats={{ likes: 0, comments: 0 }}
                                    isInteractive={false}
                                    hideActions={true}
                                    currentUser={currentUser}
                                    type={postToShare.type}
                                    data={postToShare.data}
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => onOpenChange(false)}
                                    className="text-zinc-400 hover:text-white hover:bg-white/5 text-xs font-mono uppercase"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={!content.trim() || isPending}
                                    className="bg-primary hover:bg-primary/90 text-primary-foreground font-mono uppercase text-xs tracking-wider"
                                >
                                    {isPending ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <Repeat className="mr-2 h-3 w-3" />}
                                    Share
                                </Button>
                            </div>
                        </form>
                    </div>

                    {/* Right: External Share Actions */}
                    <div className="md:w-48 bg-[#020617] p-4 flex flex-col gap-4">
                        <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-mono font-bold">
                            External Link
                        </span>

                        <div className="flex flex-col gap-2">
                            <Button
                                variant="outline"
                                className="w-full justify-start gap-2 border-white/10 hover:bg-white/5 text-zinc-400 hover:text-white"
                                onClick={handleCopyLink}
                            >
                                {copied ? <Check className="h-4 w-4 text-green-500" /> : <LinkIcon className="h-4 w-4" />}
                                <span className="text-xs">{copied ? "Copied!" : "Copy Link"}</span>
                            </Button>

                            <Button
                                variant="outline"
                                className="w-full justify-start gap-2 border-white/10 hover:bg-[#1877F2]/20 hover:text-[#1877F2] hover:border-[#1877F2]/30 text-zinc-400 transition-colors"
                                onClick={() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`, '_blank')}
                            >
                                <Facebook className="h-4 w-4" />
                                <span className="text-xs">Facebook</span>
                            </Button>

                            <Button
                                variant="outline"
                                className="w-full justify-start gap-2 border-white/10 hover:bg-white/10 hover:text-white hover:border-white/20 text-zinc-400 transition-colors"
                                onClick={() => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(`Check out this transmission from ${postToShare.author.username}`)}&url=${encodeURIComponent(shareUrl)}`, '_blank')}
                            >
                                <Twitter className="h-4 w-4" /> {/* Lucide 'Twitter' is X? No, wait. Using X icon is better but lucide might only have Twitter. */}
                                <span className="text-xs">X / Twitter</span>
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}
