"use client"

import Image from "next/image"
import { motion } from "framer-motion"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { User as UserIcon, Camera } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useState } from "react"
import { ProfileCustomizationDialog } from "@/components/profile/profile-customizer/profile-customization-dialog"
import { ProfileAvatar } from "@/components/profile/profile-avatar"

interface ProfileHeaderUiProps {
    profile: any
    stats: any
    characterName: string
    pzUser: string
    factionTag?: string
    isOwner: boolean
    isAdmin?: boolean
}

export function ProfileHeaderUi({ profile, stats, characterName, pzUser, factionTag, isOwner, isAdmin }: ProfileHeaderUiProps) {
    const [showCustomizer, setShowCustomizer] = useState(false)

    //console.log("[ProfileHeaderUi] Rendering. Stats Rank:", stats?.rank, "Profile Rank:", profile?.rank)

    return (
        <div className="relative h-80 w-full overflow-hidden border-b border-border/40 bg-zinc-950 group/header">
            {/* Dynamic Background with Parallax-like effect */}
            <motion.div
                initial={{ scale: 1.1, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="absolute inset-0 z-0"
            >
                {/* Cover Image */}
                {profile?.equipped_banner ? (
                    <div className="absolute inset-0 z-0">
                        {/* We can use DecorationRenderer if imported, or just an Image if it's simple. 
                            But banners are usually MP items. Let's just use Image for asset_url.
                            Wait, profile.equipped_banner is an Item object. 
                         */}
                        <Image
                            src={profile.equipped_banner.asset_url}
                            alt="Equipped Banner"
                            fill
                            className="object-cover"
                            priority
                        />
                    </div>
                ) : profile?.cover_url ? (
                    <Image
                        src={profile.cover_url}
                        alt="Cover"
                        fill
                        className="object-cover"
                        priority
                    />
                ) : (
                    <>
                        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent z-10" />
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-900/20 via-background/0 to-background/0 z-0" />
                        {/* Abstract Tech Patterns */}
                        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: "url('/grid-pattern.svg')" }}></div>

                        {/* Animated Grid Overlay */}
                        <div
                            className="absolute inset-0 opacity-[0.05]"
                            style={{
                                backgroundImage: `linear-gradient(to right, #4f46e5 1px, transparent 1px), linear-gradient(to bottom, #4f46e5 1px, transparent 1px)`,
                                backgroundSize: '40px 40px'
                            }}
                        />
                    </>
                )}

                {/* Gradient Overlay for text readability even with cover image */}
                <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-transparent z-10" />
            </motion.div>

            {/* Edit Cover Button */}
            {isOwner && (
                <div className="absolute top-4 right-4 z-30 opacity-0 group-hover/header:opacity-100 transition-opacity">
                    <Button
                        variant="secondary"
                        size="sm"
                        className="bg-black/50 hover:bg-black/70 text-white border border-white/10 backdrop-blur-md"
                        onClick={() => setShowCustomizer(true)}
                    >
                        <Camera className="mr-2 h-4 w-4" />
                        Customize Profile
                    </Button>
                </div>
            )}

            <div className="container mx-auto px-4 h-full flex flex-col justify-end pb-8 relative z-20">
                <div className="flex flex-col md:flex-row md:items-end gap-6">
                    {/* Avatar with Glitch/Entrance Effect */}
                    <motion.div
                        initial={{ y: 50, opacity: 0, scale: 0.9 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        transition={{ type: "spring", stiffness: 200, damping: 20, delay: 0.2 }}
                        className="relative group/avatar"
                    >
                        <div className="absolute -inset-0.5 bg-gradient-to-br from-primary to-indigo-600 rounded-2xl blur opacity-30 group-hover/avatar:opacity-75 transition duration-1000 group-hover/avatar:duration-200 rounded-full"></div>
                        <div className="relative h-32 w-32 shadow-2xl rounded-full">
                            <ProfileAvatar
                                src={profile?.avatar_url}
                                fallback={characterName?.[0]}
                                border={profile?.equipped_border}
                                className="w-full h-full text-4xl"
                                animateOnHover={false}
                            />

                            {/* Edit Avatar Overlay */}
                            {isOwner && (
                                <div
                                    className="absolute inset-0 bg-black/60 opacity-0 group-hover/avatar:opacity-100 flex items-center justify-center transition-opacity cursor-pointer z-20 rounded-full"
                                    onClick={() => setShowCustomizer(true)}
                                >
                                    <Camera className="h-8 w-8 text-white/80" />
                                </div>
                            )}
                        </div>
                    </motion.div>

                    {/* Identity Info with Staggered Text */}
                    <div className="flex-1 space-y-2 mb-2">
                        <motion.div
                            initial={{ x: -20, opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            transition={{ delay: 0.4 }}
                            className="flex flex-wrap items-center gap-3"
                        >
                            <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white drop-shadow-lg">
                                {characterName?.trim() || pzUser}
                            </h1>
                        </motion.div>

                        <motion.div
                            initial={{ x: -20, opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            transition={{ delay: 0.5 }}
                            className="flex flex-wrap items-center gap-3 text-zinc-400 text-sm font-medium"
                        >
                            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/50 border border-white/5 backdrop-blur-sm shadow-sm transition-all hover:bg-secondary/70">
                                <UserIcon className="h-3.5 w-3.5 text-primary" />
                                <span className="text-zinc-300 font-mono">@{pzUser}</span>
                            </span>

                            {/* Rank Badge */}
                            {(stats?.rank || profile?.rank) && (
                                <Badge
                                    variant="outline"
                                    className="font-mono border px-3 py-1 text-sm tracking-wider uppercase backdrop-blur-md shadow-sm transition-all rounded-full"
                                    style={{
                                        borderColor: (stats?.rank?.rank_color || profile?.rank?.rank_color || '#fed405') + '50',
                                        backgroundColor: (stats?.rank?.rank_color || profile?.rank?.rank_color || '#fed405') + '10',
                                        color: stats?.rank?.rank_color || profile?.rank?.rank_color || '#fed405',
                                        boxShadow: `0 0 10px ${(stats?.rank?.rank_color || profile?.rank?.rank_color || '#fed405')}20`
                                    }}
                                >
                                    {stats?.rank?.name || profile?.rank?.name}
                                </Badge>
                            )}

                            {factionTag && (
                                <Badge variant="outline" className="font-mono text-yellow-400 border-yellow-500/50 bg-yellow-500/10 px-3 py-1 text-sm tracking-wider uppercase backdrop-blur-md shadow-[0_0_10px_rgba(234,179,8,0.1)] hover:bg-yellow-500/20 transition-all rounded-full">
                                    {factionTag}
                                </Badge>
                            )}

                            {isAdmin && (
                                <span className="flex items-center justify-center px-3 py-1 rounded-full bg-red-950/80 border border-red-500/30 text-red-400 font-mono tracking-wider font-bold shadow-sm transition-all hover:bg-red-900/80 uppercase">
                                    Admin
                                </span>
                            )}

                            {profile?.pronouns && (
                                <span className="flex items-center justify-center px-3 py-1 rounded-full bg-secondary/50 border border-white/5 backdrop-blur-sm text-zinc-300 shadow-sm transition-all hover:bg-secondary/70">
                                    {profile.pronouns}
                                </span>
                            )}
                        </motion.div>
                    </div>
                </div>
            </div>

            {/* Customization Dialog */}
            {
                isOwner && (
                    <ProfileCustomizationDialog
                        isOpen={showCustomizer}
                        onClose={() => setShowCustomizer(false)}
                        profile={profile}
                        stats={stats}
                        isAdmin={isAdmin}
                    />
                )
            }
        </div >
    )
}

