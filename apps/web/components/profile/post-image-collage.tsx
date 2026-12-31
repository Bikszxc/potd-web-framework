"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { ChevronLeft, ChevronRight, X } from "lucide-react"
import { cn } from "@/lib/utils"
// import { PostDetailsPanel } from "./post-details-panel" // We need to dynamic import or just import normally? Normal is fine.
import { PostDetailsPanel } from "./post-details-panel"

interface PostImageCollageProps {
    images: string[]
    className?: string
    post?: any
    currentUser?: any
}

export function PostImageCollage({ images, className, post, currentUser }: PostImageCollageProps) {
    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

    if (!images || images.length === 0) return null

    const openLightbox = (index: number) => setLightboxIndex(index)
    const closeLightbox = () => setLightboxIndex(null)
    const nextImage = () => setLightboxIndex(prev => (prev !== null ? (prev + 1) % images.length : null))
    const prevImage = () => setLightboxIndex(prev => (prev !== null ? (prev - 1 + images.length) % images.length : null))

    return (
        <>
            <div className={cn("overflow-hidden rounded-xl border border-white/10 mt-3", className)}>
                {/* 1 Image */}
                {images.length === 1 && (
                    <div
                        onClick={() => openLightbox(0)}
                        className="aspect-video w-full h-full cursor-pointer relative group"
                    >
                        <img src={images[0]} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    </div>
                )}

                {/* 2 Images */}
                {images.length === 2 && (
                    <div className="grid grid-cols-2 h-64">
                        {images.map((img, i) => (
                            <div
                                key={i}
                                onClick={() => openLightbox(i)}
                                className={cn(
                                    "h-full cursor-pointer relative group overflow-hidden",
                                    i === 0 ? "border-r border-white/10" : ""
                                )}
                            >
                                <img src={img} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                            </div>
                        ))}
                    </div>
                )}

                {/* 3 Images: 1 Left (Big), 2 Right (Stacked) */}
                {images.length === 3 && (
                    <div className="grid grid-cols-2 h-64">
                        <div
                            onClick={() => openLightbox(0)}
                            className="h-full cursor-pointer relative group overflow-hidden border-r border-white/10"
                        >
                            <img src={images[0]} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                        </div>
                        <div className="grid grid-rows-2 h-full">
                            {images.slice(1).map((img, i) => (
                                <div
                                    key={i + 1}
                                    onClick={() => openLightbox(i + 1)}
                                    className={cn(
                                        "w-full h-full cursor-pointer relative group overflow-hidden",
                                        i === 0 ? "border-b border-white/10" : ""
                                    )}
                                >
                                    <img src={img} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* 4 Images: 2x2 Grid */}
                {images.length === 4 && (
                    <div className="grid grid-cols-2 grid-rows-2 h-64">
                        {images.map((img, i) => (
                            <div
                                key={i}
                                onClick={() => openLightbox(i)}
                                className={cn(
                                    "h-full cursor-pointer relative group overflow-hidden border-white/10",
                                    i === 0 && "border-r border-b",
                                    i === 1 && "border-b",
                                    i === 2 && "border-r"
                                )}
                            >
                                <img src={img} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                            </div>
                        ))}
                    </div>
                )}

                {/* 5+ Images */}
                {images.length >= 5 && (
                    <div className="flex flex-col h-80">
                        {/* Top Row: 2 Images */}
                        <div className="grid grid-cols-2 flex-1 h-1/2 border-b border-white/10">
                            {[0, 1].map((i) => (
                                <div
                                    key={i}
                                    onClick={() => openLightbox(i)}
                                    className={cn(
                                        "h-full cursor-pointer relative group overflow-hidden",
                                        i === 0 ? "border-r border-white/10" : ""
                                    )}
                                >
                                    <img src={images[i]} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                                </div>
                            ))}
                        </div>
                        {/* Bottom Row: 3 Images */}
                        <div className="grid grid-cols-3 flex-1 h-1/2">
                            {[2, 3, 4].map((i, index) => (
                                <div
                                    key={i}
                                    onClick={() => openLightbox(i)}
                                    className={cn(
                                        "h-full cursor-pointer relative group overflow-hidden",
                                        index < 2 ? "border-r border-white/10" : ""
                                    )}
                                >
                                    <img src={images[i]} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />

                                    {/* Overlay for +More */}
                                    {i === 4 && images.length > 5 && (
                                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-sm group-hover:bg-black/50 transition-colors">
                                            <span className="text-xl font-bold text-white">+{images.length - 4}</span>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Lightbox / Split View */}
            <AnimatePresence>
                {lightboxIndex !== null && (
                    <Dialog open={true} onOpenChange={closeLightbox}>
                        <DialogContent showCloseButton={false} className="max-w-[100vw] w-full h-[100dvh] p-0 bg-background/90 sm:backdrop-blur-2xl border-none overflow-hidden flex flex-col md:flex-row focus:outline-none sm:max-w-[95vw] sm:h-[95dvh]">
                            <DialogTitle className="sr-only">Image Preview</DialogTitle>

                            {/* Left Side: Image Viewer (Bigger portion) */}
                            <div className="relative flex items-center justify-center bg-black/20 w-full md:flex-1 h-[50vh] md:h-full min-w-0">
                                <div className="absolute top-4 right-4 z-30 flex gap-2 md:hidden">
                                    <button onClick={closeLightbox} className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>

                                <AnimatePresence mode="wait">
                                    <motion.img
                                        key={lightboxIndex}
                                        src={images[lightboxIndex]}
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
                                    {lightboxIndex + 1} / {images.length}
                                </div>
                            </div>

                            {/* Right Side: Post Details */}
                            {post && (
                                <div className="w-full md:w-[400px] lg:w-[480px] h-[50vh] md:h-full bg-card/20 md:border-l border-white/5 flex flex-col relative shadow-2xl z-40 overflow-hidden md:overflow-visible">
                                    <div className="absolute top-4 right-4 z-50 hidden md:flex gap-2">
                                        <button onClick={closeLightbox} className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition-colors">
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>
                                    <PostDetailsPanel
                                        post={post}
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
