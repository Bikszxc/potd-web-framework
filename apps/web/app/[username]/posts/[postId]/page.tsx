import { getPost, getPostComments } from "@/app/actions/post-actions"
import { createClient } from "@/utils/supabase/server"
import { PostView } from "@/components/profile/post-view"
import { NotFoundState } from "@/components/ui/not-found-state"

interface PageProps {
    params: Promise<{
        username: string
        postId: string
    }>
}

export default async function PostPage({ params }: PageProps) {
    const { postId } = await params

    // Parallel Fetching
    const postData = getPost(postId)
    const commentsData = getPostComments(postId)

    // Also get Current User for the interactive parts
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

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

    const [post, comments] = await Promise.all([postData, commentsData])

    if (!post) {
        return (
            <NotFoundState
                title="Post Missing"
                message="Transmission Lost. The frequency identifier"
                identifier={postId}
                errorCode="ERR_CODE: POST_NOT_FOUND_SEC_07"
            />
        )
    }

    return (
        <div className="min-h-screen text-foreground bg-background relative">
            {/* Background Effects */}
            <div className="fixed inset-0 pointer-events-none opacity-[0.02]" style={{ backgroundImage: "url('/grid-pattern.svg')" }}></div>
            <div className="fixed inset-0 pointer-events-none opacity-[0.03]" style={{ backgroundImage: `linear-gradient(#4f46e5 1px, transparent 1px), linear-gradient(to right, #4f46e5 1px, transparent 1px)`, backgroundSize: '60px 60px' }}></div>

            <div className="container mx-auto px-4 py-8 max-w-4xl">
                <PostView
                    post={post}
                    initialComments={comments}
                    currentUser={currentUserProfile}
                />
            </div>
        </div>
    )
}
