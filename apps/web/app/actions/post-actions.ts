'use server'

import { createClient } from "@/utils/supabase/server"
import { revalidatePath } from "next/cache"
import { getRankForUser, getRanksForUsers } from "./rank-actions"
import { isAdmin } from "@/lib/access-control"
import { getAdminRoleId } from "@/lib/admin"

export async function toggleLike(postId: string, reactionType: string = 'like') {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { error: 'Unauthorized' }

    // Check if liked
    const { data: existingLike } = await supabase
        .from('post_likes')
        .select()
        .eq('post_id', postId)
        .eq('user_id', user.id)
        .single()

    if (existingLike) {
        if (existingLike.reaction_type === reactionType) {
            // Unlike if clicking the same reaction
            await supabase
                .from('post_likes')
                .delete()
                .eq('post_id', postId)
                .eq('user_id', user.id)
        } else {
            // Update to new reaction
            await supabase
                .from('post_likes')
                .update({ reaction_type: reactionType })
                .eq('post_id', postId)
                .eq('user_id', user.id)
        }
    } else {
        // Like
        await supabase
            .from('post_likes')
            .insert({ post_id: postId, user_id: user.id, reaction_type: reactionType })
    }

    // revalidatePath('/') // Removed to prevent page refresh/flash. Client handles optimistic UI.

    return { success: true, reaction_type: reactionType }
}

export async function toggleCommentLike(commentId: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { error: 'Unauthorized' }

    // Check if liked
    const { data: existingLike } = await supabase
        .from('comment_likes')
        .select()
        .eq('comment_id', commentId)
        .eq('user_id', user.id)
        .single()

    if (existingLike) {
        // Unlike
        await supabase
            .from('comment_likes')
            .delete()
            .eq('comment_id', commentId)
            .eq('user_id', user.id)
    } else {
        // Like
        await supabase
            .from('comment_likes')
            .insert({ comment_id: commentId, user_id: user.id })
    }

    // revalidatePath('/')

    return { success: true }
}

export async function addComment(postId: string, content: string, parentId?: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { error: 'Unauthorized' }
    if (!content.trim()) return { error: 'Content required' }

    const payload: any = {
        post_id: postId,
        user_id: user.id,
        content: content.trim()
    }
    if (parentId) {
        payload.parent_id = parentId
    }

    const { error } = await supabase
        .from('post_comments')
        .insert(payload)

    if (error) {
        console.error('Error adding comment:', error)
        return { error: 'Failed to add comment' }
    }

    // revalidatePath('/') -- Removed to prevent refresh. Realtime subscription should handle incoming comment or client optimistic update.

    return { success: true }
}

export async function createPost(formData: FormData) {
    const supabase = await createClient()

    const content = formData.get('content') as string
    const authorId = formData.get('authorId') as string
    const sharedPostId = formData.get('sharedPostId') as string | null
    const files = formData.getAll('files') as File[]
    const uploadedImageUrls = formData.getAll('imageUrls') as string[] // Support pre-uploaded images

    // console.log("[createPost Action] Received:", { content, authorId, sharedPostId, filesCount: files.length, urlsCount: uploadedImageUrls.length })

    if ((!content && files.length === 0 && uploadedImageUrls.length === 0) || !authorId) {
        return { error: 'Content or image required' }
    }

    try {
        const imageUrls: string[] = [...uploadedImageUrls]

        // Upload images (Legacy/Fallback if files passed)
        if (files.length > 0) {
            for (const file of files) {
                if (file.size > 0) {
                    const fileExt = file.name.split('.').pop()
                    const fileName = `${Math.random().toString(36).substring(2, 15)}_${Date.now()}.${fileExt}`
                    const filePath = `${authorId}/${fileName}`

                    const { error: uploadError } = await supabase.storage
                        .from('post_images')
                        .upload(filePath, file)

                    if (uploadError) {
                        console.error('Error uploading file:', uploadError)
                        continue // Skip failed uploads
                    }

                    const { data: { publicUrl } } = supabase.storage
                        .from('post_images')
                        .getPublicUrl(filePath)

                    imageUrls.push(publicUrl)
                }
            }
        }

        const factionId = formData.get('factionId') as string | null
        const isOfficial = formData.get('isOfficial') === 'true'

        const payload: any = {
            author_id: authorId,
            content: content || "", // Allow empty content if there are images
            images: imageUrls
        }
        if (sharedPostId) {
            payload.shared_post_id = sharedPostId
        }
        if (factionId) {
            payload.faction_id = factionId
            payload.is_official_faction_post = isOfficial
        }

        const { error } = await supabase
            .from('posts')
            .insert(payload)

        if (error) {
            console.error('Error creating post:', error)
            return { error: 'Failed to create post' }
        }

        revalidatePath('/')
        return { success: true }
    } catch (e) {
        console.error("Create post exception:", e)
        return { error: 'Internal Server Error' }
    }
}

export async function markPostAsSeen(postId: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { error: 'Unauthorized' }

    // Use upsert-like logic or just ignore if already exists (primary key constraint will handle it if we catch)
    // Actually, simple insert is fine, RLS and PK handles uniqueness.
    const { error } = await supabase
        .from('post_views')
        .insert({ post_id: postId, user_id: user.id })

    // Ignore error if it's just a duplicate key (already seen)
    if (error && error.code !== '23505') {
        console.error('Error marking post as seen:', error)
        return { error: 'Failed to mark post as seen' }
    }

    return { success: true }
}

export async function getPosts(userId?: string | null, page = 1, limit = 10, filter: 'all' | 'posts' | 'system' = 'all', factionId?: string | null) {
    const supabase = await createClient()
    const adminRoleId = await getAdminRoleId()
    const { data: { user } } = await supabase.auth.getUser()
    const currentUserId = user?.id

    const start = (page - 1) * limit
    const end = start + limit - 1

    // 1. Fetch Main Posts Pool (larger than limit to allow ranking)
    const POOL_SIZE = userId ? limit : 100
    const poolEnd = userId ? end : POOL_SIZE - 1

    let query = supabase
        .from('posts')
        .select(`
            *,
            shared_post_id,
            author:profiles!author_id (
                username,
                pz_username,
                avatar_url,
                discord_roles,
                equipped_border:marketplace_items!equipped_border_id(asset_url, metadata),
                equipped_banner:marketplace_items!equipped_banner_id(asset_url, metadata)
            ),
            faction:factions (
                id,
                name,
                tag,
                image_url
            ),
            likes:post_likes(reaction_type, user:profiles!user_id(
                username,
                pz_username,
                avatar_url,
                discord_roles,
                equipped_border:marketplace_items!equipped_border_id(asset_url, metadata),
                equipped_banner:marketplace_items!equipped_banner_id(asset_url, metadata)
            )),
            comments:post_comments(count)
        `)

    if (userId) {
        // Profile Feed: Only posts from this user
        query = query.eq('author_id', userId).order('created_at', { ascending: false })
    } else if (factionId) {
        // Faction Feed: Posts belonging to this faction
        // Visibility Rule: Only members see member posts. Non-members only see "Official" posts.
        let isMember = false
        if (currentUserId) {
            // 1. Check Owner/Mod (Fast)
            const { data: faction } = await supabase
                .from('factions')
                .select('owner_id, moderator_ids, name')
                .eq('id', factionId)
                .single()

            if (faction) {
                if (faction.owner_id === currentUserId || faction.moderator_ids?.includes(currentUserId)) {
                    isMember = true
                } else {
                    // 2. Check Regular Membership (via Player Stats)
                    // We need pz_username
                    const { data: profile } = await supabase
                        .from('profiles')
                        .select('pz_username')
                        .eq('id', currentUserId)
                        .single()

                    if (profile?.pz_username) {
                        const { data: stats } = await supabase
                            .from('player_stats')
                            .select('data')
                            .eq('username', profile.pz_username)
                            .single()

                        // Check if faction name matches
                        // Safety: faction name in stats might vary slightly but usually exact match used in logic
                        const userFactionName = stats?.data?.faction?.name
                        if (userFactionName === faction.name) {
                            isMember = true
                        }
                    }
                }
            }
        }

        query = query.eq('faction_id', factionId)

        if (!isMember) {
            query = query.eq('is_official_faction_post', true)
        }

        query = query.order('created_at', { ascending: false })
    } else {
        // Global Feed: Apply Filter logic
        // For Global, we only want Normal posts OR Official Faction Posts.
        // We usually exclude internal faction posts unless we explicitly want them?
        // Requirement: "faction post will only be visible on that faction page, not on the global feed"
        // So global feed must EXCLUDE posts where faction_id IS NOT NULL AND is_official_faction_post IS FALSE.
        // Or simply: (faction_id IS NULL) OR (is_official_faction_post IS TRUE)

        // Let's refine the query.
        if (filter === 'posts') {
            // Player posts have type 'post' or are NULL (legacy)
            // AND (faction_id IS NULL OR is_official_faction_post IS TRUE)
            query = query.or('type.is.null,type.eq.post').or('faction_id.is.null,is_official_faction_post.eq.true')
        } else if (filter === 'system') {
            // System posts are death logs or start with leaderboard
            query = query.or('type.eq.death_log,type.ilike.leaderboard*')
        } else {
            // 'all'
            // (type is post or death log or...) AND (visible global)
            // This is getting complex with ORs.
            // Supabase 'or' filters top level.
            // Let's rely on standard logic + post visibility.
            // We can filter out internal posts in memory if complex, or try to compose.
            // query = query.not('faction_id', 'not.is', null) // Wait, can't easily express "Internal Factions" in simple helper.
            // Logic: Default posts are global. Faction Internal are not.

            // Let's just filter by: is_official_faction_post.eq.true,faction_id.is.null
            // .or('is_official_faction_post.eq.true,faction_id.is.null') 
            // BUT we also have other filters.

            // Ideally we just check: 
            // (faction_id is null) OR (is_official_faction_post is true)
            // AND ... existing filters.

            query = query.or('faction_id.is.null,is_official_faction_post.eq.true')
        }

        if (filter === 'posts') {
            query = query.or('type.is.null,type.eq.post')
        } else if (filter === 'system') {
            query = query.or('type.eq.death_log,type.ilike.leaderboard*')
        }

        query = query.order('created_at', { ascending: false })
    }

    // We fetch from 0 to poolEnd for global ranking, but still use range(start, end) for profile
    const { data: rawPosts, error } = await query.range(userId ? start : 0, userId ? end : poolEnd)

    if (error) {
        console.error('Error fetching posts:', error)
        return []
    }

    // 2. Fetch User's Likes and Seen status
    let myLikes = new Map<string, string>()
    let seenPosts = new Set<string>()

    if (currentUserId && rawPosts.length > 0) {
        const postIds = rawPosts.map(p => p.id)

        // Fetch Likes
        const { data: likesData } = await supabase
            .from('post_likes')
            .select('post_id, reaction_type')
            .eq('user_id', currentUserId)
            .in('post_id', postIds)

        if (likesData) {
            likesData.forEach(l => myLikes.set(l.post_id, l.reaction_type))
        }

        // Fetch Seen status
        const { data: seenData } = await supabase
            .from('post_views')
            .select('post_id')
            .eq('user_id', currentUserId)
            .in('post_id', postIds)

        if (seenData) {
            seenData.forEach(s => seenPosts.add(s.post_id))
        }
    }

    // 3. RANKING LOGIC (Only for Global Feed)
    let processedPosts = rawPosts;

    if (!userId) {
        const now = new Date().getTime();

        processedPosts = rawPosts.map((post: any) => {
            const likesCount = post.likes?.length || 0;
            const commentsCount = post.comments[0]?.count || 0;
            const isSeen = seenPosts.has(post.id);
            const createdAt = new Date(post.created_at).getTime();
            const hoursOld = (now - createdAt) / (1000 * 60 * 60);

            // NEW "TIME-SHIFT" FORMULA
            // Base: Unix Timestamp (Seconds)
            // Boosts: Like = +15 mins (900s), Comment = +30 mins (1800s)
            // Penalty: Seen = -2 hours (7200s)

            const createdAtUnix = Math.floor(new Date(post.created_at).getTime() / 1000);

            let score = createdAtUnix;
            score += (likesCount * 900);
            score += (commentsCount * 1800);

            if (isSeen) {
                score -= 7200;
            }

            return { ...post, rank_score: score };
        });

        // Sort by rank_score DESC
        processedPosts.sort((a: any, b: any) => b.rank_score - a.rank_score);

        // Slice for pagination (since we fetched the whole pool)
        processedPosts = processedPosts.slice(start, end + 1);
    }

    const posts = processedPosts;

    // 3. Fetch Shared Posts (Manual Stitching to ensure correct direction)
    const sharedPostIds = posts
        .map((p: any) => p.shared_post_id)
        .filter((id: string) => id)

    let sharedPostsMap = new Map<string, any>()

    if (sharedPostIds.length > 0) {
        const { data: sharedPosts } = await supabase
            .from('posts')
            .select(`
                content,
                images,
                created_at,
                id,
                type,
                data,
                author:profiles!author_id (
                    username,
                    pz_username,
                    avatar_url,
                    equipped_border:marketplace_items!equipped_border_id(asset_url, metadata),
                    equipped_banner:marketplace_items!equipped_banner_id(asset_url, metadata)
                )
            `)
            .in('id', sharedPostIds)

        if (sharedPosts) {
            const processedSharedPosts = sharedPosts.map(p => {
                const author = Array.isArray(p.author) ? p.author[0] : p.author
                return {
                    ...p,
                    author: {
                        ...author,
                        equippedBorder: Array.isArray(author?.equipped_border) ? author.equipped_border[0] : author?.equipped_border, // Map early
                        equippedBanner: Array.isArray(author?.equipped_banner) ? author.equipped_banner[0] : author?.equipped_banner // Map early
                    }
                }
            })
            sharedPostsMap = new Map(processedSharedPosts.map(p => [p.id, p]))
        }
    }

    // 4. Fetch Stats with combined logic
    // We need stats for main authors and shared post authors
    const pzUsernames = posts
        .map((p: any) => {
            const auth = Array.isArray(p.author) ? p.author[0] : p.author
            return auth?.pz_username
        })
        .filter((u: string) => u)

    const sharedPzUsernames = Array.from(sharedPostsMap.values())
        .map((p: any) => p.author?.pz_username)
        .filter((u: string) => u) // shared post author stats

    const likerPzUsernames = posts
        .flatMap((p: any) => p.likes?.map((l: any) => {
            const user = Array.isArray(l.user) ? l.user[0] : l.user;
            return user?.pz_username;
        }) || [])
        .filter((u: string) => u)

    const allPzUsernames = [...new Set([...pzUsernames, ...sharedPzUsernames, ...likerPzUsernames])]

    let statsMap = new Map()

    if (allPzUsernames.length > 0) {
        const { data: statsData } = await supabase
            .from('player_stats')
            .select('username, data')
            .in('username', allPzUsernames)

        if (statsData) {
            statsMap = new Map(statsData.map((s: any) => [s.username, s.data]))
        }
    }

    // 5. Fetch Ranks (Milestones)
    const single = (value: any) => Array.isArray(value) ? value[0] : value
    const rankMap = await getRanksForUsers([
        ...posts.map((p: any) => single(p.author)?.pz_username),
        ...posts.flatMap((p: any) => (p.likes || []).map((l: any) => single(l.user)?.pz_username)),
    ])

    return posts.map((post: any) => {
        const authorObj = Array.isArray(post.author) ? post.author[0] : post.author
        const factionObj = Array.isArray(post.faction) ? post.faction[0] : post.faction



        // Main Author Stats
        const pzUser = authorObj?.pz_username
        const stats = pzUser ? statsMap.get(pzUser) : null

        // Resolve Rank
        const rank = rankMap.get(authorObj?.pz_username)

        // Resolve Shared Post
        let sharedPost = post.shared_post_id ? sharedPostsMap.get(post.shared_post_id) : null

        if (sharedPost) {
            const sharedAuthorObj = sharedPost.author // Already normalized above
            const sharedPzUser = sharedAuthorObj?.pz_username
            const sharedStats = sharedPzUser ? statsMap.get(sharedPzUser) : null

            // Enrich Shared Post Author
            sharedPost = {
                ...sharedPost,
                author: {
                    ...sharedAuthorObj,
                    characterName: sharedStats?.character?.name || sharedAuthorObj?.pz_username || "Unknown",
                    faction: sharedStats?.faction?.tag,
                    equippedBorder: Array.isArray(sharedAuthorObj?.equipped_border) ? sharedAuthorObj.equipped_border[0] : (sharedAuthorObj?.equippedBorder || sharedAuthorObj?.equipped_border),
                    banner: Array.isArray(sharedAuthorObj?.equipped_banner) ? sharedAuthorObj.equipped_banner[0] : (sharedAuthorObj?.equippedBanner || sharedAuthorObj?.equipped_banner)
                }
            }
        }

        // Enrich Author
        const characterName = stats?.character?.name || authorObj?.pz_username || authorObj?.username || "Unknown Survivor"

        let displayAuthor = {
            ...authorObj,
            id: authorObj?.id || post.author_id,
            name: characterName, // Mapped for GamerPostCard
            username: authorObj?.username || "unknown", // Discord username usually
            routingId: authorObj?.pz_username || authorObj?.username, // For routing
            characterName: characterName,
            faction: stats?.faction?.tag,
            fallback: (characterName[0] || "?").toUpperCase(),
            equippedBorder: Array.isArray(authorObj?.equipped_border) ? authorObj.equipped_border[0] : authorObj?.equipped_border, // Map border from author relation
            banner: Array.isArray(authorObj?.equipped_banner) ? authorObj.equipped_banner[0] : authorObj?.equipped_banner,
            rank: rank,
            isAdmin: isAdmin(authorObj, adminRoleId)
        }

        // Official Faction Post Override
        if (post.is_official_faction_post && factionObj) {
            const identifier = factionObj.tag || factionObj.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
            displayAuthor = {
                ...displayAuthor, // Keep ID
                name: factionObj.name,
                characterName: factionObj.name,
                username: `factions/${identifier}`, // Hack for routing in GamerPostCard
                routingId: `factions/${identifier}`,
                avatar_url: factionObj.image_url, // Maps to avatarUrl in component if it checks snake_case? 
                // Wait, GamerPostCard checks avatarUrl (camelCase). Supabase returns avatar_url (snake_case).
                // I need to map avatar_url -> avatarUrl
                avatarUrl: factionObj.image_url || authorObj?.avatar_url,
                faction: factionObj.tag || factionObj.name,
                fallback: (factionObj.name[0] || "F").toUpperCase()
            }
        } else {
            // Ensure avatarUrl is present for normal users too
            displayAuthor.avatarUrl = authorObj?.avatar_url
        }

        return {
            ...post,
            likes: post.likes?.length || 0,
            reactions: (post.likes || []).map((like: any) => {
                const userObj = Array.isArray(like.user) ? like.user[0] : like.user;
                if (!userObj) return like;

                const likerPzUser = userObj?.pz_username;
                const likerStats = likerPzUser ? statsMap.get(likerPzUser) : null;
                const likerRank = rankMap.get(userObj?.pz_username);

                return {
                    ...like,
                    user: {
                        ...userObj,
                        characterName: likerStats?.character?.name || userObj?.pz_username || userObj?.username || "Unknown",
                        faction: likerStats?.faction?.tag,
                        equippedBorder: Array.isArray(userObj?.equipped_border) ? userObj.equipped_border[0] : userObj?.equipped_border,
                        banner: Array.isArray(userObj?.equipped_banner) ? userObj.equipped_banner[0] : userObj?.equipped_banner,
                        rank: likerRank,
                        isAdmin: isAdmin(userObj, adminRoleId),
                        avatarUrl: userObj?.avatar_url
                    }
                }
            }),
            comments: post.comments[0]?.count || 0,
            user_has_liked: myLikes.has(post.id),
            user_reaction: myLikes.get(post.id) || null,
            is_seen: seenPosts.has(post.id),
            shared_post: sharedPost,
            author: {
                ...displayAuthor,
                rank: displayAuthor.rank // Explicitly re-attach to be safe
            },
            posted_by: post.is_official_faction_post ? {
                username: authorObj?.pz_username || authorObj?.username,
                characterName: stats?.character?.name,
                avatarUrl: authorObj?.avatar_url
            } : undefined,
            faction_id: post.faction_id,
            is_official_faction_post: post.is_official_faction_post
        }
    })

}

export async function getPostComments(postId: string) {
    const supabase = await createClient()
    const adminRoleId = await getAdminRoleId()
    const { data: { user } } = await supabase.auth.getUser()
    const currentUserId = user?.id

    const { data, error } = await supabase
        .from('post_comments')
        .select(`
            *,
            author:profiles!user_id (
                username,
                pz_username,
                avatar_url,
                discord_roles,
                equipped_border:marketplace_items!equipped_border_id(asset_url, metadata),
                equipped_banner:marketplace_items!equipped_banner_id(asset_url, metadata)
            ),
            likes:comment_likes(count)
        `)
        .eq('post_id', postId)
        .order('created_at', { ascending: true })

        .order('created_at', { ascending: true })

    if (error) return []


    // Fetch user likes for these comments
    let myLikes = new Set<string>()
    if (currentUserId && data.length > 0) {
        const commentIds = data.map(c => c.id)
        const { data: likesData } = await supabase
            .from('comment_likes')
            .select('comment_id')
            .eq('user_id', currentUserId)
            .in('comment_id', commentIds)

        if (likesData) {
            likesData.forEach(l => myLikes.add(l.comment_id))
        }
    }

    // Enrich with stats and like info
    const commentsWithLikes = data.map(c => ({
        ...c,
        likes: c.likes[0]?.count || 0,
        user_has_liked: myLikes.has(c.id)
    }))

    const pzUsernames = commentsWithLikes
        .map((c: any) => c.author?.pz_username)
        .filter(Boolean)

    if (pzUsernames.length > 0) {
        const { data: statsData } = await supabase
            .from('player_stats')
            .select('username, data')
            .in('username', pzUsernames)

        if (statsData) {
            const statsMap = new Map(statsData.map((s: any) => [s.username, s.data]))
            return commentsWithLikes.map((c: any) => {
                const pzUser = c.author?.pz_username
                const stats = pzUser ? statsMap.get(pzUser) : null
                return {
                    ...c,
                    author: {
                        ...c.author,
                        characterName: stats?.character?.name,
                        faction: stats?.faction?.tag,
                        equippedBorder: Array.isArray(c.author?.equipped_border) ? c.author.equipped_border[0] : c.author?.equipped_border, // Enrich from author relation
                        banner: Array.isArray(c.author?.equipped_banner) ? c.author.equipped_banner[0] : c.author?.equipped_banner,
                        // Add Rank for comments with stats
                        rank: undefined // Will be filled below if I add the logic, but for now let's leave as undefined or duplicate logic
                    }
                }
            })
        }
    }

    // FETCH RANKS FOR COMMENTS
    const commentRankMap = await getRanksForUsers(commentsWithLikes.map((c: any) => c.author?.pz_username))

    // Apply Ranks (Re-map to ensure everyone gets it)
    return commentsWithLikes.map((c: any) => ({
        ...c,
        author: {
            ...c.author,
            equippedBorder: Array.isArray(c.author?.equipped_border) ? c.author.equipped_border[0] : c.author?.equipped_border,
            banner: Array.isArray(c.author?.equipped_banner) ? c.author.equipped_banner[0] : c.author?.equipped_banner,
            rank: commentRankMap.get(c.author?.pz_username),
            isAdmin: isAdmin(c.author, adminRoleId)
        }
    }))
}

export async function getComment(commentId: string) {
    const supabase = await createClient()
    const adminRoleId = await getAdminRoleId()
    const { data: { user } } = await supabase.auth.getUser()
    const currentUserId = user?.id

    const { data: comment, error } = await supabase
        .from('post_comments')
        .select(`
            *,
            author:profiles!user_id (
                username,
                pz_username,
                pz_username,
                avatar_url,
                discord_roles,
                equipped_border:marketplace_items!equipped_border_id(asset_url, metadata),
                equipped_banner:marketplace_items!equipped_banner_id(asset_url, metadata)
            ),
            likes:comment_likes(count)
        `)
        .eq('id', commentId)
        .single()

    if (error || !comment) return null

    // Check if user liked
    let hasLiked = false
    if (currentUserId) {
        const { data: like } = await supabase
            .from('comment_likes')
            .select()
            .eq('comment_id', commentId)
            .eq('user_id', currentUserId)
            .single()
        if (like) hasLiked = true
    }

    const commentWithLikes = {
        ...comment,
        likes: comment.likes[0]?.count || 0,
        user_has_liked: hasLiked
    }

    // Enrich with stats
    const pzUsername = commentWithLikes.author?.pz_username
    if (pzUsername) {
        const { data: statsData } = await supabase
            .from('player_stats')
            .select('username, data')
            .eq('username', pzUsername)
            .single()

        if (statsData) {
            const stats = statsData.data
            return {
                ...commentWithLikes,
                author: {
                    ...commentWithLikes.author,
                    characterName: stats?.character?.name || commentWithLikes.author.pz_username,
                    faction: stats?.faction?.tag,
                    equippedBorder: Array.isArray(commentWithLikes.author?.equipped_border) ? commentWithLikes.author.equipped_border[0] : commentWithLikes.author?.equipped_border,
                    banner: Array.isArray(commentWithLikes.author?.equipped_banner) ? commentWithLikes.author.equipped_banner[0] : commentWithLikes.author?.equipped_banner,
                    isAdmin: isAdmin(commentWithLikes.author, adminRoleId)
                }
            }
        }
    }

    // Fetch Rank
    const rank = await getRankForUser(commentWithLikes.author?.pz_username)
    // Default return with mapped border and rank
    return {
        ...commentWithLikes,
        author: {
            ...commentWithLikes.author,
            equippedBorder: Array.isArray(commentWithLikes.author?.equipped_border) ? commentWithLikes.author.equipped_border[0] : commentWithLikes.author?.equipped_border,
            banner: Array.isArray(commentWithLikes.author?.equipped_banner) ? commentWithLikes.author.equipped_banner[0] : commentWithLikes.author?.equipped_banner,
            rank: rank,
            isAdmin: isAdmin(commentWithLikes.author, adminRoleId)
        }
    }
}

export async function getPost(postId: string) {
    const supabase = await createClient()
    const adminRoleId = await getAdminRoleId()
    const { data: { user } } = await supabase.auth.getUser()
    const currentUserId = user?.id

    // 1. Fetch Main Post
    const { data: post, error } = await supabase
        .from('posts')
        .select(`
            *,
            shared_post_id,
            author:profiles!author_id (
                username,
                pz_username,
                avatar_url,
                discord_roles,
                equipped_border:marketplace_items!equipped_border_id(asset_url, metadata),
                equipped_banner:marketplace_items!equipped_banner_id(asset_url, metadata)
            ),
            likes:post_likes(reaction_type, user:profiles!user_id(
                username,
                pz_username,
                avatar_url,
                discord_roles,
                equipped_border:marketplace_items!equipped_border_id(asset_url, metadata),
                equipped_banner:marketplace_items!equipped_banner_id(asset_url, metadata)
            )),
            comments:post_comments(count),
            faction:factions (
                id,
                name,
                tag,
                image_url
            )
        `)
        .eq('id', postId)
        .single()

    if (error || !post) {
        return null
    }

    // 2. Check User Like
    let hasLiked = false
    let userReaction = null
    if (currentUserId) {
        const { data: likeData } = await supabase
            .from('post_likes')
            .select('post_id, reaction_type')
            .eq('user_id', currentUserId)
            .eq('post_id', postId)
            .single()
        if (likeData) {
            hasLiked = true
            userReaction = likeData.reaction_type
        }
    }

    // 3. Resolve Shared Post
    let sharedPost = null
    if (post.shared_post_id) {
        const { data: sharedData } = await supabase
            .from('posts')
            .select(`
                content,
                images,
                created_at,
                id,
                author:profiles!author_id (
                    username,
                    pz_username,
                    avatar_url,
                    equipped_border:marketplace_items!equipped_border_id(asset_url, metadata),
                    equipped_banner:marketplace_items!equipped_banner_id(asset_url, metadata)
                )
            `)
            .eq('id', post.shared_post_id)
            .single()

        if (sharedData) sharedPost = sharedData
    }

    // 4. Fetch Stats
    // Fix: Supabase types might infer author as array if not 100% strictly typed or relationship cardinality is ambiguous in client generation.
    // We treat it as any to access properties safely or grab first item if array.
    const authorObj = Array.isArray(post.author) ? post.author[0] : post.author
    const sharedAuthorObj = sharedPost ? (Array.isArray(sharedPost.author) ? sharedPost.author[0] : sharedPost.author) : null

    const pzUsernames = [authorObj?.pz_username].filter(Boolean)
    const sharedPzUsernames = [sharedAuthorObj?.pz_username].filter(Boolean)

    const likerPzUsernames = (post.likes || [])
        .map((l: any) => {
            const user = Array.isArray(l.user) ? l.user[0] : l.user;
            return user?.pz_username;
        })
        .filter(Boolean)

    const allPzUsernames = [...new Set([...pzUsernames, ...sharedPzUsernames, ...likerPzUsernames])]

    let statsMap = new Map()

    if (allPzUsernames.length > 0) {
        const { data: statsData } = await supabase
            .from('player_stats')
            .select('username, data')
            .in('username', allPzUsernames)

        if (statsData) {
            statsMap = new Map(statsData.map((s: any) => [s.username, s.data]))
        }
    }

    // 5. Fetch Rank
    const rankMap = await getRanksForUsers([
        authorObj?.pz_username,
        ...(post.likes || []).map((l: any) => (Array.isArray(l.user) ? l.user[0] : l.user)?.pz_username)
    ]);
    const rank = rankMap.get(authorObj?.pz_username);

    // Enrich Main Post
    const pzUser = authorObj?.pz_username
    const stats = pzUser ? statsMap.get(pzUser) : null

    // Enrich Shared Post
    if (sharedPost && sharedAuthorObj) {
        const sharedPzUser = sharedAuthorObj?.pz_username
        const sharedStats = sharedPzUser ? statsMap.get(sharedPzUser) : null

        sharedPost = {
            ...sharedPost,
            author: {
                ...sharedAuthorObj,
                characterName: sharedStats?.character?.name || sharedAuthorObj?.pz_username || "Unknown",
                faction: sharedStats?.faction?.tag,
                equippedBorder: Array.isArray(sharedAuthorObj?.equipped_border) ? sharedAuthorObj.equipped_border[0] : sharedAuthorObj?.equipped_border
            }
        }
    }

    // Enrich Author & Handle Official Posts
    const postFaction = Array.isArray(post.faction) ? post.faction[0] : post.faction // Fix: normalization just in case
    const characterName = stats?.character?.name || authorObj?.pz_username || authorObj?.username || "Unknown Survivor"

    let displayAuthor = {
        ...authorObj,
        id: authorObj?.id || post.author_id,
        name: characterName,
        username: authorObj?.username || "unknown",
        routingId: authorObj?.pz_username || authorObj?.username,
        characterName: characterName,
        faction: stats?.faction?.tag,

        fallback: (characterName[0] || "?").toUpperCase(),
        rank: rank, // Add rank to single post view
        isAdmin: isAdmin(authorObj, adminRoleId)
    }

    // Official Faction Post Override
    if (post.is_official_faction_post && postFaction) {
        const identifier = postFaction.tag || postFaction.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
        displayAuthor = {
            ...displayAuthor,
            name: postFaction.name,
            characterName: postFaction.name,
            username: `factions/${identifier}`,
            routingId: `factions/${identifier}`,
            avatar_url: postFaction.image_url,
            avatarUrl: postFaction.image_url || authorObj?.avatar_url, // For Camel Case
            faction: postFaction.tag || postFaction.name,
            fallback: (postFaction.name[0] || "F").toUpperCase()
        }
    } else {
        displayAuthor.avatarUrl = authorObj?.avatar_url
    }

    displayAuthor.equippedBorder = Array.isArray(authorObj?.equipped_border) ? authorObj.equipped_border[0] : authorObj?.equipped_border

    return {
        ...post,
        likes: post.likes?.length || 0,
        reactions: (post.likes || []).map((like: any) => {
            const userObj = Array.isArray(like.user) ? like.user[0] : like.user;
            if (!userObj) return like;

            const likerPzUser = userObj?.pz_username;
            const likerStats = likerPzUser ? statsMap.get(likerPzUser) : null;
            const likerRank = rankMap.get(userObj?.pz_username);

            return {
                ...like,
                user: {
                    ...userObj,
                    characterName: likerStats?.character?.name || userObj?.pz_username || userObj?.username || "Unknown",
                    faction: likerStats?.faction?.tag,
                    equippedBorder: Array.isArray(userObj?.equipped_border) ? userObj.equipped_border[0] : userObj?.equipped_border,
                    banner: Array.isArray(userObj?.equipped_banner) ? userObj.equipped_banner[0] : userObj?.equipped_banner,
                    rank: likerRank,
                    isAdmin: isAdmin(userObj, adminRoleId),
                    avatarUrl: userObj?.avatar_url
                }
            }
        }),
        comments: post.comments[0]?.count || 0,
        user_has_liked: hasLiked,
        user_reaction: userReaction,
        shared_post: sharedPost,
        author: displayAuthor,
        posted_by: post.is_official_faction_post ? {
            username: authorObj?.pz_username || authorObj?.username,
            characterName: stats?.character?.name,
            avatarUrl: authorObj?.avatar_url
        } : undefined,
        faction_id: post.faction_id,
        is_official_faction_post: post.is_official_faction_post
    }
}

export async function deleteComment(commentId: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { error: 'Unauthorized' }

    // Verify ownership
    const { data: comment } = await supabase
        .from('post_comments')
        .select('user_id')
        .eq('id', commentId)
        .single()

    if (!comment) return { error: 'Comment not found' }
    if (comment.user_id !== user.id) return { error: 'Unauthorized' }

    const { error } = await supabase
        .from('post_comments')
        .delete()
        .eq('id', commentId)

    if (error) {
        console.error('Error deleting comment:', error)
        return { error: 'Failed to delete comment' }
    }

    revalidatePath('/')
    return { success: true }
}

export async function updateComment(commentId: string, content: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { error: 'Unauthorized' }
    if (!content.trim()) return { error: 'Content required' }

    // Verify ownership
    const { data: comment } = await supabase
        .from('post_comments')
        .select('user_id')
        .eq('id', commentId)
        .single()

    if (!comment) return { error: 'Comment not found' }
    if (comment.user_id !== user.id) return { error: 'Unauthorized' }

    const { error } = await supabase
        .from('post_comments')
        .update({ content: content.trim() })
        .eq('id', commentId)

    if (error) {
        console.error('Error updating comment:', error)
        return { error: 'Failed to update comment' }
    }

    revalidatePath('/')
    return { success: true }
}

export async function deletePost(postId: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { error: 'Unauthorized' }

    // Verify ownership
    const { data: post } = await supabase
        .from('posts')
        .select('author_id')
        .eq('id', postId)
        .single()

    if (!post) return { error: 'Post not found' }
    if (post.author_id !== user.id) return { error: 'Unauthorized' }

    const { error } = await supabase
        .from('posts')
        .delete()
        .eq('id', postId)

    if (error) {
        console.error('Error deleting post:', error)
        return { error: 'Failed to delete post' }
    }

    revalidatePath('/')
    return { success: true }
}

export async function updatePost(postId: string, content: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { error: 'Unauthorized' }
    if (!content.trim()) return { error: 'Content required' }

    // Verify ownership
    const { data: post } = await supabase
        .from('posts')
        .select('author_id')
        .eq('id', postId)
        .single()

    if (!post) return { error: 'Post not found' }
    if (post.author_id !== user.id) return { error: 'Unauthorized' }

    const { error } = await supabase
        .from('posts')
        .update({ content: content.trim() })
        .eq('id', postId)

    if (error) {
        console.error('Error updating post:', error)
        return { error: 'Failed to update post' }
    }

    revalidatePath('/')
    return { success: true }
}

export async function getMediaPosts(userId: string) {
    const supabase = await createClient()
    const adminRoleId = await getAdminRoleId()

    // 1. Fetch Posts w/ Images
    const { data: posts, error } = await supabase
        .from('posts')
        .select(`
            *,
            author:profiles!author_id (
                username,
                pz_username,
                avatar_url,
                discord_roles,
                equipped_border:marketplace_items!equipped_border_id(asset_url, metadata),
                equipped_banner:marketplace_items!equipped_banner_id(asset_url, metadata)
            ),
            likes:post_likes(reaction_type, user:profiles!user_id(
                username,
                pz_username,
                avatar_url,
                discord_roles,
                equipped_border:marketplace_items!equipped_border_id(asset_url, metadata),
                equipped_banner:marketplace_items!equipped_banner_id(asset_url, metadata)
            )),
            comments:post_comments(count)
        `)
        .eq('author_id', userId)
        .not('images', 'is', null) // Must have images array
        .order('created_at', { ascending: false })

    if (error || !posts) {
        console.error('Error fetching media posts:', error)
        return []
    }

    // Filter out posts with empty images array
    const mediaPosts = posts.filter((post: any) => Array.isArray(post.images) && post.images.length > 0)

    // 2. We don't need intense ranking/sharing resolution for the gallery, 
    //    but we DO need enough context to open the PostDetailDialog accurately.
    //    We'll do a simplified mapping just to resolve author details properly.

    const authorObj = mediaPosts.length > 0 ? (Array.isArray(mediaPosts[0].author) ? mediaPosts[0].author[0] : mediaPosts[0].author) : null
    const pzUser = authorObj?.pz_username
    
    let stats = null
    if (pzUser) {
        const { data: statsData } = await supabase
            .from('player_stats')
            .select('data')
            .eq('username', pzUser)
            .single()
        if (statsData) stats = statsData.data
    }
    
    // Resolve rank
    let rank = null
    if (authorObj) {
        rank = await getRankForUser(authorObj.pz_username)
    }

    const { data: { user } } = await supabase.auth.getUser()
    const currentUserId = user?.id

    let myLikes = new Map<string, string>()
    if (currentUserId && mediaPosts.length > 0) {
        const postIds = mediaPosts.map(p => p.id)
        const { data: likesData } = await supabase
            .from('post_likes')
            .select('post_id, reaction_type')
            .eq('user_id', currentUserId)
            .in('post_id', postIds)

        if (likesData) {
            likesData.forEach(l => myLikes.set(l.post_id, l.reaction_type))
        }
    }

    return mediaPosts.map((post: any) => {
        const auth = Array.isArray(post.author) ? post.author[0] : post.author
        const characterName = stats?.character?.name || auth?.pz_username || auth?.username || "Unknown Survivor"

        const displayAuthor = {
            ...auth,
            id: auth?.id || post.author_id,
            name: characterName,
            username: auth?.username || "unknown",
            routingId: auth?.pz_username || auth?.username,
            characterName: characterName,
            faction: stats?.faction?.tag,
            fallback: (characterName[0] || "?").toUpperCase(),
            equippedBorder: Array.isArray(auth?.equipped_border) ? auth.equipped_border[0] : auth?.equipped_border,
            banner: Array.isArray(auth?.equipped_banner) ? auth.equipped_banner[0] : auth?.equipped_banner,
            rank: rank,
            isAdmin: isAdmin(auth, adminRoleId)
        }

        return {
            ...post,
            likes: post.likes?.length || 0,
            reactions: (post.likes || []).map((like: any) => {
                // Minimal reaction mapping for the gallery dialog
                const userObj = Array.isArray(like.user) ? like.user[0] : like.user;
                return { ...like, user: userObj }
            }),
            comments: post.comments[0]?.count || 0,
            user_has_liked: myLikes.has(post.id),
            user_reaction: myLikes.get(post.id) || null,
            author: displayAuthor
        }
    })
}
