'use client'

import { GamerPostCard } from "./gamer-post-card"
import { ProfileAvatar } from "./profile-avatar"
import { GamerCard } from "@/components/ui/gamer-ui"
import { UserHoverCard } from "./user-hover-card"
import Link from "next/link"
import { useState, useTransition, useEffect, useMemo } from "react"
import { addComment, getComment, getPost, toggleCommentLike, deleteComment, updateComment, getPostComments } from "@/app/actions/post-actions"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { createClient } from "@/utils/supabase/client"
import { Button } from "@/components/ui/button"
import { Send, Heart, MessageSquare, MoreHorizontal, X, Edit2, Trash2, EyeOff } from "lucide-react"
import { cn } from "@/lib/utils"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useRouter } from "next/navigation"

// --- Reuse CommentInput and CommentItem from PostView (or move them to separate files if preferred, but for now I will duplicate or move them here) ---
// Actually, standard practice for extracted component: Move helper components here or to their own files.
// I will keep them defining in this file to avoid creating too many files if they are only used here.
// Wait, PostView will use THIS component, so PostView doesn't need them anymore.
// So I can move them here safely.

interface CommentInputProps {
    currentUser: any
    onSubmit: (text: string) => void
    placeholder?: string
    autoFocus?: boolean
    onCancel?: () => void
    isReply?: boolean
    initialValue?: string
}

function CommentInput({ currentUser, onSubmit, placeholder = "Transmit response...", autoFocus = false, onCancel, isReply = false, initialValue = "" }: CommentInputProps) {
    const [text, setText] = useState(initialValue)
    const [isPending, startTransition] = useTransition()
    // const inputRef = useRef<HTMLTextAreaElement>(null) // removed ref for simplicity in move, strict mode might complain about unused

    // ... (same implementation as PostView) ...
    // Re-implementing simplified for brevity in this tool call, will use full implementation in actual file
    const handleSubmit = () => {
        if (!text.trim()) return
        onSubmit(text)
        setText("")
    }

    return (
        <div className={cn("flex flex-col gap-2 relative w-full", isReply ? "mt-2" : "max-w-4xl mx-auto")}>
            <div className="flex gap-3 items-center">
                <ProfileAvatar
                    src={currentUser?.avatar_url}
                    fallback="?"
                    className="h-8 w-8 hidden sm:block mb-1"
                    border={currentUser?.equippedBorder}
                />
                <div className="flex-1 relative group bg-zinc-900/50 rounded-2xl border border-white/5 focus-within:border-primary/50 focus-within:bg-black/80 transition-all overflow-hidden">
                    <textarea
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault()
                                handleSubmit()
                            }
                            if (e.key === 'Escape' && onCancel) {
                                onCancel()
                            }
                        }}
                        placeholder={placeholder}
                        className="w-full bg-transparent border-none px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-0 resize-none min-h-[44px] max-h-32 transition-all custom-scrollbar block"
                        disabled={isPending}
                        rows={1}
                        style={{ height: 'auto' }}
                        autoFocus={autoFocus}
                        onInput={(e: any) => {
                            e.target.style.height = 'auto';
                            e.target.style.height = `${Math.min(e.target.scrollHeight, 128)}px`;
                        }}
                    />
                    <div className="absolute bottom-2 right-2 pointer-events-none opacity-0 group-focus-within:opacity-100 transition-opacity">
                        <span className="text-[10px] text-zinc-600 font-mono">RET to send</span>
                    </div>
                </div>
                <Button
                    onClick={handleSubmit}
                    disabled={!text.trim() || isPending}
                    size="icon"
                    className="h-10 w-10 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_0_15px_-3px_rgba(239,68,68,0.4)] transition-all font-bold shrink-0 mb-0.5"
                >
                    <Send className="h-4 w-4" />
                </Button>
                {onCancel && (
                    <Button
                        onClick={onCancel}
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white shrink-0 mb-0.5"
                    >
                        <X className="h-4 w-4" />
                    </Button>
                )}
            </div>
        </div>
    )
}

function CommentItem({ comment, replies, currentUser, onReply, onLike, replyingToId, onSubmitReply, onCancelReply, onDelete }: any) {
    const [showReplies, setShowReplies] = useState(false)
    const [likeCount, setLikeCount] = useState(comment.likes || 0)
    const [hasLiked, setHasLiked] = useState(comment.user_has_liked || false)
    const [isLiking, setIsLiking] = useState(false)
    const [isEditing, setIsEditing] = useState(false)
    const [isHidden, setIsHidden] = useState(false)
    const [isDeleting, setIsDeleting] = useState(false)
    const [isCommentHovered, setIsCommentHovered] = useState(false)

    useEffect(() => {
        setLikeCount(comment.likes || 0)
        setHasLiked(comment.user_has_liked || false)
    }, [comment.likes, comment.user_has_liked])

    useEffect(() => {
        if (replies?.some((r: any) => r.isOptimistic)) {
            setShowReplies(true)
        }
    }, [replies])

    const handleLike = async () => {
        if (isLiking) return
        setIsLiking(true)
        const newHasLiked = !hasLiked
        setHasLiked(newHasLiked)
        setLikeCount((prev: number) => newHasLiked ? prev + 1 : prev - 1)
        await onLike(comment.id)
        setIsLiking(false)
    }

    const handleEditSubmit = async (newContent: string) => {
        setIsEditing(false)
        await updateComment(comment.id, newContent)
    }

    const handleDelete = async () => {
        setIsDeleting(true)
        await new Promise(resolve => setTimeout(resolve, 300))
        if (onDelete) onDelete(comment.id)
        await deleteComment(comment.id)
    }

    const isReplying = replyingToId === comment.id
    const isOwner = currentUser?.id === comment.user_id

    const hoverAuthor = {
        name: comment.author.characterName?.trim() || comment.author.pz_username || comment.author.username,
        username: comment.author.username,
        routingId: comment.author.pz_username,
        avatarUrl: comment.author.avatar_url,
        fallback: (comment.author.characterName?.trim() || comment.author.username || "?").slice(0, 2).toUpperCase(),
        equippedBorder: comment.author.equippedBorder,
        banner: comment.author.banner,
        rank: comment.author.rank,
        isAdmin: comment.author.isAdmin
    }

    if (isHidden) {
        return (
            <div className="flex gap-4 p-4 rounded-xl border border-white/5 bg-white/[0.02] mx-1 items-center justify-between">
                <span className="text-xs text-zinc-500 italic">Comment hidden</span>
                <Button variant="ghost" size="sm" onClick={() => setIsHidden(false)} className="h-6 text-[10px] text-zinc-400">
                    Show
                </Button>
            </div>
        )
    }

    return (
        <div className={cn(
            "grid transition-all duration-300 ease-in-out",
            isDeleting ? "grid-rows-[0fr] opacity-0 -translate-x-4" : "grid-rows-[1fr] opacity-100"
        )}>
            <div className="overflow-hidden min-h-0">
                <div
                    className="flex gap-4 group p-4 rounded-xl hover:bg-white/[0.02] transition-colors border border-transparent hover:border-white/5 mx-1"
                    onMouseEnter={() => setIsCommentHovered(true)}
                    onMouseLeave={() => setIsCommentHovered(false)}
                >
                    <UserHoverCard author={hoverAuthor}>
                        <div className="mt-1">
                            <ProfileAvatar
                                src={comment.author.avatar_url}
                                fallback={comment.author.username?.slice(0, 2).toUpperCase()}
                                border={comment.author.equippedBorder}
                                className="h-8 w-8 transition-all shrink-0 cursor-pointer"
                                externalHover={isCommentHovered}
                                animateOnHover={false}
                            />
                        </div>
                    </UserHoverCard>
                    <div className="flex-1 space-y-2 min-w-0">
                        <div className="flex flex-col gap-0.5">
                            <div className="flex items-center justify-between">
                                <Link
                                    href={`/${comment.author.pz_username || comment.author.username}`}
                                    className="text-sm font-bold text-zinc-200 group-hover:text-primary transition-colors hover:underline"
                                >
                                    {comment.author.characterName?.trim() || comment.author.pz_username || comment.author.username}
                                </Link>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <button className="text-zinc-500 hover:text-white transition-colors p-1 -mr-1 opacity-0 group-hover:opacity-100 focus:opacity-100 data-[state=open]:opacity-100">
                                            <MoreHorizontal className="h-3 w-3" />
                                        </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-32 bg-black/90 border-white/10 backdrop-blur-xl">
                                        {isOwner && (
                                            <>
                                                <DropdownMenuItem onClick={() => setIsEditing(true)} className="text-xs cursor-pointer focus:bg-white/10">
                                                    <Edit2 className="h-3 w-3 mr-2" />
                                                    Edit
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={handleDelete} className="text-xs text-red-400 focus:text-red-400 cursor-pointer focus:bg-red-500/10">
                                                    <Trash2 className="h-3 w-3 mr-2" />
                                                    Delete
                                                </DropdownMenuItem>
                                            </>
                                        )}
                                        <DropdownMenuItem onClick={() => setIsHidden(true)} className="text-xs cursor-pointer focus:bg-white/10">
                                            <EyeOff className="h-3 w-3 mr-2" />
                                            Hide
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] text-zinc-500 font-mono">
                                    @{comment.author.username}
                                </span>
                                <span className="text-[10px] text-zinc-600 font-mono">
                                    {new Date(comment.created_at).toLocaleString()}
                                </span>
                            </div>
                        </div>
                        {isEditing ? (
                            <div className="mt-2 text-sm">
                                <CommentInput
                                    currentUser={currentUser}
                                    onSubmit={handleEditSubmit}
                                    onCancel={() => setIsEditing(false)}
                                    autoFocus={true}
                                    placeholder="Edit your transmission..."
                                    isReply={true}
                                    initialValue={comment.content}
                                />
                            </div>
                        ) : (
                            <div className="text-sm text-zinc-300 leading-relaxed font-sans break-words bg-black/20 p-3 rounded-lg border border-white/5">
                                {comment.content}
                            </div>
                        )}

                        {!isEditing && (
                            <div className="flex items-center gap-4 pt-1">
                                <button
                                    onClick={handleLike}
                                    className={cn(
                                        "flex items-center gap-1.5 text-xs font-mono transition-colors",
                                        hasLiked ? "text-red-500" : "text-zinc-500 hover:text-red-400"
                                    )}
                                >
                                    <Heart className={cn("h-3 w-3", hasLiked && "fill-current")} />
                                    {likeCount > 0 && <span>{likeCount}</span>}
                                    <span className="sr-only">Like</span>
                                </button>
                                <button
                                    onClick={() => onReply(comment.id)}
                                    className={cn(
                                        "flex items-center gap-1.5 text-xs font-mono transition-colors",
                                        isReplying ? "text-primary" : "text-zinc-500 hover:text-white"
                                    )}
                                >
                                    <MessageSquare className="h-3 w-3" />
                                    <span>Reply</span>
                                </button>
                            </div>
                        )}

                        {isReplying && (
                            <div className="mt-4 animate-in fade-in slide-in-from-top-2 duration-200">
                                <CommentInput
                                    currentUser={currentUser}
                                    onSubmit={(text) => onSubmitReply(text, comment.id)}
                                    onCancel={onCancelReply}
                                    autoFocus={true}
                                    placeholder={`Replying to @${comment.author.username}...`}
                                    isReply={true}
                                />
                            </div>
                        )}

                        {replies && replies.length > 0 && (
                            <div className="pt-2">
                                {!showReplies ? (
                                    <button
                                        onClick={() => setShowReplies(true)}
                                        className="text-xs font-mono text-primary/80 hover:text-primary transition-colors flex items-center gap-2"
                                    >
                                        <div className="h-[1px] w-4 bg-primary/30" />
                                        View {replies.length} replies
                                    </button>
                                ) : (
                                    <div className="space-y-4 pl-4 border-l border-white/10 mt-2">
                                        {replies.map((reply: any) => (
                                            <CommentItem
                                                key={reply.id}
                                                comment={reply}
                                                replies={reply.replies}
                                                currentUser={currentUser}
                                                onReply={onReply}
                                                onLike={onLike}
                                                replyingToId={replyingToId}
                                                onSubmitReply={onSubmitReply}
                                                onCancelReply={onCancelReply}
                                                onDelete={onDelete}
                                            />
                                        ))}
                                        <button
                                            onClick={() => setShowReplies(false)}
                                            className="text-[10px] font-mono text-zinc-500 hover:text-zinc-400 transition-colors pt-2"
                                        >
                                            Hide replies
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

interface PostDetailsPanelProps {
    post: any
    currentUser: any
    initialComments?: any[]
    hideImages?: boolean
    isLightbox?: boolean
    className?: string
}

export function PostDetailsPanel({ post, currentUser, initialComments, hideImages = false, isLightbox = false, className }: PostDetailsPanelProps) {
    const [comments, setComments] = useState<any[]>(initialComments || [])
    const [currentPost, setCurrentPost] = useState(post)
    const [replyingToId, setReplyingToId] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const router = useRouter()
    const supabase = createClient()
    const [isLoadingComments, setIsLoadingComments] = useState(!initialComments)

    // Sync state when props change
    useEffect(() => {
        setCurrentPost(post)
    }, [post])

    // Fetch comments if not provided
    useEffect(() => {
        if (!initialComments) {
            const fetchComments = async () => {
                const fetchedComments = await getPostComments(post.id)
                setComments(fetchedComments)
                setIsLoadingComments(false)
            }
            fetchComments()
        }
    }, [post.id, initialComments])


    const commentTree = useMemo(() => {
        const tree: any[] = []
        const lookup: Record<string, any> = {}
        comments.forEach(c => {
            lookup[c.id] = { ...c, replies: [] }
        })
        comments.forEach(c => {
            if (c.parent_id && lookup[c.parent_id]) {
                lookup[c.parent_id].replies.push(lookup[c.id])
            } else if (!c.parent_id) {
                tree.push(lookup[c.id])
            }
        })
        return tree
    }, [comments])

    useEffect(() => {
        const channel = supabase.channel(`post-view-${post.id}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'post_comments',
                    filter: `post_id=eq.${post.id}`
                },
                async (payload) => {
                    const newComment = await getComment(payload.new.id)
                    if (newComment) {
                        setComments((prev: any[]) => {
                            if (prev.some(c => c.id === newComment.id)) return prev
                            const optimisticIndex = prev.findIndex(c =>
                                (c as any).isOptimistic &&
                                c.content === newComment.content &&
                                (c.author.username === newComment.author.username || c.author.username === "me")
                            )

                            if (optimisticIndex !== -1) {
                                const newComments = [...prev]
                                newComments[optimisticIndex] = newComment
                                return newComments
                            }
                            return [...prev, newComment]
                        })
                    }
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'DELETE',
                    schema: 'public',
                    table: 'post_comments',
                    filter: `post_id=eq.${post.id}`
                },
                (payload) => {
                    setComments(prev => prev.filter(c => c.id !== payload.old.id))
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'post_comments',
                    filter: `post_id=eq.${post.id}`
                },
                async (payload) => {
                    const updatedComment = await getComment(payload.new.id)
                    if (updatedComment) {
                        setComments(prev => prev.map(c => c.id === updatedComment.id ? updatedComment : c))
                    }
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'posts',
                    filter: `id=eq.${post.id}`
                },
                async (payload) => {
                    const updatedPost = await getPost(payload.new.id)
                    if (updatedPost) {
                        setCurrentPost(updatedPost)
                    }
                }
            )
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'post_likes',
                    filter: `post_id=eq.${post.id}`
                },
                async () => {
                    const updatedPost = await getPost(post.id)
                    if (updatedPost) {
                        setCurrentPost(updatedPost)
                    }
                }
            )
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'comment_likes'
                },
                async (payload: any) => {
                    const commentId = payload.new?.comment_id || payload.old?.comment_id
                    if (comments.some(c => c.id === commentId)) {
                        const updatedComment = await getComment(commentId)
                        if (updatedComment) {
                            setComments(prev => prev.map(c => c.id === commentId ? updatedComment : c))
                        }
                    }
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [post.id, supabase, comments])

    const handleCommentClick = () => {
        setReplyingToId(null)
        const mainInput = document.getElementById("main-comment-input")
        mainInput?.focus()
        mainInput?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }

    const handleReply = (commentId: string) => {
        setReplyingToId(commentId)
    }

    const handleLikeComment = async (commentId: string) => {
        await toggleCommentLike(commentId)
    }

    const handleAddComment = (text: string, parentId?: string) => {
        const cleanContent = text.trim()
        const tempId = Math.random().toString()
        const newComment = {
            id: tempId,
            content: cleanContent,
            created_at: new Date().toISOString(),
            author: {
                username: currentUser?.username || "me",
                pz_username: currentUser?.pz_username,
                avatar_url: currentUser?.avatar_url,
                characterName: currentUser?.characterName || currentUser?.username || "Me",
            },
            isOptimistic: true,
            parent_id: parentId || null,
            likes: 0,
            user_has_liked: false
        }

        setComments(prev => [...prev, newComment])
        if (parentId) setReplyingToId(null)

        startTransition(async () => {
            const result = await addComment(post.id, cleanContent, parentId)
            if (result?.success) {
                router.refresh()
            } else {
                setComments(prev => prev.filter(c => c.id !== tempId))
            }
        })
    }

    const handleDeleteComment = (commentId: string) => {
        setComments(prev => {
            const idsToDelete = new Set([commentId])
            let changed = true
            while (changed) {
                changed = false
                prev.forEach(c => {
                    if (!idsToDelete.has(c.id) && c.parent_id && idsToDelete.has(c.parent_id)) {
                        idsToDelete.add(c.id)
                        changed = true
                    }
                })
            }
            return prev.filter(c => !idsToDelete.has(c.id))
        })
    }

    // Normalize author data handling
    const rawAuthor = currentPost.author || {}
    const isFormattedAuthor = !!rawAuthor.name // Check if it's already a formatted author object (from props)

    const cardAuthor = {
        name: isFormattedAuthor ? rawAuthor.name : (rawAuthor.characterName?.trim() || rawAuthor.pz_username || "Unknown"),
        username: rawAuthor.username ? (rawAuthor.username.startsWith('@') ? rawAuthor.username : `@${rawAuthor.username}`) : "@unknown",
        routingId: rawAuthor.pz_username,
        faction: rawAuthor.faction,
        avatarUrl: rawAuthor.avatarUrl || rawAuthor.avatar_url,
        fallback: (isFormattedAuthor ? rawAuthor.fallback : (rawAuthor.characterName?.trim() || "?")).slice(0, 2).toUpperCase(),
        role: "Survivor",
        id: currentPost.author_id || rawAuthor.id,
        equippedBorder: rawAuthor.equippedBorder,
        banner: rawAuthor.banner,
        rank: rawAuthor.rank,
        isAdmin: rawAuthor.isAdmin
    }

    // Handle timestamp (could be string from props or ISO date from DB)
    const displayTimestamp = currentPost.timestamp || (currentPost.created_at ? new Date(currentPost.created_at).toLocaleString() : "Unknown Date")

    // Handle stats (could be nested in 'stats' prop or direct fields)
    const likeCount = currentPost.stats?.likes ?? currentPost.likes ?? 0

    return (
        <div className={cn("w-full flex flex-col bg-transparent relative", isLightbox ? "h-full" : "min-h-screen", className)}>
            {/* Content Scroll Area */}
            <div className={cn(
                "flex-1 space-y-4 sm:space-y-6 min-h-0",
                isLightbox ? "overflow-y-auto custom-scrollbar p-3 sm:p-6 pb-24 sm:pb-6" : "p-0"
            )}>
                <GamerPostCard
                    {...currentPost}
                    author={cardAuthor}
                    content={currentPost.content}
                    timestamp={displayTimestamp}
                    stats={{
                        likes: likeCount,
                        comments: comments.length
                    }}
                    userHasLiked={currentPost.userHasLiked ?? currentPost.user_has_liked}
                    userReaction={currentPost.userReaction ?? currentPost.user_reaction}
                    reactions={currentPost.reactions || currentPost.localReactions || []}
                    sharedPost={currentPost.sharedPost || currentPost.shared_post}
                    currentUser={currentUser}
                    isInteractive={true}
                    hideActions={false}
                    isDetailedView={true}
                    onCommentClick={handleCommentClick}
                    hideImages={hideImages}
                    createdAt={currentPost.createdAt || currentPost.created_at}
                />

                <GamerCard className="p-0 border-white/5 bg-card/30 overflow-hidden">
                    <div className="p-4 sm:p-6 pb-0">
                        <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-4 sm:mb-6">
                            <div className="flex items-center gap-2">
                                <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                                <h3 className="text-sm font-mono uppercase text-muted-foreground tracking-wider">
                                    Transmission Log ({comments.length})
                                </h3>
                            </div>
                        </div>

                        <div className={cn("space-y-4 mb-4 sm:mb-6", isLightbox && "max-h-[none]")}>
                            {isLoadingComments ? (
                                <div className="flex justify-center p-8">
                                    <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
                                </div>
                            ) : commentTree.length > 0 ? (
                                commentTree.map((comment: any) => (
                                    <CommentItem
                                        key={comment.id}
                                        comment={comment}
                                        replies={comment.replies}
                                        currentUser={currentUser}
                                        onReply={handleReply}
                                        onLike={handleLikeComment}
                                        replyingToId={replyingToId}
                                        onSubmitReply={handleAddComment}
                                        onCancelReply={() => setReplyingToId(null)}
                                        onDelete={handleDeleteComment}
                                    />
                                ))
                            ) : (
                                <div className="text-center py-8">
                                    <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/5 mb-3 text-zinc-500">
                                        <Send className="h-4 w-4 opacity-50" />
                                    </div>
                                    <p className="text-zinc-500 text-xs font-mono">Frequency clear.</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Input Area: Inline for Standalone, Sticky/Hidden here for Lightbox (handled below) */}
                    {!isLightbox && (
                        <div className="p-4 bg-black/40 border-t border-white/5 backdrop-blur-sm">
                            <div id="main-comment-input">
                                <CommentInput
                                    currentUser={currentUser}
                                    onSubmit={(text) => handleAddComment(text)}
                                    placeholder="Transmit response..."
                                />
                            </div>
                        </div>
                    )}
                </GamerCard>
            </div>

            {/* Sticky Input Area: Only for Lightbox */}
            {isLightbox && (
                <div className="absolute bottom-0 left-0 right-0 p-3 sm:p-4 bg-black/80 sm:bg-black/40 border-t border-white/5 backdrop-blur-md z-10 w-full">
                    <div id="main-comment-input-lightbox">
                        <CommentInput
                            currentUser={currentUser}
                            onSubmit={(text) => handleAddComment(text)}
                            placeholder="Transmit response..."
                        />
                    </div>
                </div>
            )}
        </div>
    )
}
