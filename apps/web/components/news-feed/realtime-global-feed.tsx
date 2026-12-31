"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { createClient } from "@/utils/supabase/client"
import { GamerPostCard } from "@/components/profile/gamer-post-card"
import { PostSkeleton } from "@/components/profile/post-skeleton"
import { formatDistanceToNow } from "date-fns"
import { getPost, getPosts, markPostAsSeen } from "@/app/actions/post-actions"

interface RealtimeGlobalFeedProps {
    initialPosts: any[]
    currentUser: any
    filter?: 'all' | 'posts' | 'system'
}

export function RealtimeGlobalFeed({ initialPosts, currentUser, filter = 'all' }: RealtimeGlobalFeedProps) {
    const LIMIT = 5
    const [posts, setPosts] = useState(() => {
        // Ensure posts have type/data if they were part of initialFetch
        return initialPosts.length > LIMIT ? initialPosts.slice(0, LIMIT) : initialPosts
    })
    const [page, setPage] = useState(1)
    const [hasMore, setHasMore] = useState(initialPosts.length > LIMIT)
    const [isLoading, setIsLoading] = useState(false)
    const observerTarget = useRef(null)
    const seenObserver = useRef<IntersectionObserver | null>(null)
    const supabase = createClient()

    // Reset handled by parent key={filter}, preventing reset on revalidatePath


    const loadMorePosts = useCallback(async () => {
        if (isLoading || !hasMore) return
        setIsLoading(true)

        try {
            const nextPage = page + 1
            const fetchedPosts = await getPosts(null, nextPage, LIMIT + 1, filter) // null for global, with filter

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
    }, [page, isLoading, hasMore])

    // Infinite Scroll Observer
    useEffect(() => {
        const observer = new IntersectionObserver(
            entries => {
                if (entries[0].isIntersecting) {
                    loadMorePosts()
                }
            },
            {
                threshold: 0.1,
                rootMargin: '1000px'
            }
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

    // View Tracking Observer
    useEffect(() => {
        if (!currentUser) return

        seenObserver.current = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        const postId = entry.target.getAttribute('data-post-id')
                        if (postId) {
                            markPostAsSeen(postId)
                            // Unobserve after marking as seen to avoid redundant calls
                            seenObserver.current?.unobserve(entry.target)
                        }
                    }
                })
            },
            { threshold: 0.5 } // 50% visible means "seen"
        )

        return () => {
            seenObserver.current?.disconnect()
        }
    }, [currentUser])

    // Realtime Subscriptions
    useEffect(() => {
        // channel for all global posts
        const channel = supabase.channel(`global-posts-realtime`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'posts',
                },
                async (payload) => {
                    // console.log("[GlobalFeed] INSERT payload:", payload)
                    const newPostId = payload.new.id
                    if (newPostId) {
                        const newPost = await getPost(newPostId)
                        if (newPost) {
                            // Check filter
                            const matchesFilter =
                                filter === 'all' ||
                                (filter === 'posts' && (!newPost.type || newPost.type === 'post')) ||
                                (filter === 'system' && (newPost.type === 'death_log' || newPost.type?.startsWith('leaderboard')))

                            if (matchesFilter) {
                                setPosts(prev => {
                                    if (prev.some(p => p.id === newPost.id)) return prev
                                    return [newPost, ...prev]
                                })
                            }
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
                },
                (payload) => {
                    // console.log("[GlobalFeed] DELETE payload:", payload)
                    setPosts(prev => prev.filter(p => p.id !== payload.old.id))
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'posts',
                },
                async (payload) => {
                    // console.log("[GlobalFeed] UPDATE payload:", payload)
                    const updatedPost = await getPost(payload.new.id)
                    if (updatedPost) {
                        setPosts(prev => prev.map(p => p.id === updatedPost.id ? updatedPost : p))
                    }
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [supabase])

    return (
        <div className="space-y-4">
            {posts.length > 0 ? (
                <>
                    {posts.map((post: any) => (
                        <div
                            key={post.id}
                            data-post-id={post.id}
                            ref={(el) => {
                                if (el && !post.is_seen) {
                                    seenObserver.current?.observe(el)
                                }
                            }}
                        >
                            <GamerPostCard
                                id={post.id}
                                author={{
                                    name: post.author.characterName?.trim() || post.author.pz_username || post.author.username || "Unknown Survivor",
                                    username: `@${post.author.username}`,
                                    routingId: post.author.routingId,
                                    faction: post.author.faction,
                                    avatarUrl: post.author.avatar_url,
                                    fallback: (post.author.characterName?.trim() || post.author.pz_username || post.author.username || "?").slice(0, 2).toUpperCase(),
                                    role: "Survivor",
                                    id: post.author_id,
                                    equippedBorder: post.author.equippedBorder,
                                    banner: post.author.banner,
                                    rank: post.author.rank,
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
                                postedBy={post.posted_by}
                            />
                        </div>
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
                    <p className="text-zinc-500 font-mono text-sm">No transmissions detected in this sector.</p>
                </div>
            )}
        </div>
    )
}
