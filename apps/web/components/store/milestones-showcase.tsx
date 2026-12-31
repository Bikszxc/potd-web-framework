'use client';

import { formatMoney } from "@/lib/site-config"
import { motion } from 'framer-motion';
import { Target, CheckCircle2, Trophy, ArrowRight } from 'lucide-react';
import { GamerCard } from '@/components/ui/gamer-ui';

interface MilestoneLevel {
    id: number;
    name: string;
    threshold_amount: number;
    image_url?: string;
    rank_color?: string;
    description?: string;
    perks_list?: string[];
}

interface MilestonesShowcaseProps {
    levels: MilestoneLevel[];
    currentSpend: number;
}

export function MilestonesShowcase({ levels, currentSpend }: MilestonesShowcaseProps) {
    const sortedLevels = [...levels].sort((a, b) => a.threshold_amount - b.threshold_amount);

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between px-2">
                <div>
                    <h2 className="text-2xl font-black uppercase tracking-tighter italic text-white flex items-center gap-2">
                        <Target className="w-6 h-6 text-amber-500" />
                        Milestone Benefits
                    </h2>
                    <p className="text-zinc-500 text-xs font-mono uppercase tracking-widest mt-1">Unlock rewards by supporting the server</p>
                </div>
            </div>

            <div className="space-y-4">
                {sortedLevels.map((level, idx) => {
                    const isUnlocked = currentSpend >= level.threshold_amount;
                    const rankColor = level.rank_color || '#fed405';

                    return (
                        <motion.div
                            key={level.id}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.1 }}
                        >
                            <GamerCard
                                className={`relative transition-all duration-500 ${isUnlocked ? 'border-amber-500/30' : 'grayscale-[0.5] opacity-60'}`}
                                allowOverflow
                            >
                                {/* Background Glow */}
                                <div
                                    className="absolute inset-0 opacity-5 pointer-events-none blur-3xl"
                                    style={{ backgroundColor: rankColor }}
                                />

                                <div className="flex flex-col md:flex-row min-h-[320px]">
                                    {/* Left Side: Large Image & Rank Name Overlay (PackageCard Style) */}
                                    <div className="w-full md:w-[280px] bg-white/[0.02] border-r border-white/5 flex flex-col items-center justify-center relative group/rank overflow-visible shrink-0 p-4">
                                        <div className="relative w-full transition-transform duration-500 scale-100 group-hover:scale-110 z-10 flex flex-col items-center">
                                            {level.image_url ? (
                                                <img
                                                    src={level.image_url}
                                                    alt={level.name}
                                                    className="w-full h-auto object-contain drop-shadow-2xl transition-all duration-500"
                                                    style={{
                                                        filter: `drop-shadow(0 0 15px ${rankColor}80) drop-shadow(0 0 30px ${rankColor}40)`
                                                    }}
                                                />
                                            ) : (
                                                <div className="w-40 h-40 rounded-2xl bg-white/5 flex items-center justify-center">
                                                    <Trophy className="w-12 h-12 text-zinc-700" />
                                                </div>
                                            )}

                                            {/* Rank Name Overlay - Integrated into image bottom */}
                                            <div className="absolute bottom-12 left-0 right-0 flex justify-center z-20 pointer-events-none px-2 translate-y-2">
                                                <h3
                                                    className="text-xl font-black font-display text-white uppercase text-center leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] italic"
                                                    style={{
                                                        color: rankColor,
                                                        textShadow: `0 0 20px ${rankColor}80`
                                                    }}
                                                >
                                                    {level.name}
                                                </h3>
                                            </div>

                                            {isUnlocked && (
                                                <div className="absolute top-2 right-4 bg-emerald-500 text-white rounded-full p-1.5 shadow-lg border-2 border-[#0b1121] z-30">
                                                    <CheckCircle2 className="w-3 h-3" />
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Right Side: Main Content */}
                                    <div className="flex-1 p-10 flex flex-col justify-center">
                                        <div>
                                            <h2 className="text-3xl font-black uppercase tracking-tighter italic text-white leading-none mb-2">
                                                {level.name}
                                            </h2>
                                            <p className="text-zinc-400 text-sm max-w-xl leading-relaxed">
                                                {level.description || `Accumulate at least ${formatMoney(level.threshold_amount)} in total donations to unlock the prestigious ${level.name} status.`}
                                            </p>
                                        </div>

                                        {/* Perks List */}
                                        <div className="grid grid-cols-1 md:grid-cols-2 mt-4 gap-x-8 gap-y-3">
                                            {(() => {
                                                const previousRank = idx > 0 ? sortedLevels[idx - 1] : null;
                                                const basePerks = level.perks_list || [];
                                                const displayPerks = previousRank
                                                    ? [...basePerks, `All perks of ${previousRank.name}...`]
                                                    : basePerks;

                                                if (displayPerks.length === 0) {
                                                    return (
                                                        <div className="text-xs text-zinc-600 italic col-span-2 flex items-center gap-2">
                                                            <div className="w-8 h-px bg-white/5" />
                                                            No perks listed for this rank yet.
                                                        </div>
                                                    );
                                                }

                                                return displayPerks.map((perk, pIdx) => {
                                                    const isCumulative = previousRank && pIdx === displayPerks.length - 1;
                                                    return (
                                                        <li key={pIdx} className="flex items-start gap-3 text-sm text-zinc-300 list-none">
                                                            <div
                                                                className="w-1.5 h-1.5 rounded-full mt-2 shrink-0 shadow-[0_0_8px_rgba(255,255,255,0.3)]"
                                                                style={{ backgroundColor: rankColor }}
                                                            />
                                                            <span className={`leading-tight ${isCumulative ? 'italic text-zinc-500' : ''}`}>
                                                                {perk}
                                                            </span>
                                                        </li>
                                                    );
                                                });
                                            })()}
                                        </div>

                                        <div className="mt-8 pt-6 border-t border-white/5 flex justify-end">
                                            <div className="bg-white/5 border border-white/5 rounded-lg px-4 py-3 min-w-[260px] flex items-center gap-6">
                                                <div>
                                                    <div className="text-[8px] font-bold text-zinc-500 uppercase tracking-[0.2em] mb-1">Requirement</div>
                                                    <div className={`font-mono text-sm font-bold ${isUnlocked ? 'text-zinc-500 line-through' : 'text-emerald-400'}`}>
                                                        {formatMoney(level.threshold_amount)}
                                                    </div>
                                                </div>

                                                {!isUnlocked && (
                                                    <div className="flex-1 min-w-[120px]">
                                                        <div className="text-[8px] font-bold text-zinc-400 uppercase tracking-[0.2em] text-right mb-1.5">
                                                            {formatMoney(currentSpend)} / {formatMoney(level.threshold_amount)}
                                                        </div>
                                                        <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden border border-white/5">
                                                            <motion.div
                                                                initial={{ width: 0 }}
                                                                animate={{ width: `${Math.min((currentSpend / level.threshold_amount) * 100, 100)}%` }}
                                                                className="h-full shadow-[0_0_10px_rgba(255,255,255,0.1)]"
                                                                style={{ backgroundColor: rankColor }}
                                                            />
                                                        </div>
                                                    </div>
                                                )}

                                                {isUnlocked && (
                                                    <div className="flex items-center gap-2 text-emerald-500 font-bold text-[10px] uppercase tracking-[0.2em] ml-auto">
                                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                                        Unlocked
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </GamerCard>
                        </motion.div>
                    );
                })}
            </div>
        </div>
    );
}
