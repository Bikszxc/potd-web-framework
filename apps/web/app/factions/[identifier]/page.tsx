import { createClient } from "@/utils/supabase/server"
import { notFound } from "next/navigation"
import { FactionFeed } from "@/components/factions/faction-feed"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { CreatePostCard } from "@/components/profile/create-post-card"
import { getPosts } from "@/app/actions/post-actions"
import { FactionMember, FactionDetails } from "@/types/factions"
import { FactionHeader } from "@/components/factions/faction-header"
import { FactionMemberRow } from "@/components/factions/faction-member-row"
import { FactionNav } from "@/components/factions/faction-nav"
import { FactionSidebar } from "@/components/factions/faction-sidebar"

interface PageProps {
    params: Promise<{ identifier: string }>
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export default async function FactionDetailsPage({ params, searchParams }: PageProps) {
    const { identifier } = await params
    const resolvedSearchParams = await searchParams
    const currentTab = (resolvedSearchParams.tab as string) || "feed"

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    // 1. Fetch Faction Details
    const { data: factionData, error } = await supabase.rpc("get_faction_by_identifier", {
        identifier: identifier
    })

    if (error || !factionData || factionData.length === 0) {
        notFound()
    }
    const faction: FactionDetails = factionData[0]

    // 2. Fetch Members
    const { data: members } = await supabase.rpc("get_faction_members", {
        faction_name_param: faction.name
    })

    // 3. Fetch Posts
    const initialPosts = await getPosts(null, 1, 6, 'all', faction.id)

    // 4. Fetch Stats (Leaderboard Position)
    // Fetch Active Season
    const { data: activeSeason } = await supabase
        .from('seasons')
        .select('*')
        .eq('is_active', true)
        .single()

    // Fetch All Time Stats (Legacy)
    const { data: allTimeRanking } = await supabase.rpc('get_top_factions', {
        season_id_param: null,
        limit_count: 100
    })

    // Fetch Season Stats
    let seasonRanking = null
    if (activeSeason) {
        const { data: seasonData } = await supabase.rpc('get_top_factions', {
            season_id_param: activeSeason.id,
            limit_count: 100
        })
        seasonRanking = seasonData
    }

    // Find Logic
    const allTimeEntry = allTimeRanking?.find((f: any) => f.faction_name === faction.name)
    const seasonEntry = seasonRanking?.find((f: any) => f.faction_name === faction.name)

    const allTimeStats = allTimeEntry ? {
        rank: allTimeEntry.rank,
        score: allTimeEntry.total_score,
        zombieKills: allTimeEntry.total_zombie_kills,
        banditKills: allTimeEntry.total_bandit_kills,
        economy: allTimeEntry.total_economy_earned,
        survivalHours: allTimeEntry.total_survival_hours
    } : {
        rank: 0,
        score: 0,
        zombieKills: 0,
        banditKills: 0,
        economy: 0,
        survivalHours: 0
    } // If not in top 100, might be 0 or unknown. Assuming 0 for display safely if not found.

    const seasonStats = activeSeason ? {
        name: activeSeason.name,
        rank: seasonEntry?.rank || 0,
        score: seasonEntry?.total_score || 0,
        zombieKills: seasonEntry?.total_zombie_kills || 0,
        banditKills: seasonEntry?.total_bandit_kills || 0,
        economy: seasonEntry?.total_economy_earned || 0,
        survivalHours: seasonEntry?.total_survival_hours || 0
    } : undefined


    // 5. Check User Role
    let userRole: "owner" | "moderator" | "member" | null = null
    let currentUserProfile = null
    let isMember = false

    if (user) {
        const { data: profile } = await supabase.from('profiles').select('*, equipped_border:marketplace_items!equipped_border_id(asset_url, metadata)').eq('id', user.id).single()
        currentUserProfile = profile

        if (faction.owner_id === user.id) {
            userRole = 'owner'
            isMember = true
        } else if (faction.moderator_ids?.includes(user.id)) {
            userRole = 'moderator'
            isMember = true
        } else {
            // Check membership via player_stats if profile pz_username is available
            if (profile?.pz_username) {
                const { data: stats } = await supabase
                    .from('player_stats')
                    .select('data')
                    .eq('username', profile.pz_username)
                    .single()

                // Loose check for faction name match
                if (stats?.data?.faction?.name === faction.name) {
                    isMember = true
                }
            }

            if (isMember) userRole = 'member'
        }
    }

    return (
        <div className="min-h-screen text-foreground bg-background relative overflow-visible">
            <div className="fixed inset-0 pointer-events-none opacity-[0.02]" style={{ backgroundImage: "url('/grid-pattern.svg')" }}></div>
            <div className="fixed inset-0 pointer-events-none opacity-[0.03]" style={{ backgroundImage: `linear-gradient(#4f46e5 1px, transparent 1px), linear-gradient(to right, #4f46e5 1px, transparent 1px)`, backgroundSize: '60px 60px' }}></div>

            {/* Hero / Header */}
            <FactionHeader faction={faction} userRole={userRole} />

            <div className="container mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Sidebar (Left) */}
                <div className="lg:col-span-4">
                    <FactionSidebar
                        faction={faction}
                        members={members}
                        allTimeStats={allTimeStats}
                        seasonStats={seasonStats}
                    />
                </div>

                {/* Main Feed Area (Right) */}
                <div className="lg:col-span-8 space-y-6">
                    <FactionNav />

                    {currentTab === "feed" && (
                        <div className="space-y-6 mt-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            {userRole && user && (
                                <div className="mb-8">
                                    <CreatePostCard
                                        author={{
                                            id: user.id,
                                            name: currentUserProfile?.username || "Survivor",
                                            fallback: currentUserProfile?.username?.[0]?.toUpperCase() || "S",
                                            avatarUrl: currentUserProfile?.avatar_url,
                                            equippedBorder: currentUserProfile?.equipped_border ? (Array.isArray(currentUserProfile.equipped_border) ? currentUserProfile.equipped_border[0] : currentUserProfile.equipped_border) : null
                                        }}
                                        contextFactionId={faction.id}
                                    />
                                </div>
                            )}

                            <FactionFeed
                                factionId={faction.id}
                                factionName={faction.name}
                                factionAvatar={faction.image_url}
                                initialPosts={initialPosts}
                                currentUser={currentUserProfile}
                            />
                        </div>
                    )}

                    {currentTab === "members" && (
                        <div className="mt-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {members?.map((member: FactionMember) => (
                                    <FactionMemberRow
                                        key={member.username}
                                        member={member}
                                        factionId={faction.id}
                                        isOwner={userRole === 'owner'}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
