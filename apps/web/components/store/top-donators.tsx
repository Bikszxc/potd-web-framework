'use client';

import { formatMoney } from "@/lib/site-config"
import { useMemo } from 'react';
import { GamerCard } from '@/components/ui/gamer-ui';
import { Trophy, Crown, Medal } from 'lucide-react';

interface TopDonator {
    username: string;
    pz_username: string | null;
    avatar_url: string | null;
    total_spend: number;
    rank?: {
        name: string;
        image_url?: string;
        rank_color?: string;
    };
}

export function TopDonators({ donators }: { donators: TopDonator[] }) {
    return (
        <GamerCard className="p-6">
            <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
                    <Trophy className="w-4 h-4" />
                </div>
                <div>
                    <h3 className="font-bold text-white leading-none">Top Supporters</h3>
                    <p className="text-[10px] text-amber-500/80 uppercase tracking-widest mt-1 font-bold">Server Legends</p>
                </div>
            </div>

            <div className="space-y-4">
                {donators.map((donor, index) => {
                    const isFirst = index === 0;
                    const isSecond = index === 1;
                    const isThird = index === 2;
                    const rankColor = isFirst ? 'text-amber-500' : isSecond ? 'text-zinc-400' : isThird ? 'text-orange-700' : 'text-zinc-600';

                    return (
                        <div
                            key={donor.username}
                            className="flex items-center gap-3 p-3 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 transition-colors"
                        >
                            {/* Rank # */}
                            <div className={`font-black font-display text-lg w-5 text-center ${rankColor}`}>
                                {index + 1}
                            </div>

                            {/* Avatar */}
                            <div className="relative shrink-0">
                                {donor.avatar_url ? (
                                    <img
                                        src={donor.avatar_url}
                                        alt={donor.username}
                                        className="w-10 h-10 rounded-full border border-white/10 object-cover"
                                    />
                                ) : (
                                    <div className="w-10 h-10 rounded-full bg-zinc-800 border border-white/10 flex items-center justify-center">
                                        <span className="text-xs font-bold text-zinc-500">
                                            {(donor.pz_username || donor.username).charAt(0).toUpperCase()}
                                        </span>
                                    </div>
                                )}
                                {isFirst && <Crown className="w-3 h-3 text-amber-500 absolute -top-1.5 right-0.5 drop-shadow-md rotate-12" fill="currentColor" />}
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0 flex flex-col justify-center">
                                <p className="font-bold text-white text-sm truncate leading-none mb-1">
                                    {donor.pz_username || donor.username}
                                </p>

                                <div className="flex items-center gap-1.5 mb-1.5">
                                    {donor.rank ? (
                                        <>
                                            {donor.rank.image_url && (
                                                <img src={donor.rank.image_url} alt="Rank" className="w-3 h-3 object-contain opacity-70" />
                                            )}
                                            <span
                                                className="text-[9px] font-bold uppercase tracking-wide truncate"
                                                style={{ color: donor.rank.rank_color || '#71717a' }}
                                            >
                                                {donor.rank.name}
                                            </span>
                                        </>
                                    ) : (
                                        <span className="text-[9px] text-zinc-600 font-bold uppercase tracking-wide">Explorer</span>
                                    )}
                                </div>

                                <p className="text-xs font-mono text-emerald-400 font-bold leading-none">
                                    {formatMoney(donor.total_spend)}
                                </p>
                            </div>
                        </div>
                    );
                })}

                {donators.length === 0 && (
                    <div className="text-center py-8 text-zinc-500 text-sm">
                        No supporters yet. Be the first!
                    </div>
                )}
            </div>
        </GamerCard>
    );
}
