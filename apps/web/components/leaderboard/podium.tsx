"use client"

import { motion } from "framer-motion"
import Image from "next/image"
import { Crown, Trophy, Skull, Crosshair, Clock, Coins } from "lucide-react"

export function LeaderboardPodium({ topThree }: { topThree: any[] }) {
    if (!topThree || topThree.length === 0) return null

    // Helper to render the player card
    const PodiumPlayer = ({ player, rank, heightClass, delay }: { player: any, rank: number, heightClass: string, delay: number }) => {
        if (!player) return <div className={`w-full ${heightClass} bg-white/5 rounded-t-xl border border-white/5 mx-2`}></div>

        const isFirst = rank === 1
        return (
            <motion.div
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay }}
                className={`relative flex flex-col items-center justify-end w-full mx-2 group ${isFirst ? 'z-10' : 'z-0'}`}
            >
                {/* Avatar/Character */}
                <div className={`relative mb-4 transition-transform duration-300 ${isFirst ? 'scale-110 group-hover:scale-125' : 'group-hover:scale-105'}`}>
                    <div className={`
                        relative rounded-full border-4 overflow-hidden shadow-[0_0_30px_rgba(0,0,0,0.5)]
                        ${rank === 1 ? 'w-24 h-24 border-yellow-500 shadow-yellow-500/20' : ''}
                        ${rank === 2 ? 'w-20 h-20 border-zinc-300 shadow-zinc-300/20' : ''}
                        ${rank === 3 ? 'w-20 h-20 border-amber-700 shadow-amber-700/20' : ''}
                    `}>
                        {/* Placeholder for avatar - ideally we'd have a real avatar url in the view */}
                        <div className="w-full h-full bg-zinc-900 flex items-center justify-center text-xl font-bold text-white/20">
                            {player.character_name.substring(0, 2).toUpperCase()}
                        </div>
                    </div>

                    {/* Crown for #1 */}
                    {isFirst && (
                        <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-yellow-500 drop-shadow-lg animate-pulse">
                            <Crown className="w-8 h-8 fill-yellow-500" />
                        </div>
                    )}

                    {/* Rank Badge */}
                    <div className={`
                        absolute -bottom-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded textxs font-black uppercase text-black tracking-widest
                        ${rank === 1 ? 'bg-yellow-500' : ''}
                        ${rank === 2 ? 'bg-zinc-300' : ''}
                        ${rank === 3 ? 'bg-amber-700 text-white' : ''}
                    `}>
                        #{rank}
                    </div>
                </div>

                {/* Info Block */}
                <div className="text-center mb-6">
                    <h3 className="text-white font-bold truncate max-w-[120px] text-sm md:text-base">{player.character_name}</h3>
                    <p className="text-[10px] text-zinc-500 uppercase font-mono tracking-wider">{player.username}</p>
                    <div className="mt-2 text-2xl font-black font-mono text-primary animate-pulse">
                        {parseInt(player.points).toLocaleString()}
                    </div>
                    <p className="text-[10px] text-primary/60 uppercase font-bold tracking-widest">Points</p>
                </div>

                {/* Podium Base */}
                <div className={`
                    w-full ${heightClass} rounded-t-xl relative overflow-hidden backdrop-blur-md border-x border-t
                    ${rank === 1 ? 'bg-yellow-500/10 border-yellow-500/20' : ''}
                    ${rank === 2 ? 'bg-zinc-300/10 border-zinc-300/20' : ''}
                    ${rank === 3 ? 'bg-amber-700/10 border-amber-700/20' : ''}
                `}>
                    <div className={`absolute inset-0 bg-gradient-to-t from-black/80 to-transparent`} />

                    {/* Stats Grid inside Podium */}
                    <div className="absolute bottom-4 left-0 right-0 px-2 flex flex-col gap-1 text-[10px] font-mono text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <div className="flex justify-between border-b border-white/5 pb-1">
                            <span>Kills</span>
                            <span className="text-white">{player.kills_zombies}</span>
                        </div>
                        <div className="flex justify-between border-b border-white/5 pb-1">
                            <span>Time</span>
                            <span className="text-white">{Math.floor(player.hours_survived)}h</span>
                        </div>
                    </div>
                </div>
            </motion.div>
        )
    }

    const first = topThree[0]
    const second = topThree[1]
    const third = topThree[2]

    return (
        <div className="flex items-end justify-center w-full max-w-3xl mx-auto h-[400px] mb-8 pb-4">
            <PodiumPlayer player={second} rank={2} heightClass="h-40" delay={0.2} />
            <PodiumPlayer player={first} rank={1} heightClass="h-56" delay={0} />
            <PodiumPlayer player={third} rank={3} heightClass="h-32" delay={0.4} />
        </div>
    )
}
