"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { createClient } from "@/utils/supabase/client"
import { GamerPostCard } from "@/components/profile/gamer-post-card"
import { PostSkeleton } from "@/components/profile/post-skeleton"
import { formatDistanceToNow } from "date-fns"
import { getPosts, markPostAsSeen, getPost } from "@/app/actions/post-actions"

interface FactionFeedProps {
    factionId: string
    factionName: string // Used for official post author display
    factionAvatar?: string | null
    initialPosts?: any[]
    currentUser: any
}

export function FactionFeed({ factionId, factionName, factionAvatar, initialPosts = [], currentUser }: FactionFeedProps) {
    const LIMIT = 5
    const [posts, setPosts] = useState(() => {
        return initialPosts.length > LIMIT ? initialPosts.slice(0, LIMIT) : initialPosts
    })
    const [page, setPage] = useState(1)
    const [hasMore, setHasMore] = useState(initialPosts.length > LIMIT)
    const [isLoading, setIsLoading] = useState(false)
    const observerTarget = useRef(null)
    const seenObserver = useRef<IntersectionObserver | null>(null)
    const supabase = createClient()

    const loadMorePosts = useCallback(async () => {
        if (isLoading || !hasMore) return
        setIsLoading(true)

        try {
            const nextPage = page + 1
            // Pass factionId to getPosts
            const fetchedPosts = await getPosts(null, nextPage, LIMIT + 1, 'all', factionId)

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
    }, [page, isLoading, hasMore, factionId])

    // Infinite Scroll Observer
    useEffect(() => {
        const observer = new IntersectionObserver(
            entries => {
                if (entries[0].isIntersecting) {
                    loadMorePosts()
                }
            },
            { threshold: 0.1, rootMargin: '1000px' }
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

    // Realtime Subscriptions
    useEffect(() => {
        // We filter INSERTs/UPDATEs by faction_id if possible, or filter client side.
        // Postgres changes filter supports column equality.
        const channel = supabase.channel(`faction-${factionId}-posts`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'posts',
                    filter: `faction_id=eq.${factionId}`
                },
                async (payload) => {
                    // Start of Selection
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
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [supabase, factionId])

    return (
        <div className="space-y-4">
            {posts.length > 0 ? (
                <>
                    {posts.map((post: any) => (
                        <GamerPostCard
                            key={post.id}
                            id={post.id}
                            author={{
                                ...post.author,
                                equippedBorder: post.author.equippedBorder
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
                            type={post.type}
                            data={post.data}
                            createdAt={post.created_at}
                            postedBy={post.posted_by}
                        />
                    ))}
                    {hasMore && (
                        <div ref={observerTarget} className="space-y-4 pt-2">
                            <PostSkeleton />
                        </div>
                    )}
                </>
            ) : (
                <div className="text-center py-12 border border-dashed border-white/10 rounded-xl bg-white/5">
                    <p className="text-zinc-500 font-mono text-sm">No transmissions on this frequency.</p>
                </div>
            )}
        </div>
    )
}
