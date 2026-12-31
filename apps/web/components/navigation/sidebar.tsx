import { SidebarUi } from "@/components/navigation/sidebar-ui"
import { MobileSidebar } from "@/components/navigation/mobile-sidebar"
import { createClient } from "@/utils/supabase/server"
import { isAdmin } from "@/lib/access-control"
import { getAdminRoleId } from "@/lib/admin"

export async function Sidebar() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    // Fetch profile if user exists to get display info
    let userProfile = null
    if (user) {
        // Only select columns that actually exist in the profiles table
        const { data: profile } = await supabase
            .from('profiles')
            .select('id, username, avatar_url, pz_username, discord_roles, equipped_border:marketplace_items!equipped_border_id(*)')
            .eq('id', user.id)
            .single()

        let characterName = null

        // ProfilePage uses pz_username to query player_stats.username
        if (profile?.pz_username) {
            const { data: stats } = await supabase
                .from('player_stats')
                .select('data')
                .eq('username', profile.pz_username)
                .single()

            // Safely extract character name
            if (stats?.data && typeof stats.data === 'object' && 'character' in stats.data) {
                // @ts-ignore
                characterName = stats.data.character?.name
            }

            // Fallback to pz_username if found in stats but name is missing
            if (!characterName) {
                characterName = profile.pz_username
            }
        }

        // Fallback for character name if stats lookup failed but pz_username exists
        if (!characterName && profile?.pz_username) {
            characterName = profile.pz_username
        }

        userProfile = {
            username: profile?.username || user.user_metadata?.username || "Survivor",
            pz_username: profile?.pz_username,
            full_name: user.user_metadata?.full_name, // Get from auth metadata since not in profiles
            avatar_url: profile?.avatar_url || user.user_metadata?.avatar_url,
            email: user.email, // Get from auth user
            characterName,
            isAdmin: isAdmin(profile, await getAdminRoleId()),
            equipped_border: profile?.equipped_border
        }
    }

    return (
        <>
            <SidebarUi userProfile={userProfile} className="hidden xl:flex" />
            <MobileSidebar userProfile={userProfile} />
        </>
    )
}
