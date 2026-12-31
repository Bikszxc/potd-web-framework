"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { DecorationRenderer } from "@/components/profile/decoration-renderer"
import { cn } from "@/lib/utils"

import { useState } from "react"

interface ProfileAvatarProps {
    src?: string | null
    border?: {
        asset_url: string
        metadata?: any
    } | null
    fallback?: string
    className?: string
    children?: React.ReactNode // For overlays like "Edit" buttons
    animateOnHover?: boolean
    externalHover?: boolean
}

export function ProfileAvatar({ src, border, fallback = "U", className, children, animateOnHover = true, externalHover = false }: ProfileAvatarProps) {
    const [isHovered, setIsHovered] = useState(false)

    return (
        <div
            className={cn("relative group group/avatar", className)}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >

            {/* BORDER RENDERING (Outside Avatar clipping) */}
            {border && (
                <div
                    className="absolute inset-[-15%] z-20 pointer-events-none select-none"
                    style={{
                        transformOrigin: 'center center'
                    }}
                >
                    <DecorationRenderer
                        src={border.asset_url}
                        metadata={border.metadata}
                        animatedOnHover={animateOnHover}
                        hovering={isHovered || externalHover}
                    />
                </div>
            )}

            {/* Main Avatar */}
            <Avatar className="relative w-full h-full border-background/80 shadow-2xl rounded-full ring-1 ring-white/10 z-10 bg-zinc-900 transition-all duration-500">
                <AvatarImage
                    src={src || ""}
                    className={cn(
                        "object-cover transition-opacity duration-500",
                        !src ? "opacity-0" : "opacity-100"
                    )}
                />
                <AvatarFallback>{fallback}</AvatarFallback>

                {/* Overlays (Edit Buttons, etc) */}
                {children}
            </Avatar>
        </div>
    )
}
