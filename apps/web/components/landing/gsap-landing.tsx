"use client"

import { siteConfig } from "@/lib/site-config"
import { useRef } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { Shield, Cpu, Radio, Trophy, Power, Terminal, Crosshair, Wallet } from "lucide-react"
import Image from "next/image"

gsap.registerPlugin(ScrollTrigger)

interface LeaderboardEntry {
    rank: number
    username: string
    characterName?: string
    points: number
    factionTag?: string
}

interface RewardRule {
    rank_start: number
    rank_end: number | null
    descriptions: string[]
}

interface SeasonRewards {
    overall?: RewardRule[]
    earners?: RewardRule[]
    factions?: RewardRule[]
}

interface GSAPLandingProps {
    season?: { name: string; logoUrl?: string | null } | null
    leaderboard?: LeaderboardEntry[]
    rewards?: SeasonRewards | null
}

const fallbackLeaderboard: LeaderboardEntry[] = Array.from({ length: 25 }, (_, i) => ({
    rank: i + 1,
    username: `SURVIVOR_${String(100 + i).padStart(3, "0")}`,
    points: 15000 - i * 500,
}))

function formatRankLabel(rule: RewardRule): string {
    if (rule.rank_end === null || rule.rank_end === rule.rank_start) {
        return `#${rule.rank_start}`
    }
    return `#${rule.rank_start}-${rule.rank_end}`
}

function formatRankTitle(rule: RewardRule): string {
    if (rule.rank_end === null || rule.rank_end === rule.rank_start) {
        const n = rule.rank_start
        const suffix = n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'
        return `${n}${suffix} Place`
    }
    return `Ranks ${rule.rank_start}–${rule.rank_end}`
}

export function GSAPLanding({ season, leaderboard = [], rewards }: GSAPLandingProps) {
    const container = useRef<HTMLDivElement>(null)
    const s1 = useRef<HTMLDivElement>(null)
    const s2 = useRef<HTMLDivElement>(null)
    const s3 = useRef<HTMLDivElement>(null)
    const s4 = useRef<HTMLDivElement>(null)
    const s5 = useRef<HTMLDivElement>(null)
    const s6 = useRef<HTMLDivElement>(null)

    useGSAP(() => {
        if (!container.current) return

        /* ── INITIAL STATES ────────────────────────────────────── */
        // Scene 1: visible, but image clipped to a thin vertical line
        gsap.set(".s1-power-line", { scaleX: 1, scaleY: 1, opacity: 1 })
        gsap.set(".s1-image", { clipPath: "inset(0 80% 0 0)" })
        gsap.set(".s1-text", { x: -80, opacity: 0 })

        // Scenes 2-6: fully hidden with autoAlpha
        gsap.set(s2.current, { autoAlpha: 0, yPercent: 100 })
        gsap.set(s3.current, { autoAlpha: 0 })
        gsap.set(s4.current, { autoAlpha: 0 })
        gsap.set(s5.current, { autoAlpha: 0 })
        gsap.set(s6.current, { autoAlpha: 0 })

        // Scene 2 internals
        gsap.set(".s2-col", { y: 200, opacity: 0 })
        gsap.set(".s2-tooltip", { scale: 0, opacity: 0 })

        // Scene 3 internals
        gsap.set(".s3-title", { opacity: 0, y: 40 })
        gsap.set(".s3-card", { opacity: 0, y: 60, scale: 0.95 })
        gsap.set(".s3-card-text", { opacity: 0, y: 20 })

        // Scene 4 internals
        gsap.set(".s4-sweep", { rotation: 0 })
        gsap.set(".s4-meter", { height: "0%" })
        gsap.set(".s4-zone", { opacity: 0 })

        // Scene 5 internals — hide phase containers
        gsap.set(".s5-phase-1", { autoAlpha: 1 })
        gsap.set(".s5-phase-2", { autoAlpha: 0 })
        gsap.set(".s5-phase-3", { autoAlpha: 0 })
        gsap.set(".s5-title", { opacity: 0, scale: 0.6 })
        gsap.set(".s5-subtitle", { opacity: 0, y: 30 })

        gsap.set(".s5-podium-1", { opacity: 0, y: 80 })
        gsap.set(".s5-podium-2", { opacity: 0, x: -100 })
        gsap.set(".s5-podium-3", { opacity: 0, x: 100 })
        gsap.set(".s5-podium-rest", { opacity: 0, y: 40 })
        gsap.set(".s5-reward-card", { opacity: 0, scale: 0.7, y: 50 })
        gsap.set(".s5-rewards-title", { opacity: 0, y: 20 })

        // Scene 6 internals
        gsap.set(".s6-line", { scaleX: 0 })
        gsap.set(".s6-content", { opacity: 0, y: 40 })

        /* ── MASTER TIMELINE ───────────────────────────────────── */
        const tl = gsap.timeline({
            scrollTrigger: {
                trigger: container.current,
                start: "top top",
                end: "+=800%",
                pin: true,
                scrub: 1.5,
                anticipatePin: 1,
            },
        })

        // TIMELINE: 14 units → 800vh scroll → each unit ≈ 57vh
        // S1: 0–2 | S2: 2–4 | S3: 4–6.5 | S4: 6.5–8.5 | S5: 8.5–12.5 | S6: 12.5–14

        // ═══════════════════════════════════════════════════════
        // SCENE 1: STABILITY PROTOCOL  (0 → 2)
        // "Powers on" via vertical white line → expands into full image.
        // Text slides from left. Image zooms 1.0 → 1.1.
        // ═══════════════════════════════════════════════════════
        // Power-on: expand clip from center line to full
        tl.to(".s1-image", { clipPath: "inset(0 0% 0 0%)", duration: 0.4, ease: "power2.out" }, 0)
        // Text slides in from the left
        tl.to(".s1-text", { x: 0, opacity: 1, duration: 0.5, ease: "power2.out" }, 0.3)
        // Slow zoom throughout
        tl.to(".s1-image-inner", { scale: 1.1, duration: 2, ease: "none" }, 0)
        // EXIT: Shutter collapse (scaleY to 0)
        tl.to(s1.current, { scaleY: 0, autoAlpha: 0, duration: 0.3, ease: "power3.in" }, 1.8)

        // ═══════════════════════════════════════════════════════
        // SCENE 2: SYSTEM OVERHAUL  (2 → 4)
        // 3 columns slide up at different speeds (parallax).
        // "Truck" tooltip pops. "Weapon" rotates as 3D inspect.
        // ═══════════════════════════════════════════════════════
        tl.to(s2.current, { autoAlpha: 1, yPercent: 0, duration: 0.5, ease: "power2.out" }, 1.6)
        // Columns stagger (different speeds = parallax)
        tl.to(".s2-col-1", { y: 0, opacity: 1, duration: 0.5 }, 2.0)
        tl.to(".s2-col-2", { y: 0, opacity: 1, duration: 0.5 }, 2.15)
        tl.to(".s2-col-3", { y: 0, opacity: 1, duration: 0.5 }, 2.3)
        // Weapon "3D inspect" rotation
        tl.to(".s2-weapon", { rotateY: 20, duration: 1.5, ease: "power1.inOut" }, 2.2)
        // Truck tooltip pops
        tl.to(".s2-tooltip", { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(2)" }, 3.0)
        // EXIT
        tl.to(s2.current, { autoAlpha: 0, duration: 0.3 }, 3.8)

        // ═══════════════════════════════════════════════════════
        // SCENE 3: COMMUNITY EVENTS  (4 → 6.5)
        // Title fades in, then each event card appears one-by-one.
        // ═══════════════════════════════════════════════════════
        tl.to(s3.current, { autoAlpha: 1, duration: 0.3 }, 3.8)
        // Title appears
        tl.to(".s3-title", { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, 4.0)

        // Card 1: Storyline Event
        tl.to(".s3-card-1", { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "power2.out" }, 4.4)
        tl.to(".s3-card-text-1", { opacity: 1, y: 0, duration: 0.25 }, 4.55)
        tl.to(".s3-card-1", { opacity: 0, y: -40, duration: 0.2 }, 4.9)
        tl.to(".s3-card-text-1", { opacity: 0, duration: 0.15 }, 4.9)

        // Card 2: Side Op
        tl.to(".s3-card-2", { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "power2.out" }, 5.0)
        tl.to(".s3-card-text-2", { opacity: 1, y: 0, duration: 0.25 }, 5.15)
        tl.to(".s3-card-2", { opacity: 0, y: -40, duration: 0.2 }, 5.45)
        tl.to(".s3-card-text-2", { opacity: 0, duration: 0.15 }, 5.45)

        // Card 3: Community Trade
        tl.to(".s3-card-3", { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "power2.out" }, 5.55)
        tl.to(".s3-card-text-3", { opacity: 1, y: 0, duration: 0.25 }, 5.7)
        tl.to(".s3-card-3", { opacity: 0, y: -40, duration: 0.2 }, 5.9)
        tl.to(".s3-card-text-3", { opacity: 0, duration: 0.15 }, 5.9)

        // Card 4: Archive
        tl.to(".s3-card-4", { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "power2.out" }, 6.0)
        tl.to(".s3-card-text-4", { opacity: 1, y: 0, duration: 0.25 }, 6.15)

        // EXIT
        tl.to(s3.current, { autoAlpha: 0, duration: 0.3 }, 6.4)

        // ═══════════════════════════════════════════════════════
        // SCENE 4: GEOGRAPHIC GRID  (6.5 → 8.5)
        // Full-screen map. Red radar sweep rotates 360°.
        // Threat meter steps up: 0% → 15% → 25%.
        // ═══════════════════════════════════════════════════════
        tl.to(s4.current, { autoAlpha: 1, duration: 0.3 }, 6.2)
        // Radar sweep 360°
        tl.to(".s4-sweep", { rotation: 360, duration: 2, ease: "none" }, 6.5)
        // Zone 1 glows + meter 15%
        tl.to(".s4-zone-1", { opacity: 1, duration: 0.2 }, 7.0)
        tl.to(".s4-meter", { height: "15%", duration: 0.1 }, 7.0)
        // Zone 2 glows + meter 25%
        tl.to(".s4-zone-2", { opacity: 1, duration: 0.2 }, 7.5)
        tl.to(".s4-meter", { height: "25%", duration: 0.1 }, 7.5)
        // Meter climbs higher
        tl.to(".s4-meter", { height: "80%", backgroundColor: "#ef4444", duration: 0.3 }, 8.0)
        // EXIT
        tl.to(s4.current, { autoAlpha: 0, duration: 0.3 }, 8.3)

        // ═══════════════════════════════════════════════════════
        // SCENE 5: SEASONAL LEADERBOARDS  (8.5 → 12.5)
        // Phase 1: Title + subtitle appear
        // Phase 2: Top 3 podium slides in
        // Phase 3: Title/podium exit, reward cards zoom in
        // ═══════════════════════════════════════════════════════
        tl.to(s5.current, { autoAlpha: 1, duration: 0.3 }, 8.2)

        // Phase 1: Title scales in dramatically
        tl.to(".s5-title", { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(1.5)" }, 8.5)
        // Subtitle fades up
        tl.to(".s5-subtitle", { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, 8.9)


        // Phase 2: Show podium phase, top players slide in
        tl.to(".s5-phase-2", { autoAlpha: 1, duration: 0.01 }, 9.55)
        // #1 rises from bottom (center, tallest)
        tl.to(".s5-podium-1", { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" }, 9.6)
        // #2 slides from left
        tl.to(".s5-podium-2", { opacity: 1, x: 0, duration: 0.35, ease: "power2.out" }, 9.8)
        // #3 slides from right
        tl.to(".s5-podium-3", { opacity: 1, x: 0, duration: 0.35, ease: "power2.out" }, 9.95)
        // Others fade in
        tl.to(".s5-podium-rest", { opacity: 1, y: 0, duration: 0.3 }, 10.2)

        // Phase 3: Hide phase 1 & 2, show rewards
        tl.to(".s5-phase-1", { autoAlpha: 0, duration: 0.3 }, 10.4)
        tl.to(".s5-phase-2", { autoAlpha: 0, duration: 0.3 }, 10.6)
        tl.to(".s5-phase-3", { autoAlpha: 1, duration: 0.01 }, 10.9)
        // Rewards title
        tl.to(".s5-rewards-title", { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, 11.0)
        // Reward cards zoom in with stagger
        tl.to(".s5-reward-card", { opacity: 1, scale: 1, y: 0, duration: 0.35, stagger: 0.12, ease: "back.out(1.4)" }, 11.2)

        // EXIT
        tl.to(s5.current, { autoAlpha: 0, duration: 0.3 }, 12.3)

        // ═══════════════════════════════════════════════════════
        // SCENE 6: TERMINAL UPLINK  (12.5 → 14)
        // All visuals collapse → horizontal point of light.
        // Light expands → IP/PORT revealed.
        // Discord button heartbeat glow.
        // ═══════════════════════════════════════════════════════
        // Horizontal light line appears
        tl.to(".s6-line", { scaleX: 1, duration: 0.3, ease: "power4.out" }, 12.2)
        tl.to(s6.current, { autoAlpha: 1, duration: 0.1 }, 12.3)
        // Light expands vertically then fades
        tl.to(".s6-line", { scaleY: 30, opacity: 0, duration: 0.5, ease: "expo.out" }, 12.5)
        // Content reveals
        tl.to(".s6-content", { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, 12.7)
        // Discord heartbeat
        tl.to(".s6-discord", { scale: 1.08, duration: 0.3, repeat: 5, yoyo: true, ease: "sine.inOut" }, 13.0)

    }, { scope: container })

    return (
        <div ref={container} className="relative w-full h-screen bg-black overflow-hidden text-white font-sans">

            {/* ═══════════════════════════════════════════════════
                SCENE 1: STABILITY PROTOCOL
            ═══════════════════════════════════════════════════ */}
            <div ref={s1} className="absolute inset-0 z-[10] bg-black flex items-center justify-center"
                style={{ transformOrigin: "center center" }}>
                {/* Image with clip-path power-on */}
                <div className="s1-image absolute inset-0">
                    <div className="s1-image-inner w-full h-full bg-zinc-800 relative"
                        style={{ transformOrigin: "center center" }}>
                        <Image
                            src="/showcase/landing-s1-safehouse.png"
                            alt="Safehouse Showcase"
                            fill
                            className="object-cover"
                            priority
                        />
                        {/* Grid overlay on image */}
                        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,176,0,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,176,0,0.05)_1px,transparent_1px)] bg-[size:30px_30px]" />
                    </div>
                </div>
                {/* Scanline overlay */}
                <div className="absolute inset-0 bg-[linear-gradient(rgba(0,0,0,0)_50%,rgba(0,0,0,0.15)_50%)] bg-[size:100%_4px] pointer-events-none z-[2]" />

                {/* Text */}
                <div className="s1-text absolute left-8 md:left-16 bottom-1/4 z-[5]">
                    <div className="inline-flex items-center gap-2 border border-[var(--color-retro-amber)]/50 px-3 py-1 text-[var(--color-retro-amber)] mb-4 bg-[var(--color-retro-amber)]/10">
                        <Shield className="w-4 h-4" />
                        <span className="font-mono tracking-widest text-xs">STABILITY_PROTOCOL</span>
                    </div>
                    <h2 className="text-6xl md:text-8xl font-display uppercase leading-[0.85]">
                        Year 1<br />
                        <span className="text-[var(--color-retro-amber)] text-glow-amber">Persistence</span>
                    </h2>
                    <p className="font-mono text-zinc-400 max-w-md mt-4 text-sm leading-relaxed">
                        {"> "}No more monthly wipes. Your legacy is permanent.
                    </p>
                </div>
            </div>

            {/* ═══════════════════════════════════════════════════
                SCENE 2: SYSTEM OVERHAUL
            ═══════════════════════════════════════════════════ */}
            <div ref={s2} className="absolute inset-0 z-[20] bg-black">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(0,255,255,0.08),transparent_60%)]" />
                <div className="w-full h-full flex flex-col items-center justify-center p-8 relative z-10">
                    <div className="text-center mb-12">
                        <div className="inline-flex items-center gap-2 text-[var(--color-retro-cyan)] mb-3 border border-[var(--color-retro-cyan)]/30 px-3 py-1">
                            <Cpu className="w-4 h-4" />
                            <span className="font-mono tracking-widest text-xs">SYSTEM_OVERHAUL_V2</span>
                        </div>
                        <h2 className="text-5xl md:text-7xl font-display uppercase">The RPG Edge</h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl w-full">
                        {/* Col 1: Weapon */}
                        <div className="s2-col s2-col-1 border border-[var(--color-retro-cyan)]/20 bg-black/60 p-6 flex flex-col items-center">
                            <div className="s2-weapon w-full h-48 bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4"
                                style={{ transformOrigin: "center center", perspective: "600px" }}>
                                <Crosshair className="w-16 h-16 text-[var(--color-retro-cyan)]/60" />
                                <span className="absolute bottom-2 font-mono text-[10px] text-zinc-600">WEAPON_STAT_UI</span>
                            </div>
                            <h3 className="font-display text-xl uppercase text-[var(--color-retro-cyan)]">Weapon Mods</h3>
                            <p className="font-mono text-xs text-zinc-500 mt-2 text-center">Custom attachments & stat tuning</p>
                        </div>

                        {/* Col 2: Lootboxes (with tooltip) */}
                        <div className="s2-col s2-col-2 border border-[var(--color-retro-cyan)]/20 bg-black/60 p-6 flex flex-col items-center relative">
                            <div className="w-full h-48 bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4 relative">
                                <span className="font-mono text-zinc-600 text-xs">LOOTBOX_SYSTEM</span>
                                {/* Tooltip */}
                                <div className="s2-tooltip absolute -top-12 left-1/2 bg-[var(--color-retro-cyan)] text-black px-3 py-1 text-xs font-mono whitespace-nowrap z-20"
                                    style={{ transformOrigin: "bottom center", marginLeft: "-60px" }}>
                                    DROP: LEGENDARY LOOT
                                    <div className="absolute bottom-0 left-1/2 w-2 h-2 bg-[var(--color-retro-cyan)]"
                                        style={{ transform: "translateX(-50%) translateY(50%) rotate(45deg)" }} />
                                </div>
                            </div>
                            <h3 className="font-display text-xl uppercase text-white">Lootboxes</h3>
                            <p className="font-mono text-xs text-zinc-500 mt-2 text-center">Random drops & rare cosmetics</p>
                        </div>

                        {/* Col 3: Lifestyle */}
                        <div className="s2-col s2-col-3 border border-[var(--color-retro-cyan)]/20 bg-black/60 p-6 flex flex-col items-center">
                            <div className="w-full h-48 bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4">
                                <span className="font-mono text-zinc-600 text-xs">LIFESTYLE_ACTION</span>
                            </div>
                            <h3 className="font-display text-xl uppercase text-[var(--color-retro-cyan)]">Skills</h3>
                            <p className="font-mono text-xs text-zinc-500 mt-2 text-center">Fishing, farming, medical & more</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* ═══════════════════════════════════════════════════
                SCENE 3: COMMUNITY EVENTS
            ═══════════════════════════════════════════════════ */}
            <div ref={s3} className="absolute inset-0 z-[30] bg-black overflow-hidden">
                {/* Subtle background glow */}
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(255,0,255,0.06),transparent_70%)]" />
                <div className="absolute inset-0 bg-[linear-gradient(rgba(255,0,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,0,255,0.03)_1px,transparent_1px)] bg-[size:50px_50px] pointer-events-none" />

                {/* Two-column layout */}
                <div className="w-full h-full flex items-center">

                    {/* LEFT: Title (fixed) */}
                    <div className="s3-title w-[40%] flex flex-col justify-center items-start pl-12 md:pl-20 z-20">
                        <div className="inline-flex items-center gap-2 border border-[var(--color-retro-magenta)]/40 px-4 py-1.5 mb-6 bg-[var(--color-retro-magenta)]/10">
                            <Radio className="w-4 h-4 text-[var(--color-retro-magenta)]" />
                            <span className="font-mono tracking-widest text-xs text-[var(--color-retro-magenta)]">LIVE_FEED</span>
                        </div>
                        <h2 className="text-5xl md:text-7xl font-display uppercase text-white leading-[0.9]">
                            Community<br />
                            <span className="text-[var(--color-retro-magenta)] text-glow-magenta">Events</span>
                        </h2>
                        <p className="font-mono text-sm text-zinc-500 mt-6 max-w-xs leading-relaxed">
                            {"\> "}Dynamic server-wide events that keep the world alive.
                        </p>
                    </div>

                    {/* RIGHT: Event cards (cycling) */}
                    <div className="w-[60%] h-full flex items-center justify-center relative">

                        {/* Card 1: Major Storyline */}
                        <div className="s3-card s3-card-1 absolute flex flex-col items-center gap-5">
                            <div className="relative w-[45vh] aspect-square border-2 border-[var(--color-retro-magenta)] overflow-hidden">
                                <Image src="/showcase/landing-s3-storyline.png" alt="Major Storyline Event" fill className="object-cover" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                            </div>
                            <div className="s3-card-text s3-card-text-1 text-center max-w-sm">
                                <h3 className="font-display text-xl uppercase text-[var(--color-retro-magenta)] mb-1">Storyline Operations</h3>
                                <p className="font-mono text-xs text-zinc-400">Server-wide narrative events that shape the world. Your choices matter.</p>
                            </div>
                        </div>

                        {/* Card 2: Side Op */}
                        <div className="s3-card s3-card-2 absolute flex flex-col items-center gap-5">
                            <div className="relative w-[45vh] aspect-square border-2 border-[var(--color-retro-magenta)]/70 overflow-hidden">
                                <Image src="/showcase/landing-s3-sideop.png" alt="Side Op Combat" fill className="object-cover" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                            </div>
                            <div className="s3-card-text s3-card-text-2 text-center max-w-sm">
                                <h3 className="font-display text-xl uppercase text-[var(--color-retro-magenta)] mb-1">Side Ops</h3>
                                <p className="font-mono text-xs text-zinc-400">High-risk extraction missions with exclusive loot and bragging rights.</p>
                            </div>
                        </div>

                        {/* Card 3: Community Trade */}
                        <div className="s3-card s3-card-3 absolute flex flex-col items-center gap-5">
                            <div className="relative w-[45vh] aspect-square border-2 border-[var(--color-retro-magenta)]/70 overflow-hidden">
                                <Image src="/showcase/landing-s3-trade.png" alt="Community Trade Meet" fill className="object-cover" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                            </div>
                            <div className="s3-card-text s3-card-text-3 text-center max-w-sm">
                                <h3 className="font-display text-xl uppercase text-[var(--color-retro-magenta)] mb-1">Trade Meets</h3>
                                <p className="font-mono text-xs text-zinc-400">Community-organized markets where survivors barter, trade, and connect.</p>
                            </div>
                        </div>

                        {/* Card 4: Archive */}
                        <div className="s3-card s3-card-4 absolute flex flex-col items-center gap-5">
                            <div className="relative w-[45vh] aspect-square border-2 border-[var(--color-retro-magenta)]/50 overflow-hidden">
                                <Image src="/showcase/landing-s3-archive.png" alt="Past Op Archive" fill className="object-cover" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                            </div>
                            <div className="s3-card-text s3-card-text-4 text-center max-w-sm">
                                <h3 className="font-display text-xl uppercase text-[var(--color-retro-magenta)] mb-1">Event Archive</h3>
                                <p className="font-mono text-xs text-zinc-400">Past operations and events preserved in the community timeline.</p>
                            </div>
                        </div>

                    </div>
                </div>
            </div>

            {/* ═══════════════════════════════════════════════════
                SCENE 4: GEOGRAPHIC GRID
            ═══════════════════════════════════════════════════ */}
            <div ref={s4} className="absolute inset-0 z-[40] bg-zinc-950 overflow-hidden">
                {/* Map background grid */}
                <div className="absolute inset-0 bg-[linear-gradient(rgba(255,0,0,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,0,0,0.03)_1px,transparent_1px)] bg-[size:40px_40px]" />
                <div className="absolute inset-0 flex items-center justify-center">
                    {/* Map schematic placeholder */}
                    <div className="relative w-[80vw] h-[80vh] border border-red-900/30 bg-zinc-950">
                        <span className="absolute top-4 left-4 font-mono text-red-900/50 text-xs tracking-widest">DETAILED_MAP_SCHEMATIC</span>

                        {/* Radar Sweep */}
                        <div className="s4-sweep absolute top-1/2 left-1/2 w-[60%] h-[2px] bg-gradient-to-r from-transparent via-red-500/80 to-transparent"
                            style={{ transformOrigin: "0% 50%", marginLeft: "0", marginTop: "-1px" }} />

                        {/* Zone 1: Raven Creek */}
                        <div className="s4-zone s4-zone-1 absolute top-[30%] left-[25%] w-24 h-24 border-2 border-red-500/0 rounded-full"
                            style={{ boxShadow: "0 0 20px rgba(239,68,68,0.3), inset 0 0 20px rgba(239,68,68,0.1)" }}>
                            <span className="absolute -bottom-5 left-1/2 font-mono text-[10px] text-red-500 whitespace-nowrap"
                                style={{ transform: "translateX(-50%)" }}>RAVEN CREEK</span>
                        </div>

                        {/* Zone 2: Xonics Mall */}
                        <div className="s4-zone s4-zone-2 absolute top-[55%] right-[30%] w-20 h-20 border-2 border-red-500/0 rounded-full"
                            style={{ boxShadow: "0 0 20px rgba(239,68,68,0.3), inset 0 0 20px rgba(239,68,68,0.1)" }}>
                            <span className="absolute -bottom-5 left-1/2 font-mono text-[10px] text-red-500 whitespace-nowrap"
                                style={{ transform: "translateX(-50%)" }}>XONICS MALL</span>
                        </div>
                    </div>
                </div>

                {/* Threat Meter (right side) */}
                <div className="absolute right-8 top-1/2 flex flex-col items-center gap-2"
                    style={{ transform: "translateY(-50%)" }}>
                    <span className="font-mono text-red-500 text-[10px] tracking-widest mb-2">SPRINTER<br />THREAT</span>
                    <div className="w-6 h-64 bg-zinc-900 border border-red-900/30 relative overflow-hidden flex flex-col justify-end">
                        <div className="s4-meter w-full bg-gradient-to-t from-red-600 to-red-400 transition-colors" />
                        {/* Tick marks */}
                        {Array.from({ length: 5 }).map((_, i) => (
                            <div key={i} className="absolute w-full h-[1px] bg-zinc-800" style={{ bottom: `${(i + 1) * 20}%` }} />
                        ))}
                    </div>
                    <span className="font-mono text-red-500/50 text-[10px]">0%</span>
                </div>
            </div>

            {/* ═══════════════════════════════════════════════════
                SCENE 5: SEASONAL LEADERBOARDS
            ═══════════════════════════════════════════════════ */}
            <div ref={s5} className="absolute inset-0 z-[50] bg-[#080800] overflow-hidden flex items-center justify-center">
                {/* Gold ambient */}
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,215,0,0.08),transparent_60%)]" />
                <div className="absolute inset-0 bg-[linear-gradient(rgba(255,215,0,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,215,0,0.02)_1px,transparent_1px)] bg-[size:50px_50px] pointer-events-none" />

                {/* ── PHASE 1: Title & Subtitle ── */}
                <div className="s5-phase-1 absolute inset-0 flex flex-col items-center justify-start pt-[12vh] z-20 pointer-events-none">
                    <div className="s5-title text-center" style={{ transformOrigin: "center center" }}>
                        <div className="inline-flex items-center gap-2 border border-[#FFD700]/40 px-4 py-1.5 mb-6 bg-[#FFD700]/10">
                            <Trophy className="w-4 h-4 text-[#FFD700]" />
                            <span className="font-mono tracking-widest text-xs text-[#FFD700]">THE_CIRCUIT</span>
                        </div>
                        <h2 className="text-5xl md:text-8xl font-display uppercase text-white leading-[0.85]">
                            Seasonal<br />
                            <span className="text-[#FFD700]">Leaderboards</span>
                        </h2>
                    </div>
                    <p className="s5-subtitle font-mono text-lg text-zinc-300 mt-8 max-w-lg text-center">
                        Compete each season for glory, in-game rewards, and <span className="font-bold text-[#FFD700]">IRL Cash Prizes</span>!
                    </p>
                </div>

                {/* ── PHASE 2: Top Players Podium ── */}
                <div className="s5-phase-2 absolute inset-0 flex items-end justify-center pb-[15vh] z-10 gap-4 md:gap-8">
                    {(() => {
                        const players = leaderboard.length > 0 ? leaderboard : fallbackLeaderboard
                        const top3 = players.slice(0, 3)
                        const rest = players.slice(3, 7)
                        return (
                            <>
                                {/* #2 - Left, shorter */}
                                {top3[1] && (
                                    <div className="s5-podium-2 flex flex-col items-center">
                                        <div className="border border-[#C0C0C0]/40 bg-black/80 p-4 md:p-6 text-center w-36 md:w-44">
                                            <span className="font-display text-3xl text-[#C0C0C0]">#2</span>
                                            <div className="font-mono text-sm text-white mt-2 truncate">{top3[1].characterName || top3[1].username}</div>
                                            <div className="font-mono text-xs text-[#C0C0C0] mt-1">{top3[1].points.toLocaleString()} PTS</div>
                                            {top3[1].factionTag && top3[1].factionTag !== 'Loner' && (
                                                <span className="inline-block text-[10px] px-1.5 py-0.5 border border-[#C0C0C0]/20 text-[#C0C0C0]/60 mt-2">{top3[1].factionTag}</span>
                                            )}
                                        </div>
                                        <div className="w-36 md:w-44 h-24 bg-gradient-to-t from-[#C0C0C0]/20 to-[#C0C0C0]/5 border-x border-b border-[#C0C0C0]/30" />
                                    </div>
                                )}

                                {/* #1 - Center, tallest */}
                                {top3[0] && (
                                    <div className="s5-podium-1 flex flex-col items-center -mt-12">
                                        <div className="border-2 border-[#FFD700]/50 bg-black/80 p-4 md:p-6 text-center w-40 md:w-52 shadow-[0_0_30px_rgba(255,215,0,0.15)]">
                                            <Trophy className="w-8 h-8 text-[#FFD700] mx-auto mb-2" />
                                            <span className="font-display text-4xl text-[#FFD700]">#1</span>
                                            <div className="font-mono text-base text-white mt-2 truncate">{top3[0].characterName || top3[0].username}</div>
                                            <div className="font-mono text-sm text-[#FFD700] mt-1 font-bold">{top3[0].points.toLocaleString()} PTS</div>
                                            {top3[0].factionTag && top3[0].factionTag !== 'Loner' && (
                                                <span className="inline-block text-[10px] px-1.5 py-0.5 border border-[#FFD700]/20 text-[#FFD700]/60 mt-2">{top3[0].factionTag}</span>
                                            )}
                                        </div>
                                        <div className="w-40 md:w-52 h-36 bg-gradient-to-t from-[#FFD700]/20 to-[#FFD700]/5 border-x border-b border-[#FFD700]/30" />
                                    </div>
                                )}

                                {/* #3 - Right, shortest */}
                                {top3[2] && (
                                    <div className="s5-podium-3 flex flex-col items-center">
                                        <div className="border border-[#CD7F32]/40 bg-black/80 p-4 md:p-6 text-center w-36 md:w-44">
                                            <span className="font-display text-3xl text-[#CD7F32]">#3</span>
                                            <div className="font-mono text-sm text-white mt-2 truncate">{top3[2].characterName || top3[2].username}</div>
                                            <div className="font-mono text-xs text-[#CD7F32] mt-1">{top3[2].points.toLocaleString()} PTS</div>
                                            {top3[2].factionTag && top3[2].factionTag !== 'Loner' && (
                                                <span className="inline-block text-[10px] px-1.5 py-0.5 border border-[#CD7F32]/20 text-[#CD7F32]/60 mt-2">{top3[2].factionTag}</span>
                                            )}
                                        </div>
                                        <div className="w-36 md:w-44 h-16 bg-gradient-to-t from-[#CD7F32]/20 to-[#CD7F32]/5 border-x border-b border-[#CD7F32]/30" />
                                    </div>
                                )}
                            </>
                        )
                    })()}

                    {/* Runners up (below podium) */}
                    <div className="s5-podium-rest absolute bottom-[5vh] left-1/2 flex gap-6" style={{ transform: "translateX(-50%)" }}>
                        {(leaderboard.length > 0 ? leaderboard : fallbackLeaderboard).slice(3, 7).map((p) => (
                            <div key={p.username} className="font-mono text-xs text-zinc-500 text-center">
                                <span className="text-[#FFD700]/30">#{p.rank}</span>{" "}
                                <span className="text-zinc-400">{p.characterName || p.username}</span>{" "}
                                <span className="text-[#FFD700]/50">{p.points.toLocaleString()}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ── PHASE 3: Rewards ── */}
                <div className="s5-phase-3 absolute inset-0 flex flex-col items-center justify-center z-20 pointer-events-none">
                    <div className="s5-rewards-title text-center mb-8">
                        <div className="inline-flex items-center gap-2 border border-[#FFD700]/40 px-4 py-1.5 mb-4 bg-[#FFD700]/10">
                            <Wallet className="w-4 h-4 text-[#FFD700]" />
                            <span className="font-mono tracking-widest text-xs text-[#FFD700]">SEASON_REWARDS</span>
                        </div>
                        <h2 className="text-4xl md:text-6xl font-display uppercase text-white">
                            What You <span className="text-[#FFD700]">Win</span>
                        </h2>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl px-8">
                        {(rewards?.overall && rewards.overall.length > 0) ? (
                            rewards.overall.map((rule, idx) => (
                                <div key={idx} className="s5-reward-card border border-[#FFD700]/30 bg-black/80 p-5 text-center" style={{ transformOrigin: "center center" }}>
                                    <div className="w-12 h-12 mx-auto border-2 border-[#FFD700]/50 bg-[#FFD700]/10 flex items-center justify-center font-display text-[#FFD700] text-lg mb-3">
                                        {formatRankLabel(rule)}
                                    </div>
                                    <h4 className="font-display text-sm uppercase text-white tracking-wider mb-2">{formatRankTitle(rule)}</h4>
                                    <div className="space-y-1">
                                        {rule.descriptions.map((desc, dIdx) => (
                                            <p key={dIdx} className="font-mono text-[11px] text-[#FFD700]/70">{desc}</p>
                                        ))}
                                    </div>
                                </div>
                            ))
                        ) : (
                            [
                                { label: "#1", title: "1st Place", desc: "Grand Prize" },
                                { label: "#2", title: "2nd Place", desc: "Runner-Up Prize" },
                                { label: "#3", title: "3rd Place", desc: "Bronze Prize" },
                                { label: "4+", title: "Top 10", desc: "Participation Rewards" },
                            ].map((item, idx) => (
                                <div key={idx} className="s5-reward-card border border-[#FFD700]/30 bg-black/80 p-5 text-center" style={{ transformOrigin: "center center" }}>
                                    <div className="w-12 h-12 mx-auto border-2 border-[#FFD700]/50 bg-[#FFD700]/10 flex items-center justify-center font-display text-[#FFD700] text-lg mb-3">
                                        {item.label}
                                    </div>
                                    <h4 className="font-display text-sm uppercase text-white tracking-wider mb-2">{item.title}</h4>
                                    <p className="font-mono text-[11px] text-[#FFD700]/70">{item.desc}</p>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* ═══════════════════════════════════════════════════
                SCENE 6: TERMINAL UPLINK
            ═══════════════════════════════════════════════════ */}
            <div ref={s6} className="absolute inset-0 z-[60] bg-black flex items-center justify-center">
                {/* Horizontal light line */}
                <div className="s6-line absolute w-full h-[2px] bg-white z-20"
                    style={{ transformOrigin: "center center" }} />

                {/* Revealed Content */}
                <div className="s6-content text-center space-y-8 relative z-10">
                    <div className="flex items-center justify-center gap-2 text-green-500 font-mono text-sm">
                        <div className="w-2 h-2 bg-green-500 rounded-full" />
                        UPLINK_ESTABLISHED
                    </div>

                    <Power className="w-20 h-20 text-white mx-auto" />

                    <h2 className="text-7xl md:text-9xl font-display uppercase tracking-widest text-white">
                        Ready
                    </h2>

                    <div className="font-mono text-lg text-zinc-300 border border-zinc-700 bg-zinc-900/80 p-4 inline-block">
                        <span className="text-zinc-500">IP: </span>
                        <span className="text-white">{siteConfig.mainNode?.ip ?? "not set"}</span>
                        <span className="text-zinc-600 mx-2">|</span>
                        <span className="text-zinc-500">PORT: </span>
                        <span className="text-white">{siteConfig.gamePort}</span>
                    </div>

                    {siteConfig.discordUrl && (
                        <div className="pt-4">
                            <a
                                href={siteConfig.discordUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="s6-discord bg-[#5865F2] text-white px-10 py-4 rounded-full font-bold text-lg uppercase tracking-wider inline-flex items-center gap-2"
                                style={{ transformOrigin: "center center" }}>
                                <Terminal className="w-5 h-5" />
                                Join Discord
                            </a>
                        </div>
                    )}
                </div>
            </div>

        </div>
    )
}
