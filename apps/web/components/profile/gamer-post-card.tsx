"use client"

import { useRouter } from 'next/navigation'
import { GamerCard } from "@/components/ui/gamer-ui"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ProfileAvatar } from "@/components/profile/profile-avatar"
import { Button } from "@/components/ui/button"
import { Heart, MessageSquare, Share2, MoreHorizontal, Repeat, Trash2, Edit2, Copy, EyeOff, Save, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { useState, useTransition, useRef, useEffect } from "react"
import { toggleLike, deletePost, updatePost } from "@/app/actions/post-actions"
import dynamic from "next/dynamic"

const SharePostDialog = dynamic(() => import("./share-post-dialog").then(mod => mod.SharePostDialog), {
    loading: () => null
})
const ReactionSummaryDialog = dynamic(() => import("./reaction-summary-dialog").then(mod => mod.ReactionSummaryDialog), {
    loading: () => null
})
import Link from 'next/link'
import { UserHoverCard } from "@/components/profile/user-hover-card"
import { FactionHoverCard } from "@/components/leaderboard/faction-hover-card"
import { PostImageCollage } from "./post-image-collage"
import { PostDetailDialog } from "./post-detail-dialog"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    DropdownMenuSeparator
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import { Textarea } from "@/components/ui/textarea"

export interface GamerPostCardProps {
    id?: string
    author: {
        id?: string // Add ID for ownership check
        name: string
        username: string
        routingId?: string // PZ Username for routing
        faction?: string
        avatarUrl?: string
        fallback: string
        role?: string
        equippedBorder?: any
        banner?: {
            asset_url: string
            metadata: any
        } | null
        rank?: {
            name: string
            rank_color?: string
        } | null
        isAdmin?: boolean
    }
    postedBy?: {
        username: string
        characterName: string
        avatarUrl?: string // Added for overlay
    }
    content: string
    images?: string[] // Added images prop
    timestamp: string
    stats: {
        likes: number
        comments: number
    }
    userHasLiked?: boolean
    userReaction?: string | null
    reactions?: any[]
    sharedPost?: any
    delay?: number
    isInteractive?: boolean
    hideActions?: boolean
    currentUser?: any
    isDetailedView?: boolean // New: If true, disables nav and enables manual comment handling
    onCommentClick?: () => void
    hideImages?: boolean
    type?: string
    data?: any
    createdAt?: string
}

import { GamerLogsPostCard } from "./gamer-logs-post-card"

export function GamerPostCard({
    // ... props
    id,
    author,
    content: initialContent,
    images = [], // Default empty array
    timestamp,
    stats,
    userHasLiked = false,
    userReaction = 'like',
    reactions = [],
    sharedPost,
    delay = 0,
    isInteractive = true,
    hideActions = false,
    currentUser,
    isDetailedView = false,
    onCommentClick,
    hideImages = false,
    type,
    data,
    createdAt,
    postedBy
}: GamerPostCardProps) {
    const [liked, setLiked] = useState(userHasLiked)
    const [likeCount, setLikeCount] = useState(stats.likes)
    const [reaction, setReaction] = useState(userReaction || 'like')
    const [localReactions, setLocalReactions] = useState(reactions || [])
    const [isPending, startTransition] = useTransition()
    const router = useRouter() // Hook for navigation

    // Content Editing State
    const [content, setContent] = useState(initialContent)
    const [isEditing, setIsEditing] = useState(false)
    const [editContent, setEditContent] = useState(initialContent)
    const [isSaving, setIsSaving] = useState(false)
    const [isHidden, setIsHidden] = useState(false)
    const [isCardHovered, setIsCardHovered] = useState(false)
    const [hoveredReactionIndex, setHoveredReactionIndex] = useState<number | null>(null)

    const reactionsJson = JSON.stringify(reactions)

    // Optimistic UI lock to prevent old props from rewinding state before realtime updates arrive
    const optimisticLock = useRef<number>(0)

    useEffect(() => {
        setContent(initialContent)
        setEditContent(initialContent)

        // Only override our local optimistic state with server state 
        // if no local action was taken in the last 2 seconds.
        // This stops Realtime Feed or re-renders from instantly rewinding the optimistic UI
        // before the new Database data has had time to propagate back to props.
        if (Date.now() - optimisticLock.current > 2000 && !isPending) {
            setLikeCount(stats.likes)
            setLiked(userHasLiked)
            setReaction(userReaction || 'like')
            setLocalReactions(JSON.parse(reactionsJson) || [])
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialContent, stats.likes, userHasLiked, userReaction, reactionsJson, isPending])

    const isAuthor = currentUser?.id === author.id

    const props = {
        id, author, content, images, timestamp, stats, userHasLiked, userReaction, reactions, sharedPost, delay, isInteractive, hideActions, currentUser, isDetailedView, onCommentClick, hideImages, type, data, createdAt, postedBy
    }

    // Dialog States
    const [showShareDialog, setShowShareDialog] = useState(false)
    const [showDetailDialog, setShowDetailDialog] = useState(false)
    const [showReactionSummaryDialog, setShowReactionSummaryDialog] = useState(false)

    // Reactions Definition
    const REACTIONS = [
        { id: 'like', icon: <Heart className="h-5 w-5 fill-current" />, name: 'Like', color: 'text-red-400', bg: 'bg-red-500/10' },
        { id: 'haha', image: '/reactions/haha.png', name: 'Haha', color: 'text-pink-400', bg: 'bg-pink-500/10' },
        { id: 'sad', image: '/reactions/sad.png', name: 'Sad', color: 'text-blue-400', bg: 'bg-blue-500/10' },
        { id: 'wow', image: '/reactions/wow.png', name: 'Wow', color: 'text-yellow-200', bg: 'bg-yellow-200/10' },
        { id: 'skull', image: '/reactions/skull.png', name: 'Skull', color: 'text-white', bg: 'bg-white/10' },
        { id: 'angry', image: '/reactions/angry.png', name: 'Angry', color: 'text-red-600', bg: 'bg-red-600/10' },
    ]

    // Handlers
    const handleLike = (e: React.MouseEvent, selectedReaction: string = 'like') => {
        e.stopPropagation() // Prevent card click
        if (!isInteractive || !id) return

        optimisticLock.current = Date.now()

        const isUnliking = liked && reaction === selectedReaction
        const newLiked = !isUnliking

        setLiked(newLiked)
        setReaction(newLiked ? selectedReaction : 'like')

        if (!liked && newLiked) {
            setLikeCount(prev => prev + 1)
        } else if (liked && !newLiked) {
            setLikeCount(prev => prev - 1)
        }

        const newReactionList = [...localReactions]
        const currentUserId = currentUser?.id
        const userIndex = newReactionList.findIndex(r => r.user?.id === currentUserId || r.user?.username === currentUser?.username)

        if (isUnliking) {
            if (userIndex !== -1) newReactionList.splice(userIndex, 1)
        } else {
            const newReact = { reaction_type: selectedReaction, user: { username: currentUser?.username, name: currentUser?.characterName || currentUser?.name || currentUser?.user_metadata?.name || currentUser?.email?.split('@')[0] } }
            if (userIndex !== -1) {
                newReactionList[userIndex] = newReact
            } else {
                newReactionList.push(newReact)
            }
        }
        setLocalReactions(newReactionList)

        startTransition(async () => {
            const result = await toggleLike(id, selectedReaction)
            if (!result.success) {
                // Rollback optimistic update if failed
                setLiked(liked)
                setReaction(reaction)
                setLikeCount(stats.likes)
            }
        })
    }

    const handleCardClick = (e: React.MouseEvent) => {
        if (!isInteractive || isDetailedView || isEditing) return // Don't navigate if detailed view or editing
        e.preventDefault() // Prevent default link behavior if wrapped (though we use div onClick now)

        // Open Detail Dialog instead of navigating
        setShowDetailDialog(true)
    }

    const handleDelete = async () => {
        if (!id) return
        const promise = deletePost(id)
        toast.promise(promise, {
            loading: 'Deleting transmission...',
            success: 'Transmission deleted correctly.',
            error: 'Failed to erase transmission.'
        })
    }

    // Compute Reaction Summary data
    const reactionCounts = localReactions.reduce((acc, curr) => {
        acc[curr.reaction_type] = (acc[curr.reaction_type] || 0) + 1;
        return acc;
    }, {} as Record<string, number>);

    const topReactions = (Object.entries(reactionCounts) as [string, number][])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([type]) => REACTIONS.find(r => r.id === type) || REACTIONS[0]);

    // Compute names
    let reactorText = "";
    if (localReactions.length > 0) {
        const names = localReactions.map(r => {
            const userObj = Array.isArray(r.user) ? r.user[0] : r.user;
            return userObj?.character_name || userObj?.name || userObj?.username || userObj?.pz_username || "Someone"
        }).filter(Boolean);

        // Remove duplicates and limit
        const uniqueNames = Array.from(new Set(names));

        if (uniqueNames.length === 1) reactorText = uniqueNames[0]
        else if (uniqueNames.length === 2) reactorText = `${uniqueNames[0]} and ${uniqueNames[1]}`
        else reactorText = `${uniqueNames[0]}, ${uniqueNames[1]} and ${uniqueNames.length - 2} ${uniqueNames.length - 2 === 1 ? 'other' : 'others'}`
    } else if (likeCount > 0) {
        reactorText = `${likeCount} ${likeCount === 1 ? 'reaction' : 'reactions'}`
    }

    const handleUpdate = async () => {
        if (!id || !editContent.trim()) return
        setIsSaving(true)
        const result = await updatePost(id, editContent)

        if (result.success) {
            setContent(editContent)
            setIsEditing(false)
            toast.success("Transmission updated")
        } else {
            toast.error(result.error || "Update failed")
        }
        setIsSaving(false)
    }

    const handleCopyLink = () => {
        if (!id) return
        const identifier = author.routingId || author.username.replace('@', '')
        const url = `${window.location.origin}/${identifier}/posts/${id}`
        navigator.clipboard.writeText(url)
        toast.success("Link copied to clipboard")
    }

    if (isHidden) return null

    // --- RENDER GAME LOGS (Death, Leaderboard, etc.) ---
    const logTypes = ['death_log', 'leaderboard_season_upcoming', 'leaderboard_season_started', 'leaderboard_season_ended', 'leaderboard_rank_change']
    if (logTypes.includes(props.type || '')) {
        return (
            <>
                <GamerLogsPostCard
                    post={{
                        ...props,
                        data: props.data || {}
                    }}
                    currentUser={currentUser}
                    // Adapt MouseEvent handler to string handler if needed, or update GamerLogsPostCard
                    // GamerLogsPostCard expects (postId: string) => void
                    // handleLike expects (e: MouseEvent)
                    // We'll create an inline adapter or just pass a simple function
                    onLike={() => {
                        if (!isInteractive || !id) return
                        const newLiked = !liked
                        setLiked(newLiked)
                        setLikeCount(prev => newLiked ? prev + 1 : prev - 1)
                        startTransition(async () => { await toggleLike(id) })
                    }}
                    onComment={onCommentClick || (() => setShowDetailDialog(true))}
                    onShare={() => setShowShareDialog(true)}
                    likes={likeCount}
                    comments={stats.comments}
                    userHasLiked={liked}
                    hideActions={hideActions}
                />

                {/* Interaction Dialogs for Logs */}
                {
                    isInteractive && (
                        <>
                            <SharePostDialog
                                open={showShareDialog}
                                onOpenChange={setShowShareDialog}
                                postToShare={sharedPost ? {
                                    id: sharedPost.id,
                                    content: sharedPost.content,
                                    author: {
                                        ...sharedPost.author,
                                        name: sharedPost.author.characterName?.trim() || sharedPost.author.name || sharedPost.author.pz_username || sharedPost.author.username || "Unknown",
                                        username: sharedPost.author.username,
                                        avatarUrl: sharedPost.author.avatarUrl || sharedPost.author.avatar_url,
                                        fallback: (sharedPost.author.characterName?.trim() || sharedPost.author.username || "?").slice(0, 2).toUpperCase(),
                                        equippedBorder: sharedPost.author.equippedBorder
                                    },
                                    images: sharedPost.images, // Share inner images
                                    type: sharedPost.type,
                                    data: sharedPost.data
                                } : {
                                    id,
                                    author,
                                    content: props.content,
                                    timestamp,
                                    stats: { likes: likeCount, comments: stats.comments },
                                    sharedPost,
                                    images, // Share current images
                                    type: props.type,
                                    data: props.data,
                                    createdAt: createdAt || props.createdAt
                                }}
                                currentUser={currentUser}
                            />

                            <PostDetailDialog
                                open={showDetailDialog}
                                onOpenChange={setShowDetailDialog}
                                post={{
                                    ...props,
                                    userHasLiked: liked,
                                    userReaction: reaction,
                                    reactions: localReactions,
                                    stats: { ...props.stats, likes: likeCount },
                                    createdAt: createdAt || props.createdAt
                                }}
                                currentUser={currentUser}
                            />

                            <ReactionSummaryDialog
                                open={showReactionSummaryDialog}
                                onOpenChange={setShowReactionSummaryDialog}
                                reactions={localReactions}
                            />
                        </>
                    )
                }
            </>
        )
    }



    return (
        <>
            <GamerCard
                delay={delay}
                className="p-0 border-white/5 bg-card/40 group/card relative flex flex-col overflow-visible"
                onMouseEnter={() => setIsCardHovered(true)}
                onMouseLeave={() => setIsCardHovered(false)}
            >
                {/* Header / Transmission Data */}
                <div className="flex items-center gap-3 p-4 border-b border-white/5 bg-white/[0.02]">
                    {/* Hover Card Logic: Faction vs User */}
                    {postedBy ? (
                        <div className="relative">
                            <FactionHoverCard factionIdentifier={author.faction} variant="simple">
                                <Avatar className="h-10 w-10 border border-white/10 ring-2 ring-transparent group-hover/card:ring-primary/20 transition-all cursor-pointer">
                                    <AvatarImage src={author.avatarUrl} />
                                    <AvatarFallback className="bg-primary/20 text-primary font-bold">
                                        {author.fallback}
                                    </AvatarFallback>
                                </Avatar>
                            </FactionHoverCard>
                            {/* Author Overlay */}
                            <div className="absolute -bottom-1 -right-1 z-10">
                                <UserHoverCard author={{
                                    name: postedBy.characterName || postedBy.username,
                                    username: postedBy.username,
                                    fallback: (postedBy.characterName || postedBy.username || "?").slice(0, 2).toUpperCase(),
                                    // postedBy currently lacks avatarUrl in the prop definition at line 41, 
                                    // but let's see if we can pass it or if we need to update the interface.
                                    // The user requested "smaller profile picture", assuming we have it.
                                    // Checking line 41: postedBy: { username: string; characterName: string }
                                    // We need to update the interface to include avatarUrl for postedBy first if it's missing.
                                    // Wait, the user data might be incomplete here. 
                                    // Let's check getPosts enrichment.
                                    // Actually, let's look at the implementation. 
                                    // If I cannot get the avatar, I will show a fallback.
                                }}>
                                    <Avatar className="h-5 w-5 border border-zinc-900 ring-1 ring-zinc-800 pointer-events-auto cursor-pointer hover:ring-white/50 transition-all">
                                        {/* Ideally we need postedBy.avatarUrl. Let's start by assuming we might need to add it to the interface. 
                                            For now, I'll try to access it if it exists on the object, but I should probably update the type def in a separate step or just cast it if I'm confident. 
                                            Actually, let's update the type definition first to be safe. But I'm in a replace_file_content for the component.
                                            I'll proceed with this edit to add the UI structure, and I'll use a type assertion or just render what I can.
                                        */}
                                        <AvatarImage src={(postedBy as any).avatarUrl} />
                                        <AvatarFallback className="bg-zinc-800 text-[8px] text-zinc-400">
                                            {(postedBy.characterName?.[0] || postedBy.username?.[0] || "?").toUpperCase()}
                                        </AvatarFallback>
                                    </Avatar>
                                </UserHoverCard>
                            </div>
                        </div>
                    ) : (
                        <UserHoverCard author={author}>
                            <div className="relative">
                                <ProfileAvatar
                                    src={author.avatarUrl}
                                    fallback={author.fallback}
                                    border={author.equippedBorder}
                                    className="h-10 w-10 transition-all cursor-pointer"
                                    externalHover={isCardHovered}
                                />
                            </div>
                        </UserHoverCard>
                    )}

                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                        {/* Top Row: Character Name & Pills */}
                        <div className="flex items-center flex-wrap gap-2">
                            {/* ... name ... */}
                            <Link href={`/${author.routingId || author.username.replace('@', '')}`} className="group/name block">
                                <span className="font-bold text-white text-xs md:text-[14px] truncate text-base group-hover/name:text-primary group-hover/name:underline transition-colors cursor-pointer leading-none decoration-primary/30 underline-offset-2 decoration-2">
                                    {author.name}
                                </span>
                            </Link>
                            {/* ... pills ... */}
                            {!postedBy && (
                                <div className="px-1.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] text-muted-foreground font-mono uppercase tracking-wider">
                                    {author.routingId ? `@${author.routingId}` : author.username}
                                </div>
                            )}
                            {author.faction && (
                                <div className="px-1.5 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-[10px] text-primary font-mono uppercase tracking-wider">
                                    {author.faction}
                                </div>
                            )}
                            {author.rank && (
                                <div
                                    className="px-1.5 py-0.5 rounded-full border text-[10px] font-mono uppercase tracking-wider bg-opacity-10"
                                    style={{
                                        borderColor: (author.rank.rank_color || '#fed405') + '50',
                                        backgroundColor: (author.rank.rank_color || '#fed405') + '10',
                                        color: author.rank.rank_color || '#fed405',
                                    }}
                                >
                                    {author.rank.name}
                                </div>
                            )}
                            {/* Admin Pill */}
                            {author.isAdmin && (
                                <div className="px-1.5 py-0.5 rounded-full bg-red-950/80 border border-red-500/30 text-[10px] text-red-400 font-mono uppercase tracking-wider font-bold">
                                    Admin
                                </div>
                            )}
                        </div>

                        {/* Posted By (For Official Faction Posts) */}
                        {postedBy && (
                            <div className="flex items-center gap-1.5 text-[10px] text-zinc-500 font-mono -mt-1">
                                <span>Posted by</span>
                                <span className="text-zinc-400 font-medium">
                                    {postedBy.characterName || postedBy.username}
                                </span>
                            </div>
                        )}

                        {/* Bottom Row: Timestamp (Permalink) */}
                        <div className="flex items-center gap-2">
                            {id ? (
                                <Link
                                    href={`/${author.routingId || author.username.replace('@', '')}/posts/${id}`}
                                    className="text-[10px] text-zinc-500 font-mono hover:text-primary hover:underline"
                                    onClick={(e) => e.stopPropagation()} // Let link handle itself
                                >
                                    {timestamp}
                                </Link>
                            ) : (
                                <span className="text-[10px] text-zinc-500 font-mono">{timestamp}</span>
                            )}
                        </div>
                    </div>

                    {isInteractive && id && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-white hover:bg-white/10 self-start">
                                    <MoreHorizontal className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48 bg-[#09090b] border-white/10 text-zinc-200">
                                {isAuthor ? (
                                    <>
                                        <DropdownMenuItem onClick={() => setIsEditing(true)} className="cursor-pointer">
                                            <Edit2 className="mr-2 h-4 w-4" />
                                            <span>Edit Post</span>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={handleDelete} className="cursor-pointer text-red-500 hover:text-red-400 hover:bg-red-500/10 focus:text-red-400 focus:bg-red-500/10">
                                            <Trash2 className="mr-2 h-4 w-4" />
                                            <span>Delete Post</span>
                                        </DropdownMenuItem>
                                    </>
                                ) : (
                                    <>
                                        <DropdownMenuItem onClick={handleCopyLink} className="cursor-pointer">
                                            <Copy className="mr-2 h-4 w-4" />
                                            <span>Copy Link</span>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => setIsHidden(true)} className="cursor-pointer">
                                            <EyeOff className="mr-2 h-4 w-4" />
                                            <span>Hide Post</span>
                                        </DropdownMenuItem>
                                    </>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>

                {/* Content Area */}
                <div
                    className={cn("p-3 md:p-5 flex-1 block", (isInteractive && !isDetailedView && !isEditing) && "cursor-pointer")}
                    onClick={handleCardClick}
                >
                    {isEditing ? (
                        <div className="flex flex-col gap-2" onClick={(e) => e.stopPropagation()}>
                            <Textarea
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                className="min-h-[100px] bg-white/5 border-white/10 text-zinc-200 focus-visible:ring-primary/50"
                            />
                            <div className="flex justify-end gap-2">
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => { setIsEditing(false); setEditContent(content); }}
                                    disabled={isSaving}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    size="sm"
                                    onClick={handleUpdate}
                                    disabled={isSaving || !editContent.trim()}
                                >
                                    {isSaving ? "Saving..." : "Save"}
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <p className="text-sm leading-relaxed text-zinc-300 whitespace-pre-wrap font-sans">
                            {content}
                        </p>
                    )}

                    {/* Post Images Collage */}
                    {!hideImages && images && images.length > 0 && !isEditing && (
                        <div onClick={(e) => e.stopPropagation()}>
                            <PostImageCollage images={images} post={props} currentUser={currentUser} />
                        </div>
                    )}

                    {/* Shared Post Embedding */}
                    {sharedPost && !isEditing && (
                        <div className="mt-4 pt-4 border-t border-dashed border-white/10">
                            <div className={cn(
                                ['death_log', 'leaderboard_season_upcoming', 'leaderboard_season_started', 'leaderboard_season_ended', 'leaderboard_rank_change'].includes(sharedPost.type)
                                    ? "bg-transparent border-none"
                                    : "rounded-xl overflow-hidden border border-white/10 bg-white/5"
                            )}
                                onClick={(e) => isInteractive && e.stopPropagation()}
                            >
                                <GamerPostCard
                                    {...sharedPost}
                                    author={{
                                        ...sharedPost.author,
                                        name: sharedPost.author.characterName?.trim() || sharedPost.author.name || sharedPost.author.pz_username || sharedPost.author.username || "Unknown",
                                        username: `@${sharedPost.author.username}`,
                                        routingId: sharedPost.author.pz_username,
                                        faction: sharedPost.author.faction,
                                        avatarUrl: sharedPost.author.avatarUrl || sharedPost.author.avatar_url,
                                        fallback: (sharedPost.author.characterName?.trim() || sharedPost.author.username || "?").slice(0, 2).toUpperCase(),
                                        role: "Survivor",
                                        equippedBorder: sharedPost.author.equippedBorder
                                    }}
                                    content={sharedPost.content}
                                    images={sharedPost.images} // Pass images to shared post
                                    timestamp={new Date(sharedPost.created_at).toLocaleDateString()}
                                    stats={{ likes: 0, comments: 0 }}
                                    isInteractive={true}
                                    hideActions={true}
                                    currentUser={currentUser}
                                    type={sharedPost.type}
                                    data={sharedPost.data}
                                />
                            </div>
                        </div>
                    )}
                </div>

                {/* Action Matrix & Reaction Summary Container */}
                {!hideActions && !isEditing && (
                    <div className="px-3 py-2 md:px-4 md:py-3 bg-white/[0.02] border-t border-white/5 flex flex-col gap-2 mt-auto overflow-visible relative" onClick={(e) => e.stopPropagation()}>

                        {/* Reaction Summary Section */}
                        {(localReactions.length > 0 || stats.comments > 0 || likeCount > 0) && (
                            <div className="flex items-center justify-between text-[13px] text-zinc-400 pb-2 border-b border-white/5">
                                {/* Reactions Left */}
                                <div className="flex items-center gap-2 min-w-0">
                                    {(localReactions.length > 0 || likeCount > 0) && (
                                        <>
                                            <div className="flex -space-x-1 shrink-0">
                                                {topReactions.length > 0 ? topReactions.map((r, i) => {
                                                    // Find the users who reacted with this specific type
                                                    const reactorsForType = localReactions.filter(lr => lr.reaction_type === r.id);
                                                    const totalReactors = reactorsForType.length;
                                                    const displayReactors = reactorsForType.slice(0, 3).map(lr => {
                                                        const userOb = Array.isArray(lr.user) ? lr.user[0] : lr.user;
                                                        return userOb?.characterName || userOb?.name || userOb?.username || "Someone";
                                                    });

                                                    return (
                                                        <TooltipProvider key={`${r.id}-${i}`}>
                                                            <Tooltip delayDuration={300}>
                                                                <TooltipTrigger asChild>
                                                                    <div
                                                                        className="w-5 h-5 rounded-full border border-background bg-zinc-900 flex items-center justify-center overflow-hidden shrink-0 z-10 cursor-pointer hover:scale-110 transition-transform"
                                                                        style={{ zIndex: topReactions.length - i }}
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            setShowReactionSummaryDialog(true);
                                                                        }}
                                                                    >
                                                                        {r.image ? (
                                                                            <img src={r.image} alt={r.name} className="w-5 h-5 object-contain shadow-sm" />
                                                                        ) : (
                                                                            <Heart className="w-3.5 h-3.5 fill-red-500 text-red-500" />
                                                                        )}
                                                                    </div>
                                                                </TooltipTrigger>
                                                                <TooltipContent className="bg-card border border-white/10 text-zinc-100 flex flex-col gap-1 px-3 py-2 z-50">
                                                                    <div className="font-bold text-sm tracking-wide flex items-center gap-1.5 pb-1 border-b border-white/10">
                                                                        {r.image ? (
                                                                            <img src={r.image} alt={r.name} className="w-4 h-4 object-contain" />
                                                                        ) : (
                                                                            <Heart className="w-3 h-3 fill-red-500 text-red-500" />
                                                                        )}
                                                                        {r.name}
                                                                    </div>
                                                                    <div className="text-xs text-zinc-300 flex flex-col pt-0.5">
                                                                        {displayReactors.map((name, idx) => (
                                                                            <span key={idx} className="truncate max-w-[150px]">{name}</span>
                                                                        ))}
                                                                        {totalReactors > 3 && (
                                                                            <span className="text-zinc-500 italic mt-0.5">and {totalReactors - 3} more...</span>
                                                                        )}
                                                                    </div>
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        </TooltipProvider>
                                                    );
                                                }) : (
                                                    <div className="w-5 h-5 rounded-full border border-background bg-zinc-900 flex items-center justify-center shrink-0 z-10">
                                                        <Heart className="w-3.5 h-3.5 fill-red-500 text-red-500" />
                                                    </div>
                                                )}
                                            </div>
                                            {(() => {
                                                const allReactors = localReactions;
                                                const totalReactors = allReactors.length;
                                                const displayReactors = allReactors.slice(0, 3).map(lr => {
                                                    const userOb = Array.isArray(lr.user) ? lr.user[0] : lr.user;
                                                    return userOb?.characterName || userOb?.name || userOb?.username || "Someone";
                                                });

                                                return (
                                                    <TooltipProvider>
                                                        <Tooltip delayDuration={300}>
                                                            <TooltipTrigger asChild>
                                                                <span
                                                                    className="truncate hover:underline cursor-pointer"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setShowReactionSummaryDialog(true);
                                                                    }}
                                                                >
                                                                    {reactorText}
                                                                </span>
                                                            </TooltipTrigger>
                                                            <TooltipContent className="bg-card border border-white/10 text-zinc-100 flex flex-col gap-1 px-3 py-2 z-50">
                                                                <div className="font-bold text-sm tracking-wide pb-1 border-b border-white/10">
                                                                    All Reactions
                                                                </div>
                                                                <div className="text-xs text-zinc-300 flex flex-col pt-0.5">
                                                                    {displayReactors.map((name, idx) => (
                                                                        <span key={idx} className="truncate max-w-[150px]">{name}</span>
                                                                    ))}
                                                                    {totalReactors > 3 && (
                                                                        <span className="text-zinc-500 italic mt-0.5">and {totalReactors - 3} more...</span>
                                                                    )}
                                                                </div>
                                                            </TooltipContent>
                                                        </Tooltip>
                                                    </TooltipProvider>
                                                );
                                            })()}
                                        </>
                                    )}
                                </div>

                                {/* Comments Right */}
                                <div className="shrink-0 pl-2">
                                    {stats.comments > 0 ? (
                                        <span
                                            className="hover:underline cursor-pointer transition-colors"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                if (isDetailedView && onCommentClick) {
                                                    onCommentClick();
                                                } else {
                                                    setShowDetailDialog(true);
                                                }
                                            }}
                                        >
                                            {stats.comments} {stats.comments === 1 ? 'comment' : 'comments'}
                                        </span>
                                    ) : null}
                                </div>
                            </div>
                        )}

                        {/* Action Buttons Row */}
                        <div className="flex items-center gap-1 w-full relative">
                            {/* 
                                Reaction Picker Container 
                                Using group/reaction on the wrapper
                            */}
                            <div className="flex-1 relative group/reaction">
                                {/* 
                                Hitbox/Bridge to prevent menu from closing when mouse moves from button to menu.
                                w-full, h-full covers the area above the button. 
                            */}
                                <div
                                    className="absolute bottom-full left-0 sm:-left-2 pb-2 pt-6 min-w-max z-50 invisible opacity-0 translate-y-2 group-hover/reaction:visible group-hover/reaction:opacity-100 group-hover/reaction:translate-y-0 transition-all duration-200 ease-out delay-0 group-hover/reaction:delay-700"
                                    onMouseLeave={() => setHoveredReactionIndex(null)}
                                >
                                    <div className="bg-background/95 backdrop-blur-sm border border-border rounded-full py-1.5 px-2 shadow-2xl flex items-end justify-start gap-1.5 relative w-max transform-gpu will-change-transform min-h-[58px] origin-bottom-left">
                                        {REACTIONS.map((r, i) => {
                                            // Calculate macOS dock sizes
                                            let size = 42; // base size
                                            let translateY = 0;
                                            if (hoveredReactionIndex !== null) {
                                                const distance = Math.abs(hoveredReactionIndex - i);
                                                if (distance === 0) {
                                                    size = 64; // large center
                                                    translateY = -6;
                                                } else if (distance === 1) {
                                                    size = 52; // mid size neighbors
                                                    translateY = -3;
                                                } else if (distance === 2) {
                                                    size = 46; // small bump for further neighbors
                                                    translateY = -1;
                                                }
                                            }

                                            return (
                                                <div
                                                    key={r.id}
                                                    className="relative group/tooltip flex items-end justify-center"
                                                    onMouseEnter={() => setHoveredReactionIndex(i)}
                                                >
                                                    {/* Tooltip */}
                                                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-black/80 text-white text-[10px] font-bold tracking-wider uppercase px-2 py-1 rounded-full opacity-0 group-hover/tooltip:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                                                        {r.name}
                                                    </div>

                                                    <button
                                                        onClick={(e) => {
                                                            handleLike(e, r.id);
                                                            setHoveredReactionIndex(null);
                                                        }}
                                                        className={cn(
                                                            "rounded-full flex items-center justify-center focus:outline-none transition-all duration-200 ease-out active:scale-90",
                                                            liked && reaction === r.id ? "bg-white/20 ring-2 ring-white/50" : "hover:bg-white/10"
                                                        )}
                                                        style={{
                                                            width: `${size}px`,
                                                            height: `${size}px`,
                                                            transform: `translateY(${translateY}px)`
                                                        }}
                                                        aria-label={r.name}
                                                    >
                                                        {r.image ? (
                                                            <img src={r.image} alt={r.name} className="w-full h-full object-contain p-1 drop-shadow-md transition-transform duration-200" />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center rounded-full text-red-500 transition-transform duration-200">
                                                                <Heart className="w-[65%] h-[65%] fill-current drop-shadow-md" />
                                                            </div>
                                                        )}
                                                    </button>
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>

                                {/* Main Button */}
                                {(() => {
                                    const activeReaction = REACTIONS.find(r => r.id === (liked ? reaction : 'like')) || REACTIONS[0];
                                    const isActive = liked;

                                    return (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={(e) => handleLike(e, liked ? reaction : 'like')}
                                            className={cn(
                                                "w-full h-9 gap-2 text-zinc-400 hover:text-red-400 transition-all active:scale-95",
                                                isActive ? `${activeReaction.color} ${activeReaction.bg}` : "hover:bg-white/5"
                                            )}
                                        >
                                            {isActive && reaction !== 'like' ? (
                                                <img
                                                    key={`reaction-${reaction}`}
                                                    src={`/reactions/${reaction}.png`}
                                                    alt={reaction}
                                                    className="h-5 w-5 transition-transform group-hover/reaction:scale-110 object-contain drop-shadow-sm animate-in zoom-in duration-300"
                                                />
                                            ) : (
                                                <Heart
                                                    key={`reaction-${isActive}`}
                                                    className={cn("h-4 w-4 transition-colors", isActive && "fill-current animate-in zoom-in duration-300")}
                                                />
                                            )}
                                            <span className="font-sans text-sm font-medium">
                                                {isActive ? activeReaction.name : "Like"}
                                            </span>
                                        </Button>
                                    )
                                })()}
                            </div>

                            {/* Comment Button - Conditional Rendering based on View Mode */}
                            {isDetailedView ? (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={onCommentClick}
                                    className="flex-1 h-9 gap-2 text-zinc-400 hover:text-blue-400 hover:bg-blue-500/10 transition-all group/btn"
                                >
                                    <MessageSquare className="h-4 w-4" />
                                    <span className="font-sans text-sm font-medium">
                                        Comment
                                    </span>
                                </Button>
                            ) : (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={(e) => { e.stopPropagation(); setShowDetailDialog(true); }}
                                    className="flex-1 h-9 gap-2 text-zinc-400 hover:text-blue-400 hover:bg-blue-500/10 transition-all group/btn"
                                >
                                    <MessageSquare className="h-4 w-4" />
                                    <span className="font-sans text-sm font-medium">
                                        Comment
                                    </span>
                                </Button>
                            )}

                            {!postedBy && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={(e) => { e.stopPropagation(); setShowShareDialog(true); }}
                                    className="flex-1 h-9 gap-2 text-zinc-400 hover:text-amber-400 hover:bg-amber-500/10 transition-all group/btn"
                                >
                                    <Share2 className="h-4 w-4 bg-transparent" />
                                    <span className="sm:inline font-sans text-sm font-medium">Share</span>
                                </Button>
                            )}
                        </div>
                    </div>
                )}

                {/* Decorative Corner */}
                <div className="absolute top-0 right-0 p-2 pointer-events-none">
                    <div className="w-2 h-2 border-t border-r border-primary/30" />
                </div>
                <div className="absolute bottom-0 left-0 p-2 pointer-events-none">
                    <div className="w-2 h-2 border-b border-l border-primary/30" />
                </div>
            </GamerCard >

            {/* Interaction Dialogs */}
            {
                isInteractive && (
                    <>
                        <SharePostDialog
                            open={showShareDialog}
                            onOpenChange={setShowShareDialog}
                            postToShare={sharedPost ? {
                                id: sharedPost.id,
                                content: sharedPost.content,
                                author: {
                                    ...sharedPost.author,
                                    name: sharedPost.author.characterName?.trim() || sharedPost.author.name || sharedPost.author.pz_username || sharedPost.author.username || "Unknown",
                                    username: sharedPost.author.username,
                                    avatarUrl: sharedPost.author.avatar_url || sharedPost.author.avatarUrl,
                                    equippedBorder: sharedPost.author.equippedBorder
                                },
                                images: sharedPost.images,
                                type: sharedPost.type,
                                data: sharedPost.data,
                                createdAt: sharedPost.created_at || sharedPost.createdAt
                            } : {
                                id,
                                author,
                                content,
                                timestamp,
                                stats: { likes: likeCount, comments: stats.comments },
                                sharedPost,
                                images,
                                type: props.type,
                                data: props.data,
                                createdAt: createdAt || props.createdAt
                            }}
                            currentUser={currentUser}
                        />

                        <PostDetailDialog
                            open={showDetailDialog}
                            onOpenChange={setShowDetailDialog}
                            post={{
                                ...props,
                                userHasLiked: liked,
                                userReaction: reaction,
                                reactions: localReactions,
                                stats: { ...props.stats, likes: likeCount },
                                createdAt: createdAt || props.createdAt
                            }}
                            currentUser={currentUser}
                        />

                        <ReactionSummaryDialog
                            open={showReactionSummaryDialog}
                            onOpenChange={setShowReactionSummaryDialog}
                            reactions={localReactions}
                        />
                    </>
                )
            }
        </>
    )
}
