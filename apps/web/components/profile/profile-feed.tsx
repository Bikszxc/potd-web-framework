import { getPosts } from "@/app/actions/post-actions"
import { createClient } from "@/utils/supabase/server"
import { RealtimeProfileFeed } from "@/components/profile/realtime-profile-feed"

interface ProfileFeedProps {
    userId: string
}

export async function ProfileFeed({ userId }: ProfileFeedProps) {
    const posts = await getPosts(userId, 1, 6)
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    // We custom fetch profile because user object from auth is minimal
    let currentUserProfile = null
    if (user) {
        const { data } = await supabase.from('profiles').select(`
            *,
            equipped_border:marketplace_items!equipped_border_id(asset_url, metadata)
        `).eq('id', user.id).single()

        if (data) {
            currentUserProfile = {
                ...data,
                equippedBorder: Array.isArray(data.equipped_border) ? data.equipped_border[0] : data.equipped_border
            }
        }
    }

    return (
        <RealtimeProfileFeed
            initialPosts={posts}
            userId={userId}
            currentUser={currentUserProfile}
        />
    )
}
