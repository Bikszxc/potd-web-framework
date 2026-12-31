"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ArrowUp } from "lucide-react"

interface ProfileScrollHeaderProps {
    profile: any
    characterName: string
    pzUser: string
    factionTag?: string
}

export function ProfileScrollHeader({ profile, characterName, pzUser, factionTag }: ProfileScrollHeaderProps) {
    const [isVisible, setIsVisible] = useState(false)

    useEffect(() => {
        const handleScroll = () => {
            const show = window.scrollY > 350
            setIsVisible(show)
        }
        window.addEventListener('scroll', handleScroll)
        return () => window.removeEventListener('scroll', handleScroll)
    }, [])

    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: "smooth" })
    }

    return (
        <div className="sticky top-1 sm:top-4 left-15 sm:left-0 z-50 h-0 w-[85vw] sm:w-[80vw] mx-auto">
            <AnimatePresence>
                {isVisible && (
                    <motion.div
                        initial={{ y: -50, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -50, opacity: 0 }}
                        transition={{ type: "spring", stiffness: 260, damping: 20 }}
                        className="absolute top-0 left-0 right-0 h-16 bg-background/80 backdrop-blur-xl border border-white/5 rounded-2xl shadow-2xl flex items-center justify-between px-4 overflow-hidden"
                    >
                        <div className="flex items-center gap-3">
                            <Avatar className="h-9 w-9 border border-white/10 ring-2 ring-transparent transition-all">
                                <AvatarImage src={profile?.avatar_url || ""} />
                                <AvatarFallback className="bg-primary/20 text-primary font-bold text-xs">
                                    {pzUser.slice(0, 2).toUpperCase()}
                                </AvatarFallback>
                            </Avatar>

                            <div className="flex flex-col md:flex-row md:items-center md:gap-3">
                                <span className="text-sm font-bold text-white leading-none">
                                    {characterName?.trim() || pzUser}
                                </span>

                                <div className="flex items-center gap-2 mt-0.5 md:mt-0">
                                    <span className="px-1.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] text-muted-foreground font-mono uppercase tracking-wider leading-none">
                                        @{pzUser}
                                    </span>

                                    {factionTag && (
                                        <Badge variant="outline" className="hidden md:flex px-1.5 py-0.5 rounded-full text-[10px] text-yellow-400 border-yellow-500/30 bg-yellow-500/5 font-mono uppercase tracking-wider leading-none">
                                            {factionTag}
                                        </Badge>
                                    )}
                                </div>
                            </div>
                        </div>

                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={scrollToTop}
                            className="h-9 w-9 text-muted-foreground hover:text-white hover:bg-white/10 rounded-full"
                        >
                            <ArrowUp className="h-4 w-4" />
                        </Button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
