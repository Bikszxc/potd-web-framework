'use client'

import { PostDetailsPanel } from "./post-details-panel"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"

interface PostViewProps {
    post: any
    initialComments: any[]
    currentUser: any
}

export function PostView({ post, initialComments, currentUser }: PostViewProps) {
    const router = useRouter()

    return (
        <div className="max-w-3xl mx-auto w-full min-h-screen pb-8">
            {/* Header / Back */}
            <div className="sticky top-0 z-30 mb-6 rounded-xl overflow-hidden border border-white/5 shadow-2xl">
                <div className="absolute inset-0 bg-background/80 backdrop-blur-md" />
                <div className="relative p-4 flex items-center gap-4">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => router.back()}
                        className="text-zinc-400 hover:text-white hover:bg-white/10"
                    >
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <div className="flex flex-col">
                        <h1 className="text-sm font-bold text-white uppercase tracking-widest">
                            Signal Details
                        </h1>
                        <span className="text-[10px] text-zinc-500 font-mono">
                            ID: {post.id.slice(0, 8)}...
                        </span>
                    </div>
                </div>
            </div>

            <PostDetailsPanel
                post={post}
                initialComments={initialComments}
                currentUser={currentUser}
                isLightbox={false}
            />
        </div>
    )
}
