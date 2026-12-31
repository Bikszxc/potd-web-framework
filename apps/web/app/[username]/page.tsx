import { createClient } from "@/utils/supabase/server"
import { ProfileDashboard } from "@/components/profile/profile-dashboard"
import { getRankForUser } from "@/app/actions/rank-actions"
import { isAdmin } from "@/lib/access-control"
import { getAdminRoleId } from "@/lib/admin"
import { escapeLike } from "@/lib/postgrest"
import { ProfileFeed } from "@/components/profile/profile-feed"
import { ProfileListings } from "@/components/profile/profile-listings"
import { ProfileGraveyard } from "@/components/profile/profile-graveyard"
import { GamerCard } from "@/components/ui/gamer-ui"
import { NotFoundState } from "@/components/ui/not-found-state"
import { MediaGallery } from "@/components/profile/media-gallery"

// --- Types based on sample.json ---

interface Skill {
    id: string
    name: string
    level: number
}

interface Trait {
    cost: number
    desc: string
    name: string
    type: string
}

interface Kills {
    bandits: number
    zombies: number
    survivors: number
}

interface Economy {
    total: number
    earned: number
    prevTotal: number
}

interface Faction {
    tag: string
    name: string
}

interface Character {
    name: string
    gender: string
    profession: string
    favorite_weapon: string
}

interface Steam {
    steamid64: string
    steam_name: string
}

interface PlayerStats {
    kills: Kills
    steam?: Steam
    skills: Skill[]
    traits: Trait[]
    economy: Economy
    faction?: Faction
    username: string
    character: Character
    export_source?: string
    hours_survived: number
}

interface ProfilePageProps {
    params: Promise<{
        username: string
    }>
    searchParams: Promise<{
        tab?: string
    }>
}

export default async function ProfilePage({ params, searchParams }: ProfilePageProps) {
    const { username } = await params
    const { tab = "posts" } = await searchParams
    const supabase = await createClient()

    const decodedUsername = decodeURIComponent(username)

    // 1. Fetch Profile (by PZ Username)
    let { data: profile } = await supabase
        .from('profiles')
        .select(`
      *,
      equipped_border:marketplace_items!equipped_border_id(*),
      equipped_banner:marketplace_items!equipped_banner_id(*)
    `)
        .ilike('pz_username', escapeLike(decodedUsername))
        .single()

    if (profile) {
        // Normalize relations (Supabase might return single item as array depending on exact schema/query)
        if (Array.isArray((profile as any).equipped_border)) (profile as any).equipped_border = (profile as any).equipped_border[0]
        if (Array.isArray((profile as any).equipped_banner)) (profile as any).equipped_banner = (profile as any).equipped_banner[0]
    }

    // 2. Fetch Stats
    const { data: statsRecord } = await supabase
        .from('player_stats')
        .select('data')
        .eq('username', decodedUsername)
        .single()

    // --- HANDLE NOT FOUND ---
    // If neither profile nor stats exist, we still show the dashboard layout but with a notFoundSlot
    let notFoundSlot = null
    if (!profile && !statsRecord) {
        notFoundSlot = (
            <NotFoundState
                title="Profile Missing"
                message="Transmission Lost. The player or profile identifying as"
                identifier={`@${decodedUsername}`}
                errorCode="ERR_CODE: PROFILE_NOT_FOUND_SEC_04"
            />
        )
    }

    const stats = (statsRecord?.data || {}) as PlayerStats

    const { data: { user: currentUser } } = await supabase.auth.getUser()
    const isOwner = currentUser?.id === profile?.id

    // 3. Fetch Rank
    const rank = await getRankForUser(profile?.pz_username)
    // console.log("[Page] Fetched Rank for", decodedUsername, ":", rank)

    // Fallback if stat record missing but profile exists
    if (!stats.username) {
        stats.username = decodedUsername
    }

    // Merge rank into stats for UI components that expect it there
    if (rank) {
        (stats as any).rank = rank
    }

    return (
        <ProfileDashboard
            initialStats={stats}
            profile={profile}
            isOwner={isOwner}
            isAdmin={isAdmin(profile, await getAdminRoleId())}
            tab={tab}
            feedSlot={<ProfileFeed userId={profile?.id} />}
            listingsSlot={<ProfileListings />}
            graveyardSlot={<ProfileGraveyard />}
            notFoundSlot={notFoundSlot}
            mediaSlot={
                profile?.id ? (
                    <div className="bg-card/40 rounded-xl border border-white/5 p-4 lg:p-6 overflow-hidden">
                        <MediaGallery userId={profile.id} currentUser={currentUser} />
                    </div>
                ) : (
                    <GamerCard className="min-h-[400px] flex flex-col items-center justify-center text-center p-8 bg-card/30">
                        <h3 className="text-xl font-bold mb-2 text-white">Media Unavailable</h3>
                        <p className="text-muted-foreground font-mono text-sm max-w-sm">
                            Survivor has not synced their web profile yet. Images cannot be retrieved.
                        </p>
                    </GamerCard>
                )
            }
        />
    )
}