'use client'

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ProfileAvatar } from "@/components/profile/profile-avatar"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Button } from "@/components/ui/button"
import { Heart, X } from "lucide-react"
import Link from "next/link"

const REACTION_CONFIG: Record<string, { name: string, icon?: React.ReactNode, image?: string, color: string }> = {
    'like': { name: 'Like', icon: <Heart className="h-4 w-4 fill-red-500 text-red-500" />, color: 'text-red-400' },
    'haha': { name: 'Haha', image: '/reactions/haha.png', color: 'text-pink-400' },
    'sad': { name: 'Sad', image: '/reactions/sad.png', color: 'text-blue-400' },
    'wow': { name: 'Wow', image: '/reactions/wow.png', color: 'text-yellow-200' },
    'skull': { name: 'Skull', image: '/reactions/skull.png', color: 'text-white' },
    'angry': { name: 'Angry', image: '/reactions/angry.png', color: 'text-red-600' },
}

interface ReactionSummaryDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    reactions: any[]
}

export function ReactionSummaryDialog({ open, onOpenChange, reactions }: ReactionSummaryDialogProps) {
    if (!reactions || reactions.length === 0) return null;

    // Filter unique users per reaction type (just in case)
    // Though usually one user has one reaction per post. 
    // We'll trust the localReactions array structure.

    const reactionCounts = reactions.reduce<Record<string, number>>((acc, curr) => {
        const type = String(curr?.reaction_type || 'like');
        acc[type] = (acc[type] || 0) + 1;
        return acc;
    }, {});

    // Only keep reaction types that have count > 0, sort by count descending
    const availableTypes = Object.entries(reactionCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([type]) => type);

    const renderReactionIcon = (type: string, className = "h-4 w-4") => {
        const config = REACTION_CONFIG[type] || REACTION_CONFIG['like'];
        if (config.image) {
            return <img src={config.image} alt={config.name} className={`${className} object-contain`} />
        }
        return config.icon || <Heart className={`${className} fill-red-500 text-red-500`} />;
    }

    const renderUserRow = (reaction: any) => {
        const userObj = Array.isArray(reaction.user) ? reaction.user[0] : reaction.user;
        if (!userObj) return null;

        const name = userObj.characterName || userObj.name || userObj.username || "Unknown";
        const username = userObj.pz_username || userObj.username;
        const fallback = (name[0] || "?").toUpperCase();
        const routingId = userObj.pz_username || userObj.username?.replace('@', '') || "";
        const avatarUrl = userObj.avatar_url || userObj.avatarUrl;

        return (
            <div key={userObj.id || username} className="flex items-center justify-between py-4 px-3">
                <Link href={`/${routingId}`} className="flex items-center gap-4 group/user min-w-0" onClick={() => onOpenChange(false)}>
                    <div className="relative shrink-0">
                        <ProfileAvatar
                            src={avatarUrl}
                            fallback={fallback}
                            border={userObj.equippedBorder}
                            className="h-12 w-12 transition-all cursor-pointer"
                        />
                        {/* Reaction Badge on Avatar */}
                        <div className="absolute -bottom-1 -right-1 bg-zinc-900 rounded-full border border-background p-0.5 shadow-sm z-20 w-6 h-6 flex items-center justify-center">

                            {reaction.reaction_type === 'like' || !REACTION_CONFIG[reaction.reaction_type]?.image ? (
                                renderReactionIcon(reaction.reaction_type, "h-4 w-4")
                            ) : (
                                renderReactionIcon(reaction.reaction_type, "h-6 w-6 object-contain scale-[1.3]")
                            )}


                        </div>
                    </div>

                    <div className="flex flex-col min-w-0 gap-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="font-bold text-base text-zinc-100 group-hover/user:text-primary transition-colors truncate">
                                {name}
                            </span>

                            {userObj.faction && (
                                <div className="px-1.5 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-[9px] text-primary font-mono uppercase tracking-wider shrink-0">
                                    {userObj.faction}
                                </div>
                            )}

                            {userObj.rank && (
                                <div
                                    className="px-1.5 py-0.5 rounded-full border text-[9px] font-mono uppercase tracking-wider bg-opacity-10 shrink-0"
                                    style={{
                                        borderColor: (userObj.rank.rank_color || '#fed405') + '50',
                                        backgroundColor: (userObj.rank.rank_color || '#fed405') + '10',
                                        color: userObj.rank.rank_color || '#fed405',
                                    }}
                                >
                                    {userObj.rank.name}
                                </div>
                            )}

                            {userObj.isAdmin && (
                                <div className="px-2 py-0.5 rounded-full bg-red-950/80 border border-red-500/30 text-[10px] text-red-400 font-mono uppercase tracking-wider font-bold shrink-0">
                                    Admin
                                </div>
                            )}
                        </div>

                        <div className="flex items-center gap-1.5">
                            <span className="text-sm text-zinc-500 font-mono">
                                @{username}
                            </span>
                        </div>
                    </div>
                </Link>
            </div>
        )
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent showCloseButton={false} className="sm:max-w-[600px] sm:min-w-[600px] h-[75vh] border-white/10 bg-[#0f172a] p-0 flex flex-col gap-0 overflow-hidden shadow-2xl">
                <div className="absolute inset-0 opacity-[0.05] pointer-events-none"
                    style={{ backgroundImage: `linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)`, backgroundSize: '32px 32px' }}
                />

                <DialogHeader className="relative z-10 p-4 border-b border-white/5 bg-white/[0.02] flex flex-row items-center justify-between shrink-0">
                    <DialogTitle className="text-sm font-mono uppercase tracking-widest text-zinc-200">
                        Reactions
                    </DialogTitle>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-zinc-500 hover:text-white rounded-full"
                        onClick={() => onOpenChange(false)}
                    >
                        <X className="h-4 w-4" />
                        <span className="sr-only">Close</span>
                    </Button>
                </DialogHeader>

                <div className="relative z-10 flex flex-col flex-1 min-h-0 bg-[#0f172a]/50 backdrop-blur-sm">
                    <Tabs defaultValue="all" className="w-full flex flex-col h-full overflow-hidden p-2">
                        <div className="px-4 border-b border-white/5 shrink-0 overflow-x-auto no-scrollbar">
                            <TabsList className="bg-transparent p-0 h-14 w-full border-b border-transparent flex">
                                <TabsTrigger
                                    value="all"
                                    className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-primary data-[state=active]:text-zinc-100 border-b-2 border-transparent rounded-none px-2 pb-4 text-base font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/5 transition-colors flex flex-1 items-center justify-center gap-2 h-full"
                                >
                                    All<span className="text-zinc-500 ml-[-2px]">•</span> {reactions.length}
                                </TabsTrigger>

                                {availableTypes.map(type => (
                                    <TabsTrigger
                                        key={type}
                                        value={type}
                                        className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-primary data-[state=active]:text-zinc-100 border-b-2 border-transparent rounded-none px-2 pb-4 text-base font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/5 transition-colors flex flex-1 items-center justify-center gap-2 h-full"
                                    >
                                        <div className="flex items-center gap-2 pb-0.5">
                                            {renderReactionIcon(type, "w-5 h-5")}
                                            <span><span className="text-zinc-500 ml-[-2px]">•</span> {reactionCounts[type]}</span>
                                        </div>
                                    </TabsTrigger>
                                ))}
                            </TabsList>
                        </div>

                        <ScrollArea className="flex-1 px-4 overflow-y-auto min-h-0">
                            <TabsContent value="all" className="m-0 mt-2 mb-4 focus-visible:ring-0 focus-visible:outline-none divide-y divide-white/5">
                                {reactions.map((r, i) => renderUserRow({ ...r, id: i }))}
                            </TabsContent>

                            {availableTypes.map(type => (
                                <TabsContent key={type} value={type} className="m-0 mt-2 mb-4 focus-visible:ring-0 focus-visible:outline-none divide-y divide-white/5">
                                    {reactions.filter(r => r.reaction_type === type).map((r, i) => renderUserRow({ ...r, id: i }))}
                                </TabsContent>
                            ))}
                        </ScrollArea>
                    </Tabs>
                </div>
            </DialogContent>
        </Dialog>
    )
}
