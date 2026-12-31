"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { getMediaPosts } from "@/app/actions/post-actions"
import { PostDetailsPanel } from "@/components/profile/post-details-panel"
import { GamerCard } from "@/components/ui/gamer-ui"
import { Image as ImageIcon, X, ChevronLeft, ChevronRight } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

interface MediaGalleryProps {
    userId: string
    currentUser: any
}

export function MediaGallery({ userId, currentUser }: MediaGalleryProps) {
    const [posts, setPosts] = useState<any[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null)

    useEffect(() => {
        async function fetchMedia() {
            try {
                const data = await getMediaPosts(userId)
                setPosts(data)
            } catch (error) {
                console.error("Failed to load media gallery:", error)
            } finally {
                setIsLoading(false)
            }
        }
        
        if (userId) {
            fetchMedia()
        }
    }, [userId])

    if (isLoading) {
        return (
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-1 sm:gap-2">
                {[...Array(10)].map((_, i) => (
                    <Skeleton key={i} className="aspect-square w-full rounded-md bg-white/5" />
                ))}
            </div>
        )
    }

    if (posts.length === 0) {
        return (
            <GamerCard className="min-h-[400px] flex flex-col items-center justify-center text-center p-8 bg-card/30">
                <div className="h-20 w-20 bg-blue-500/10 rounded-full flex items-center justify-center mb-6 ring-1 ring-blue-500/20 shadow-[0_0_30px_-10px_rgba(59,130,246,0.5)]">
                    <ImageIcon className="h-8 w-8 text-blue-500" />
                </div>
                <h3 className="text-xl font-bold mb-2 text-white">No Media Found</h3>
                <p className="text-muted-foreground max-w-sm mx-auto font-mono text-sm">
                    This survivor hasn't uploaded any screenshots or videos yet.
                </p>
            </GamerCard>
        )
    }

    // Flatten all images into a single array while keeping track of their parent post
    const galleryItems = posts.flatMap(post => 
        (post.images || []).map((imgUrl: string, index: number) => ({
            imgUrl,
            post,
            id: `${post.id}-${index}`
        }))
    )

    const closeLightbox = () => setSelectedIndex(null)
    const nextImage = () => setSelectedIndex(prev => (prev !== null ? (prev + 1) % galleryItems.length : null))
    const prevImage = () => setSelectedIndex(prev => (prev !== null ? (prev - 1 + galleryItems.length) % galleryItems.length : null))

    return (
        <>
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-1 sm:gap-2">
                {galleryItems.map((item, index) => (
                    <div 
                        key={item.id} 
                        className="relative aspect-square cursor-pointer group rounded-md overflow-hidden bg-white/5"
                        onClick={() => setSelectedIndex(index)}
                    >
                        <img 
                            src={item.imgUrl} 
                            alt="Gallery item"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            loading="lazy"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 pointer-events-none" />
                    </div>
                ))}
            </div>

            {/* Lightbox / Split View matching PostImageCollage */}
            <AnimatePresence>
                {selectedIndex !== null && (
                    <Dialog open={true} onOpenChange={closeLightbox}>
                        <DialogContent showCloseButton={false} className="max-w-[100vw] w-full h-[100dvh] p-0 bg-background/90 sm:backdrop-blur-2xl border-none overflow-hidden flex flex-col md:flex-row focus:outline-none sm:max-w-[95vw] sm:h-[95dvh]">
                            <DialogTitle className="sr-only">Image Preview</DialogTitle>

                            {/* Left Side: Image Viewer */}
                            <div className="relative flex items-center justify-center bg-black/20 w-full md:flex-1 h-[50vh] md:h-full min-w-0">
                                <div className="absolute top-4 right-4 z-30 flex gap-2 md:hidden">
                                    <button onClick={closeLightbox} className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>

                                <AnimatePresence mode="wait">
                                    <motion.img
                                        key={selectedIndex}
                                        src={galleryItems[selectedIndex].imgUrl}
                                        initial={{ opacity: 0, scale: 0.95 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.95 }}
                                        transition={{ duration: 0.2 }}
                                        className="absolute inset-0 w-full h-full object-contain p-2 md:p-12 drop-shadow-2xl"
                                    />
                                </AnimatePresence>

                                {/* Navigation Arrows */}
                                <button
                                    onClick={(e) => { e.stopPropagation(); prevImage(); }}
                                    className="absolute left-2 md:left-6 top-1/2 -translate-y-1/2 p-3 rounded-full bg-black/40 hover:bg-black/80 text-white transition-colors backdrop-blur-md z-20 group"
                                >
                                    <ChevronLeft className="h-6 w-6 opacity-70 group-hover:opacity-100 transition-opacity" />
                                </button>
                                <button
                                    onClick={(e) => { e.stopPropagation(); nextImage(); }}
                                    className="absolute right-2 md:right-6 top-1/2 -translate-y-1/2 p-3 rounded-full bg-black/40 hover:bg-black/80 text-white transition-colors backdrop-blur-md z-20 group"
                                >
                                    <ChevronRight className="h-6 w-6 opacity-70 group-hover:opacity-100 transition-opacity" />
                                </button>

                                {/* Counter */}
                                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-card border border-white/10 text-xs font-bold tracking-widest text-zinc-300 backdrop-blur-md z-20">
                                    {selectedIndex + 1} / {galleryItems.length}
                                </div>
                            </div>

                            {/* Right Side: Post Details */}
                            {galleryItems[selectedIndex].post && (
                                <div className="w-full md:w-[400px] lg:w-[480px] h-[50vh] md:h-full bg-card/20 md:border-l border-white/5 flex flex-col relative shadow-2xl z-40 overflow-hidden md:overflow-visible">
                                    <div className="absolute top-4 right-4 z-50 hidden md:flex gap-2">
                                        <button onClick={closeLightbox} className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition-colors">
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>
                                    <PostDetailsPanel
                                        post={galleryItems[selectedIndex].post}
                                        currentUser={currentUser}
                                        hideImages={true}
                                        isLightbox={true}
                                        className="pt-4 md:pt-[3rem] z-40 h-full"
                                    />
                                </div>
                            )}
                        </DialogContent>
                    </Dialog>
                )}
            </AnimatePresence>
        </>
    )
}
