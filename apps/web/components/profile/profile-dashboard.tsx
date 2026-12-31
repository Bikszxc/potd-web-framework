"use client"

import { useState, useEffect, useRef, useLayoutEffect } from "react"
import { createClient } from "@/utils/supabase/client"
import Image from "next/image"
import { BioEditor } from "@/components/profile/bio-editor"
import { SocialIcon as SocialMediaIcon } from "@/components/profile/social-icon"
import { EditDetailsDialog } from "@/components/profile/edit-details-dialog"
import { ProfileHeaderUi } from "@/components/profile/profile-header-ui"
import { GamerCard, GamerHeader, GamerStatBlock, GamerProgressBar, GamerBadge } from "@/components/ui/gamer-ui"
import { CreatePostCard } from "@/components/profile/create-post-card"
import { ProfileScrollHeader } from "@/components/profile/profile-scroll-header"
import { ProfileNav } from "@/components/profile/profile-nav"
import { motion } from "framer-motion"
import { cn } from "@/lib/utils"
import {
    Skull,
    Crosshair,
    Zap,
    Brain,
    Clock,
    Swords,
    User as UserIcon,
    Coins,
    Star,
    Footprints,
    ChevronDown
} from "lucide-react"

interface ProfileDashboardProps {
    initialStats: any
    profile: any
    isOwner: boolean
    isAdmin?: boolean
    tab: string
    feedSlot: React.ReactNode
    listingsSlot: React.ReactNode
    graveyardSlot: React.ReactNode
    mediaSlot: React.ReactNode
    notFoundSlot?: React.ReactNode
}

function getSocialUrl(platform: string, handle: string): string | null {
    const cleanHandle = handle.trim()
    switch (platform) {
        case 'twitter': return `https://twitter.com/${cleanHandle.replace(/^@/, '')}`
        case 'twitch': return `https://twitch.tv/${cleanHandle}`
        case 'youtube': return `https://youtube.com/@${cleanHandle.replace(/^@/, '')}`
        case 'github': return `https://github.com/${cleanHandle}`
        case 'facebook': return `https://facebook.com/${cleanHandle}`
        case 'instagram': return `https://instagram.com/${cleanHandle.replace(/^@/, '')}`
        case 'tiktok': return `https://tiktok.com/@${cleanHandle.replace(/^@/, '')}`
        default: return null
    }
}

export function ProfileDashboard({
    initialStats,
    profile,
    isOwner,
    isAdmin,
    tab,
    feedSlot,
    listingsSlot,
    graveyardSlot,
    mediaSlot,
    notFoundSlot
}: ProfileDashboardProps) {

    const [stats, setStats] = useState(initialStats)
    const [isZombiesExpanded, setIsZombiesExpanded] = useState(false)
    const supabase = createClient()

    // Sticky Sidebar Logic
    const sidebarRef = useRef<HTMLDivElement>(null)
    const [stickyStyle, setStickyStyle] = useState<React.CSSProperties>({})

    useLayoutEffect(() => {
        const updateSticky = () => {
            if (!sidebarRef.current) return
            const sidebarHeight = sidebarRef.current.offsetHeight
            const viewportHeight = window.innerHeight
            const viewportWidth = window.innerWidth

            // Disable sticky on mobile (screens smaller than 'lg' / 1024px)
            if (viewportWidth < 1024) {
                setStickyStyle({})
                return
            }

            // Magic Formula:
            // If short: Stick to Top (6rem)
            // If tall: Stick to "Bottom" (by setting Top to negative offset)
            // top = min(HEADER_OFFSET, VIEWPORT - CONTENT - BUMPER)

            const HEADER_OFFSET = 96 // 6rem = 96px
            const BOTTOM_BUMPER = 16 // 1rem = 16px

            const calculatedTop = Math.min(
                HEADER_OFFSET,
                viewportHeight - sidebarHeight - BOTTOM_BUMPER
            )

            setStickyStyle({
                position: 'sticky',
                top: `${calculatedTop}px`,
                // transition: 'top 0.2s ease-out' // Removed transition to avoid jitter during resize
            })
        }

        const observer = new ResizeObserver(updateSticky)
        if (sidebarRef.current) {
            observer.observe(sidebarRef.current)
        }

        window.addEventListener('resize', updateSticky)

        // Initial sync
        updateSticky()

        return () => {
            observer.disconnect()
            window.removeEventListener('resize', updateSticky)
        }
    }, [])

    // Realtime Stats Listener
    useEffect(() => {
        const channel = supabase.channel('profile-stats-dashboard')
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'player_stats',
                    filter: `username=eq.${initialStats.username}`
                },
                (payload) => {
                    if (payload.new && payload.new.data) {
                        setStats((prev: any) => ({
                            ...prev,
                            ...payload.new.data
                        }))
                    }
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [initialStats.username, supabase])


    // Data Helpers
    const pzUser = profile?.pz_username || stats?.username || "Unknown"
    const discordUser = profile?.username
    const characterName = stats.character?.name?.trim() || pzUser
    const profession = stats.character?.profession || "Unknown"
    const factionName = stats.faction?.name || "Loner"
    const factionTag = stats.faction?.tag

    // Survival Time Calculation
    const totalHours = stats.hours_survived || 0
    const days = Math.floor(totalHours / 24)
    const hours = Math.floor(totalHours % 24)

    // Weapon cleanup
    const rawWeapon = stats.character?.favorite_weapon || ""
    const favWeaponName = rawWeapon.split('[')[0]?.trim() || "None"
    const favWeaponRarity = rawWeapon.match(/\[(.*?)\]/)?.[1] || null

    // Zombie calculations
    const zombies = stats.kills?.zombies || 0;
    const dogzed = stats.kills?.dogzed || 0;
    const zombombs = stats.kills?.zombombs || 0;
    const leaperzed = stats.kills?.leaperzed || 0;
    const zombemics = stats.kills?.zombemics || 0;
    const shamblers = Math.max(0, zombies - (dogzed + zombombs + leaperzed + zombemics));

    // Distance calculation
    const distanceMeters = stats.activity?.distance_travelled || 0;
    const distanceDisplay = distanceMeters > 1000
        ? `${(distanceMeters / 1000).toFixed(2)} km`
        : `${Math.round(distanceMeters)} m`;

    return (
        <div className="min-h-screen text-foreground bg-background relative">
            <div className="fixed inset-0 pointer-events-none opacity-[0.02]" style={{ backgroundImage: "url('/grid-pattern.svg')" }}></div>
            <div className="fixed inset-0 pointer-events-none opacity-[0.03]" style={{ backgroundImage: `linear-gradient(#4f46e5 1px, transparent 1px), linear-gradient(to right, #4f46e5 1px, transparent 1px)`, backgroundSize: '60px 60px' }}></div>

            {/* --- SCROLL HEADER --- */}
            <ProfileScrollHeader
                profile={profile}
                characterName={characterName}
                pzUser={pzUser}
                factionTag={factionTag}
            />

            {/* --- HERO HEADER --- */}
            <ProfileHeaderUi
                profile={profile}
                stats={stats}
                characterName={characterName}
                pzUser={pzUser}
                factionTag={factionTag}
                isOwner={isOwner}
                isAdmin={isAdmin}
            />

            {/* --- MAIN CONTENT --- */}
            <div className="container mx-auto px-4 py-4 lg:py-8 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8">

                {/* LEFT COLUMN: Vitals & Info (4 cols) */}
                <div
                    ref={sidebarRef}
                    className="lg:col-span-4 space-y-4 lg:space-y-6 self-start relative"
                    style={stickyStyle}
                >

                    {/* About Me Card */}
                    <GamerCard delay={0} className="p-4 lg:p-6">
                        <GamerHeader title="Identity" icon={<UserIcon className="h-5 w-5 text-primary" />} subtitle="Personal Data" />
                        <div className="space-y-4">

                            {/* Bio */}
                            <BioEditor initialBio={profile?.bio} isEditable={isOwner} />

                            {/* Favorite Weapon */}
                            {favWeaponName !== "None" && favWeaponName !== "Bare Hands" && favWeaponName !== "Barehands" && (
                                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5 hover:border-yellow-500/30 transition-all group">
                                    <div className="p-2 rounded-lg bg-yellow-500/10 text-yellow-500 group-hover:scale-110 transition-transform">
                                        <Star className="h-5 w-5 fill-yellow-500/20" />
                                    </div>
                                    <div className="flex flex-col">
                                        <span className="text-xs text-muted-foreground uppercase tracking-widest font-bold">Favorite Weapon</span>
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm font-bold text-white">{favWeaponName}</span>
                                            {favWeaponRarity && (
                                                <span className="text-[10px] uppercase tracking-wider font-bold text-yellow-500 border border-yellow-500/20 px-1.5 py-0.5 rounded bg-yellow-500/10">
                                                    {favWeaponRarity}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Social Links Grid */}
                            <div className="grid grid-cols-1 gap-2">
                                {discordUser && (
                                    <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors border border-transparent hover:border-white/5">
                                        <Image src="/icons/socials/discord.svg" alt="Discord" width={20} height={20} className="h-5 w-5 invert opacity-70" />
                                        <span className="text-sm font-mono text-zinc-400">{discordUser}</span>
                                    </div>
                                )}

                                {stats.steam && (
                                    <a href={`https://steamcommunity.com/profiles/${stats.steam.steamid64}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors border border-transparent hover:border-white/5 group">
                                        <Image src="/icons/socials/steam.svg" alt="Steam" width={20} height={20} className="h-5 w-5 invert opacity-70 group-hover:opacity-100" />
                                        <span className="text-sm font-mono text-zinc-400 group-hover:text-white transition-colors">{stats.steam.steam_name}</span>
                                    </a>
                                )}

                                {/* Dynamic Links */}
                                {profile?.socials && Object.entries(profile.socials as Record<string, string>).map(([platform, handle]) => {
                                    if (!handle) return null
                                    const url = getSocialUrl(platform, handle)
                                    if (url) {
                                        return (
                                            <a key={platform} href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors border border-transparent hover:border-white/5 group">
                                                <SocialMediaIcon platform={platform} className="h-5 w-5 invert opacity-70 group-hover:opacity-100" />
                                                <span className="text-sm font-mono text-zinc-400 group-hover:text-white transition-colors">{handle}</span>
                                            </a>
                                        )
                                    }
                                    return null
                                })}
                            </div>

                            {/* Edit Details Dialog */}
                            <EditDetailsDialog isOwner={isOwner} initialSocials={(profile?.socials || {}) as Record<string, string>} initialPronouns={profile?.pronouns || ""} />

                        </div>
                    </GamerCard>

                    {/* Statistics HUD */}
                    <GamerCard delay={1} className="p-4 lg:p-6">
                        <GamerHeader title="Statistics" icon={<Brain className="h-5 w-5 text-primary" />} subtitle="Combat & Activity" />

                        <div className="space-y-4">
                            {/* Zombies Accordion */}
                            <div className="rounded-xl border border-white/5 bg-white/5 overflow-hidden transition-all duration-300 shadow-sm hover:border-white/10">
                                <button
                                    onClick={() => setIsZombiesExpanded(!isZombiesExpanded)}
                                    className="w-full flex items-center justify-between p-4 hover:bg-white/5 transition-colors cursor-pointer group"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="p-2.5 rounded-lg bg-red-500/10 text-red-500 group-hover:scale-110 transition-transform">
                                            <Skull className="h-5 w-5" />
                                        </div>
                                        <div className="flex flex-col text-left">
                                            <span className="text-sm font-bold text-zinc-200">Zombies Eliminated</span>
                                            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">Total Kills</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <span className="text-2xl font-black text-white">{zombies.toLocaleString()}</span>
                                        <div className="p-1 rounded bg-white/5 text-zinc-400 group-hover:bg-white/10 group-hover:text-white transition-colors">
                                            <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", isZombiesExpanded && "rotate-180")} />
                                        </div>
                                    </div>
                                </button>

                                <motion.div
                                    initial={false}
                                    animate={{ height: isZombiesExpanded ? "auto" : 0, opacity: isZombiesExpanded ? 1 : 1 }}
                                    className="overflow-hidden"
                                >
                                    <div className="p-4 pt-1 border-t border-white/5 bg-black/20 space-y-1.5">
                                        <div className="flex justify-between items-center text-sm p-2 rounded hover:bg-white/5 transition-colors">
                                            <span className="text-zinc-400 font-medium tracking-wide">Shamblers</span>
                                            <span className="font-bold text-zinc-200 font-mono text-base">{shamblers.toLocaleString()}</span>
                                        </div>
                                        {dogzed > 0 && (
                                            <div className="flex justify-between items-center text-sm p-2 rounded hover:bg-white/5 transition-colors">
                                                <span className="text-zinc-400 font-medium tracking-wide">Dogzed</span>
                                                <span className="font-bold text-red-400 font-mono text-base">{dogzed.toLocaleString()}</span>
                                            </div>
                                        )}
                                        {zombombs > 0 && (
                                            <div className="flex justify-between items-center text-sm p-2 rounded hover:bg-white/5 transition-colors">
                                                <span className="text-zinc-400 font-medium tracking-wide">Zombombs</span>
                                                <span className="font-bold text-orange-400 font-mono text-base">{zombombs.toLocaleString()}</span>
                                            </div>
                                        )}
                                        {leaperzed > 0 && (
                                            <div className="flex justify-between items-center text-sm p-2 rounded hover:bg-white/5 transition-colors">
                                                <span className="text-zinc-400 font-medium tracking-wide">Leaperzed</span>
                                                <span className="font-bold text-yellow-500 font-mono text-base">{leaperzed.toLocaleString()}</span>
                                            </div>
                                        )}
                                        {zombemics > 0 && (
                                            <div className="flex justify-between items-center text-sm p-2 rounded hover:bg-white/5 transition-colors">
                                                <span className="text-zinc-400 font-medium tracking-wide">Zombemics</span>
                                                <span className="font-bold text-purple-400 font-mono text-base">{zombemics.toLocaleString()}</span>
                                            </div>
                                        )}
                                    </div>
                                </motion.div>
                            </div>

                            {/* 3 Column Grid */}
                            <div className="grid grid-cols-3 gap-2 lg:gap-3">
                                {/* Bandits */}
                                <div className="flex flex-col items-center justify-center p-3 lg:p-4 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 hover:border-white/10 transition-all group overflow-hidden relative">
                                    <div className="absolute inset-0 bg-gradient-to-t from-orange-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                    <Crosshair className="h-6 w-6 text-orange-500 mb-2 opacity-80 group-hover:opacity-100 group-hover:scale-110 group-hover:rotate-12 transition-all relative z-10" />
                                    <span className="text-base xl:text-lg font-black text-white relative z-10">{stats.kills?.bandits || 0}</span>
                                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mt-1 relative z-10">Bandits</span>
                                </div>

                                {/* Survival Time */}
                                <div className="flex flex-col items-center justify-center p-3 lg:p-4 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 hover:border-white/10 transition-all group overflow-hidden relative">
                                    <div className="absolute inset-0 bg-gradient-to-t from-green-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                    <Clock className="h-6 w-6 text-green-500 mb-2 opacity-80 group-hover:opacity-100 group-hover:scale-110 group-hover:-rotate-12 transition-all relative z-10" />
                                    <span className="text-base xl:text-lg font-black text-white relative z-10 font-mono whitespace-nowrap">{days}d {hours}h</span>
                                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mt-1 relative z-10">Survival</span>
                                </div>

                                {/* Distance */}
                                <div className="flex flex-col items-center justify-center p-3 lg:p-4 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 hover:border-white/10 transition-all group overflow-hidden relative">
                                    <div className="absolute inset-0 bg-gradient-to-t from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                    <Footprints className="h-6 w-6 text-blue-500 mb-2 opacity-80 group-hover:opacity-100 group-hover:scale-110 group-hover:translate-y-[-2px] transition-all relative z-10" />
                                    <span className="text-base xl:text-lg font-black text-white relative z-10 font-mono whitespace-nowrap">{distanceDisplay}</span>
                                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mt-1 relative z-10">Distance</span>
                                </div>
                            </div>

                            <div className="rounded-xl p-4 border border-white/5 bg-white/5 overflow-hidden transition-all duration-300 shadow-sm hover:border-white/10">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-4">
                                        <div className="p-2.5 rounded-lg bg-yellow-500/10 text-yellow-500 group-hover:scale-110 transition-transform">
                                            <Coins className="h-5 w-5" />
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-sm font-bold text-zinc-100">Wallet Balance</span>
                                            <span className="text-[10px] uppercase tracking-wider text-yellow-500/80 font-mono">Total Credits</span>
                                        </div>
                                    </div>
                                    <div className="text-2xl font-black text-white font-mono">
                                        ${stats.economy?.total?.toLocaleString() || 0}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </GamerCard>

                    {/* Traits Module */}
                    <GamerCard delay={4} className="p-4 lg:p-6">
                        <GamerHeader title="DNA Profile" icon={<Brain className="h-5 w-5 text-primary" />} subtitle="Active Traits" />
                        <div className="flex flex-wrap gap-2">
                            {stats.traits && stats.traits.length > 0 ? (
                                stats.traits.map((trait: any, i: number) => (
                                    <GamerBadge
                                        key={i}
                                        variant={trait.cost < 0 ? "negative" : "positive"}
                                        className="cursor-help"
                                    >
                                        {trait.name}
                                    </GamerBadge>
                                ))
                            ) : (
                                <span className="text-sm text-muted-foreground italic font-mono">No active traits detected.</span>
                            )}
                        </div>
                    </GamerCard>

                    {/* Skills Matrix */}
                    <GamerCard delay={5} className="p-4 lg:p-6">
                        <GamerHeader title="Proficiency" icon={<Zap className="h-5 w-5 text-primary" />} subtitle="Skill Matrix" />
                        <div className="space-y-5">
                            {stats.skills && stats.skills.length > 0 ? (
                                stats.skills.sort((a: any, b: any) => b.level - a.level).map((skill: any) => (
                                    <GamerProgressBar
                                        key={skill.id}
                                        label={skill.name}
                                        value={skill.level}
                                        max={10}
                                    // Color coding based on level/skill type could be added here
                                    />
                                ))
                            ) : (
                                <div className="text-center py-4 text-muted-foreground text-sm font-mono">
                                    No skill data available.
                                </div>
                            )}
                        </div>
                    </GamerCard>

                </div>



                {/* RIGHT COLUMN: Broadcasts & Journal (8 cols) */}
                <div className="lg:col-span-8 space-y-4 lg:space-y-6">

                    {/* Profile Navigation */}
                    {!notFoundSlot && <ProfileNav />}

                    {notFoundSlot ? (
                        <div className="min-h-[600px] flex items-center justify-center">
                            {notFoundSlot}
                        </div>
                    ) : (
                        <>
                            {tab === "posts" && (
                                <div className="min-h-[500px]">
                                    <div className="space-y-4">
                                        {/* Create Post Widget (Owner Only) */}
                                        {isOwner && (
                                            <CreatePostCard author={{
                                                id: profile?.id,
                                                name: characterName,
                                                avatarUrl: profile?.avatar_url || "",
                                                fallback: pzUser.slice(0, 2).toUpperCase(),
                                                equippedBorder: profile?.equipped_border ? (Array.isArray(profile.equipped_border) ? profile.equipped_border[0] : profile.equipped_border) : null
                                            }} />
                                        )}

                                        {/* Real Profile Feed Slot */}
                                        {feedSlot}
                                    </div>
                                </div>
                            )}

                            {tab === "listings" && listingsSlot}
                            {tab === "graveyard" && graveyardSlot}
                            {tab === "medias" && mediaSlot}
                        </>
                    )}

                </div >
            </div >
        </div >
    )
}
