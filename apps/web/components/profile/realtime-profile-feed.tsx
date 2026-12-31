"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { createClient } from "@/utils/supabase/client"
import { GamerPostCard } from "@/components/profile/gamer-post-card"
import { PostSkeleton } from "@/components/profile/post-skeleton"
import { formatDistanceToNow } from "date-fns"
import { getPost, getPosts } from "@/app/actions/post-actions"

interface RealtimeProfileFeedProps {
    initialPosts: any[]
    userId: string
    currentUser: any
}

export function RealtimeProfileFeed({ initialPosts, userId, currentUser }: RealtimeProfileFeedProps) {
    const LIMIT = 5
    const [posts, setPosts] = useState(() => {
        // Ensure posts have type/data if they were part of initialFetch (they should be if actions were updated or if select * works)
        return initialPosts.length > LIMIT ? initialPosts.slice(0, LIMIT) : initialPosts
    })
    const [page, setPage] = useState(1)
    const [hasMore, setHasMore] = useState(initialPosts.length > LIMIT)
    const [isLoading, setIsLoading] = useState(false)
    const observerTarget = useRef(null)
    const supabase = createClient()

    const loadMorePosts = useCallback(async () => {
        if (isLoading || !hasMore) return
        setIsLoading(true)

        try {
            const nextPage = page + 1
            const fetchedPosts = await getPosts(userId, nextPage, LIMIT + 1) // Fetch LIMIT + 1 (peek)

            const hasNextPage = fetchedPosts.length > LIMIT
            const newPosts = hasNextPage ? fetchedPosts.slice(0, LIMIT) : fetchedPosts

            if (!hasNextPage) {
                setHasMore(false)
            }

            if (newPosts.length > 0) {
                setPosts(prev => {
                    const existingIds = new Set(prev.map(p => p.id))
                    const uniqueNewPosts = newPosts.filter(p => !existingIds.has(p.id))
                    return [...prev, ...uniqueNewPosts]
                })
                setPage(nextPage)
            }
        } catch (error) {
            console.error("Failed to load more posts:", error)
        } finally {
            setIsLoading(false)
        }
    }, [page, isLoading, hasMore, userId])

    useEffect(() => {
        const observer = new IntersectionObserver(
            entries => {
                if (entries[0].isIntersecting) {
                    loadMorePosts()
                }
            },
            { threshold: 0.1, rootMargin: '800px' }
        )

        if (observerTarget.current) {
            observer.observe(observerTarget.current)
        }

        return () => {
            if (observerTarget.current) {
                observer.unobserve(observerTarget.current)
            }
        }
    }, [loadMorePosts])

    useEffect(() => {
        // channel for insertion/deletion
        const channel = supabase.channel(`profile-posts-realtime-${userId}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'posts',
                    filter: `author_id=eq.${userId}`
                },
                async (payload) => {
                    // console.log("[RealtimeFeed] INSERT payload:", payload)
                    const newPostId = payload.new.id
                    if (newPostId) {
                        const newPost = await getPost(newPostId)
                        if (newPost) {
                            setPosts(prev => {
                                if (prev.some(p => p.id === newPost.id)) return prev
                                return [newPost, ...prev]
                            })
                        }
                    }
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'DELETE',
                    schema: 'public',
                    table: 'posts',
                    // Removed filter because DELETE payload usually only contains ID (unless replica identity full)
                },
                (payload) => {
                    //console.log("[RealtimeFeed] DELETE payload:", payload)
                    setPosts(prev => prev.filter(p => p.id !== payload.old.id))
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'posts',
                    filter: `author_id=eq.${userId}`
                },
                async (payload) => {
                    // console.log("[RealtimeFeed] UPDATE payload:", payload)
                    // We can either fetch the full post or just update content if that's what changed. 
                    // Safest is to fetch to get expanding relations if needed, but for content update local patch is faster.
                    // However, getPost helper stitches relations (author, etc) so it is better to reuse.
                    const updatedPost = await getPost(payload.new.id)
                    if (updatedPost) {
                        setPosts(prev => prev.map(p => p.id === updatedPost.id ? updatedPost : p))
                    }
                }
            )
            .subscribe((status) => {
                // console.log("[RealtimeFeed] Subscription status:", status)
            })

        return () => {
            supabase.removeChannel(channel)
        }
    }, [userId, supabase])

    return (
        <div className="space-y-2 lg:space-y-4">
            {posts.length > 0 ? (
                <>
                    {posts.map((post: any) => (
                        <GamerPostCard
                            key={post.id}
                            id={post.id}
                            author={{
                                name: post.author.characterName?.trim() || post.author.pz_username || post.author.username || "Unknown Survivor",
                                username: `@${post.author.username}`,
                                routingId: post.author.pz_username,
                                faction: post.author.faction,
                                avatarUrl: post.author.avatar_url,
                                fallback: (post.author.characterName || post.author.pz_username || post.author.username || "?").slice(0, 2).toUpperCase(),
                                role: "Survivor",
                                id: post.author_id,
                                equippedBorder: post.author.equippedBorder,
                                banner: post.author.banner,
                                rank: post.author.rank, // Pass the rank!
                                isAdmin: post.author.isAdmin
                            }}
                            content={post.content}
                            timestamp={formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
                            stats={{
                                likes: post.likes,
                                comments: post.comments
                            }}
                            images={post.images}
                            userHasLiked={post.user_has_liked}
                            userReaction={post.user_reaction}
                            reactions={post.reactions}
                            sharedPost={post.shared_post}
                            currentUser={currentUser}
                            delay={0.1}
                            type={post.type}
                            data={post.data}
                            createdAt={post.created_at}
                        />
                    ))}

                    {/* Infinite Scroll Loader */}
                    {hasMore && (
                        <div ref={observerTarget} className="space-y-4 pt-2">
                            <PostSkeleton />
                            <PostSkeleton />
                        </div>
                    )}
                </>
            ) : (
                <div className="text-center py-12 border border-dashed border-white/10 rounded-xl bg-white/5">
                    <p className="text-zinc-500 font-mono text-sm">No transmissions detected.</p>
                </div>
            )}
        </div>
    )
}
