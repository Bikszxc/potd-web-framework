'use client'

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { GamerPostCard } from "./gamer-post-card"
import { ProfileAvatar } from "./profile-avatar"
import { useEffect, useState, useTransition } from "react"
import { addComment, getPostComments } from "@/app/actions/post-actions"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Send } from "lucide-react"

interface PostDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    post: any // Typed as any for now, ideally strictly typed
    currentUser: any
}

export function PostDialog({ open, onOpenChange, post, currentUser }: PostDialogProps) {
    const [comments, setComments] = useState<any[]>([])
    const [commentText, setCommentText] = useState("")
    const [isPending, startTransition] = useTransition()
    const [isLoadingComments, setIsLoadingComments] = useState(false)

    useEffect(() => {
        if (open && post?.id) {
            setIsLoadingComments(true)
            getPostComments(post.id).then((data) => {
                setComments(data)
                setIsLoadingComments(false)
            })
        }
    }, [open, post?.id])

    const handleAddComment = () => {
        if (!commentText.trim()) return

        startTransition(async () => {
            const result = await addComment(post.id, commentText)
            if (result?.success) {
                setCommentText("")
                // Optimistically update or re-fetch
                const newComments = await getPostComments(post.id)
                setComments(newComments)
            }
        })
    }

    if (!post) return null

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl bg-zinc-950/95 border-white/10 p-0 overflow-hidden text-white flex flex-col max-h-[90vh]">
                <div className="overflow-y-auto flex-1 p-6 space-y-6 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                    {/* Main Post */}
                    <GamerPostCard
                        {...post}
                        // Map properties if needed, assuming GamerPostCard props match post structure mostly
                        // But wait, GamerPostCard takes specific props. We need to adapt 'post' object.
                        author={{
                            name: post.author.characterName?.trim() || post.author.pz_username || post.author.username || "Unknown",
                            username: `@${post.author.username}`,
                            routingId: post.author.pz_username,
                            faction: post.author.faction,
                            avatarUrl: post.author.avatar_url,
                            fallback: (post.author.characterName?.trim() || "?").slice(0, 2).toUpperCase(),
                            role: "Survivor",
                            equippedBorder: post.author.equippedBorder
                        }}
                        content={post.content}
                        timestamp={post.timestamp || "Just now"} // passed from parent ideally, or calculated
                        stats={{
                            likes: post.likes,
                            comments: comments.length // use real-time count
                        }}
                        isInteractive={false} // Disable nested clicks opening dialogs again
                        hideActions={true} // Maybe show actions but they do nothing or work in-place?
                    // Actually, we want standard actions (like) to work here too.
                    // So let's NOT hide actions, but isInteractive=false preventing recursive dialogs.
                    />

                    {/* Comments Section */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-mono uppercase text-muted-foreground border-b border-white/5 pb-2">
                            Transmissions ({comments.length})
                        </h3>

                        {isLoadingComments ? (
                            <div className="text-center py-4 text-xs font-mono text-zinc-500 animate-pulse">
                                Decrypting frequencies...
                            </div>
                        ) : comments.length > 0 ? (
                            <div className="space-y-4">
                                {comments.map((comment) => (
                                    <div key={comment.id} className="flex gap-3 group animate-in fade-in slide-in-from-bottom-2 duration-300">
                                        <ProfileAvatar
                                            src={comment.author.avatar_url}
                                            fallback={comment.author.username.slice(0, 2).toUpperCase()}
                                            border={comment.author.equippedBorder}
                                            className="h-8 w-8 pointer-events-none"
                                        />
                                        <div className="flex-1 space-y-1">
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-bold text-zinc-300">
                                                    {comment.author.characterName?.trim() || comment.author.pz_username || comment.author.username}
                                                </span>
                                                <span className="text-[10px] text-zinc-600 font-mono">
                                                    {new Date(comment.created_at).toLocaleString()}
                                                </span>
                                            </div>
                                            <p className="text-sm text-zinc-400 leading-relaxed">
                                                {comment.content}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8 text-zinc-600 italic text-sm">
                                No signals detected on this frequency.
                            </div>
                        )}
                    </div>
                </div>

                {/* Input Area */}
                <div className="p-4 bg-black/40 border-t border-white/5 backdrop-blur-md">
                    <div className="flex gap-2 items-end">
                        <ProfileAvatar
                            src={currentUser?.avatar_url}
                            fallback="?"
                            className="h-8 w-8 hidden sm:block"
                            border={currentUser?.equippedBorder}
                        />
                        <div className="flex-1 relative">
                            <textarea
                                value={commentText}
                                onChange={(e) => setCommentText(e.target.value)}
                                placeholder="Transmit functionality..."
                                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-primary/50 resize-none min-h-[44px] max-h-32"
                                disabled={isPending}
                            />
                        </div>
                        <Button
                            onClick={handleAddComment}
                            disabled={!commentText.trim() || isPending}
                            size="icon"
                            className="h-11 w-11 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20"
                        >
                            <Send className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}
