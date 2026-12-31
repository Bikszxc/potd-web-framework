"use client"

import { siteConfig } from "@/lib/site-config"
import { motion, useScroll, useTransform } from "framer-motion"
import { Terminal, AlertTriangle, Radio, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import { useEffect, useState } from "react"
import { getServerStatus } from "@/app/actions/server-query"
import { toast } from "sonner"

// The last two words of the name get their own coloured line
const nameWords = siteConfig.name.split(" ")
const titleStart = nameWords.slice(0, -2).join(" ")
const titleEnd = nameWords.slice(-2).join(" ")

export function HeroSection() {
    const [serverData, setServerData] = useState<any>(null)
    const { scrollY } = useScroll()
    const opacity = useTransform(scrollY, [0, 300], [1, 0])
    const y = useTransform(scrollY, [0, 500], [0, 200])

    useEffect(() => {
        const fetchStatus = async () => {
            const result = await getServerStatus()
            if (result.success) setServerData(result.data)
        }
        fetchStatus()
        const interval = setInterval(fetchStatus, 30000)
        return () => clearInterval(interval)
    }, [])

    return (
        <section className="relative h-screen w-full overflow-hidden flex items-center justify-center">

            {/* BACKGROUND */}
            <motion.div style={{ y }} className="absolute inset-0 z-0 opacity-30 mix-blend-luminosity">
                <Image
                    src="/landing-hero-bg.webp"
                    alt="Wasteland"
                    fill
                    className="object-cover grayscale contrast-125 brightness-75"
                    priority
                />
            </motion.div>

            {/* Grid Overlay */}
            <div className="absolute inset-0 bg-[linear-gradient(rgba(0,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(0,255,255,0.05)_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none" />

            <div className="container mx-auto px-4 relative z-10 flex flex-col items-center">

                {/* TERMINAL HEADER */}
                <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="w-full max-w-4xl border border-[var(--color-retro-cyan)]/30 bg-black/60 backdrop-blur-sm p-2 mb-10 flex items-center justify-between font-mono text-xs text-[var(--color-retro-cyan)] uppercase"
                >
                    <div className="flex gap-4">
                        <span>SYS.ROOT.ACCESS</span>
                        <span className="animate-pulse">_CONNECTED</span>
                    </div>
                    <div>
                        SECURE_CHANNEL: ENCRYPTED
                    </div>
                </motion.div>

                {/* DISTRESS SIGNAL / TITLE */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5, ease: "circOut" }}
                    className="text-center mb-12"
                >
                    <div className="flex items-center justify-center gap-2 mb-4 text-[var(--color-retro-amber)] animate-flicker">
                        <AlertTriangle className="h-6 w-6" />
                        <span className="tracking-[0.5em] text-sm uppercase font-bold">Incoming Transmission</span>
                    </div>

                    <h1 className="text-6xl md:text-8xl lg:text-9xl font-display uppercase leading-[0.85] tracking-tighter text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]">
                        {titleStart && <>{titleStart}<br /></>}
                        <span className="text-transparent bg-clip-text bg-gradient-to-b from-[var(--color-retro-cyan)] to-[var(--color-retro-magenta)] text-glow-cyan">{titleEnd}</span>
                    </h1>
                </motion.div>

                {/* TYPEWRRITER SUBTEXT */}
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5 }}
                    className="max-w-2xl text-center mb-12"
                >
                    <p className="text-lg md:text-xl text-[var(--color-retro-cyan)]/80 font-share leading-relaxed border-l-2 border-[var(--color-retro-amber)] pl-4 text-left">
                        <span className="opacity-50 mr-2">{`>`}</span>
                        The world has gone silent. Only the strong survive.
                        <br />
                        <span className="opacity-50 mr-2">{`>`}</span>
                        Join the elite survival community. Authenticate now.
                    </p>
                </motion.div>

                {/* ACTION MODULE */}
                <motion.div
                    initial={{ opacity: 0, y: 50 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.8 }}
                    className="flex flex-col items-center gap-6"
                >
                    <Button
                        size="lg"
                        className="h-16 px-12 text-xl font-bold rounded-none bg-[var(--color-retro-amber)] text-black hover:bg-[var(--color-retro-amber)]/90 border-2 border-transparent hover:border-white shadow-[0_0_20px_rgba(255,176,0,0.4)] transition-all font-display uppercase tracking-widest clip-path-polygon"
                        onClick={() => document.getElementById('join-section')?.scrollIntoView({ behavior: 'smooth' })}
                    >
                        <Terminal className="mr-3 h-6 w-6" />
                        Initialize System
                    </Button>

                    <div className="flex gap-8 text-xs font-mono text-[var(--color-retro-magenta)] uppercase tracking-wider">
                        <div className="flex items-center gap-2">
                            <Radio className="h-4 w-4 animate-pulse" />
                            Status: {serverData ? 'ONLINE' : 'SCANNING...'}
                        </div>
                        <div>
                            Survivors: {serverData ? `${serverData.numplayers}/${serverData.maxplayers}` : '000/000'}
                        </div>
                    </div>
                </motion.div>

            </div>

            {/* DECORATIVE CORNER ELEMENTS */}
            <div className="absolute top-10 left-10 w-32 h-32 border-l-2 border-t-2 border-[var(--color-retro-cyan)]/30 rounded-tl-3xl pointer-events-none" />
            <div className="absolute top-10 right-10 w-32 h-32 border-r-2 border-t-2 border-[var(--color-retro-cyan)]/30 rounded-tr-3xl pointer-events-none" />
            <div className="absolute bottom-10 left-10 w-32 h-32 border-l-2 border-b-2 border-[var(--color-retro-cyan)]/30 rounded-bl-3xl pointer-events-none" />
            <div className="absolute bottom-10 right-10 w-32 h-32 border-r-2 border-b-2 border-[var(--color-retro-cyan)]/30 rounded-br-3xl pointer-events-none" />

            {/* BOTTOM FADE-TO-BLACK — blends hero into the GSAP section */}
            <div className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-b from-transparent to-black pointer-events-none z-20" />

            {/* SCROLL INDICATOR */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.5 }}
                className="absolute bottom-8 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1"
            >
                <span className="font-mono text-[10px] text-[var(--color-retro-cyan)]/50 uppercase tracking-widest">Scroll</span>
                <motion.div
                    animate={{ y: [0, 8, 0] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                >
                    <ChevronDown className="w-5 h-5 text-[var(--color-retro-cyan)]/40" />
                </motion.div>
            </motion.div>

        </section>
    )
}
