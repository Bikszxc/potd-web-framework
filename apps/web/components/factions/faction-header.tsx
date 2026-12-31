"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Users, Crown, Camera } from "lucide-react"
import { FactionDetails } from "@/types/factions"
import { FactionUploadDialog } from "./faction-upload-dialog"
import Image from "next/image"

interface FactionHeaderProps {
    faction: FactionDetails
    userRole: 'owner' | 'moderator' | 'member' | null
}

export function FactionHeader({ faction, userRole }: FactionHeaderProps) {
    const [uploadType, setUploadType] = useState<'avatar' | 'cover' | null>(null)
    const canEdit = userRole === 'owner' || userRole === 'moderator'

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
                {faction.cover_url ? (
                    <Image
                        src={faction.cover_url}
                        alt="Faction Cover"
                        fill
                        className="object-cover"
                        priority
                    />
                ) : (
                    <>
                        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent z-10" />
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
            {canEdit && (
                <div className="absolute top-4 right-4 z-30 opacity-0 group-hover/header:opacity-100 transition-opacity">
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setUploadType('cover')}
                        className="bg-black/50 hover:bg-black/70 text-white border border-white/10 backdrop-blur-md"
                    >
                        <Camera className="mr-2 h-4 w-4" />
                        Edit Cover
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
                        <div className="absolute -inset-0.5 bg-gradient-to-br from-primary to-indigo-600 rounded-2xl blur opacity-30 group-hover/avatar:opacity-75 transition duration-1000 group-hover/avatar:duration-200"></div>
                        <Avatar className="relative h-32 w-32 border-4 border-background/80 shadow-2xl rounded-2xl ring-2 ring-white/10">
                            <AvatarImage src={faction.image_url || undefined} className="object-cover" />
                            <AvatarFallback className="text-3xl font-black bg-zinc-800 text-zinc-400">
                                {faction.tag?.[0] || faction.name[0]}
                            </AvatarFallback>

                            {/* Edit Avatar Overlay */}
                            {canEdit && (
                                <div
                                    onClick={() => setUploadType('avatar')}
                                    className="absolute inset-0 rounded-2xl bg-black/60 opacity-0 group-hover/avatar:opacity-100 flex items-center justify-center transition-opacity cursor-pointer z-20"
                                >
                                    <Camera className="h-8 w-8 text-white/80" />
                                </div>
                            )}
                        </Avatar>
                    </motion.div>

                    {/* Identity Info */}
                    <div className="flex-1 space-y-2 mb-2">
                        <motion.div
                            initial={{ x: -20, opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            transition={{ delay: 0.4 }}
                            className="flex flex-wrap items-center gap-3"
                        >
                            <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white drop-shadow-lg uppercase">
                                {faction.name}
                            </h1>
                        </motion.div>

                        <motion.div
                            initial={{ x: -20, opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            transition={{ delay: 0.5 }}
                            className="flex flex-wrap items-center gap-3 text-zinc-400 text-sm font-medium"
                        >
                            {faction.tag && (
                                <Badge variant="outline" className="font-mono text-yellow-400 border-yellow-500/50 bg-yellow-500/10 px-3 py-1 text-sm tracking-wider uppercase backdrop-blur-md shadow-[0_0_10px_rgba(234,179,8,0.1)] hover:bg-yellow-500/20 transition-all rounded-full">
                                    [{faction.tag}]
                                </Badge>
                            )}

                            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/50 border border-white/5 backdrop-blur-sm shadow-sm transition-all hover:bg-secondary/70">
                                <Users className="h-3.5 w-3.5 text-blue-400" />
                                <span className="text-zinc-300 font-mono">{faction.member_count} Operatives</span>
                            </span>

                            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/50 border border-white/5 backdrop-blur-sm shadow-sm transition-all hover:bg-secondary/70">
                                <Crown className="h-3.5 w-3.5 text-amber-500" />
                                <span className="text-zinc-300 font-mono">{faction.owner_username}</span>
                            </span>
                        </motion.div>
                    </div>
                </div>
            </div>

            {/* Upload Dialog */}
            {uploadType && (
                <FactionUploadDialog
                    isOpen={!!uploadType}
                    onClose={() => setUploadType(null)}
                    factionId={faction.id}
                    type={uploadType}
                    aspect={uploadType === 'avatar' ? 1 : 16 / 5}
                    title={uploadType === 'avatar' ? 'Update Faction Insignia' : 'Update Cover Image'}
                />
            )}
        </div>
    )
}
