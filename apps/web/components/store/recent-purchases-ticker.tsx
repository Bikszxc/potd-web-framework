'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ShoppingBag, Zap } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';

interface RecentPurchase {
    id: number;
    username: string;
    pz_username: string;
    package_name: string;
    avatar_url: string | null;
    created_at: string;
}

export function RecentPurchasesTicker({ initialPurchases }: { initialPurchases: RecentPurchase[] }) {
    const [purchases, setPurchases] = useState(initialPurchases);
    const router = useRouter();
    const supabase = createClient();

    // Update state when props change (from router.refresh())
    useEffect(() => {
        setPurchases(initialPurchases);
    }, [initialPurchases]);

    // Realtime listener for new purchases
    useEffect(() => {
        const channel = supabase
            .channel('recent-purchases-refresh')
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'tebex_purchases'
                },
                () => {
                    // console.log('New purchase detected, refreshing ticker...');
                    router.refresh();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [supabase, router]);

    if (purchases.length === 0) return null;

    return (
        <div className="w-full flex justify-center">
            <div className="relative w-full h-12 bg-[#0b1121]/80 backdrop-blur-xl border border-white/10 rounded-xl shadow-[0_8px_32px_rgba(0,0,0,0.4)] overflow-hidden flex items-center group">
                {/* Header label - Integrated Squircle Style */}
                <div className="shrink-0 h-full bg-white/5 border-r border-white/10 px-6 flex items-center gap-3 relative z-20">
                    <div className="relative">
                        <div className="absolute inset-0 bg-amber-500/20 blur-sm rounded-full animate-pulse" />
                        <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500 relative z-10" />
                    </div>
                    <span className="text-[11px] font-black text-white uppercase tracking-widest whitespace-nowrap">
                        Latest Activity
                    </span>
                </div>

                {/* Scrolling Track */}
                <div className="flex-1 overflow-hidden relative h-full flex items-center">
                    <motion.div
                        className="flex items-center gap-12 whitespace-nowrap pl-8"
                        animate={{
                            x: [0, -1500],
                        }}
                        transition={{
                            duration: 40,
                            repeat: Infinity,
                            ease: "linear"
                        }}
                    >
                        {/* Double/Triple the items for infinite effect */}
                        {[...purchases, ...purchases, ...purchases, ...purchases].map((purchase, i) => (
                            <div
                                key={`${purchase.id}-${i}`}
                                className="flex items-center gap-3 group/item cursor-default"
                            >
                                <div className="relative shrink-0">
                                    <Avatar className="h-7 w-7 border-2 border-white/10 transition-transform group-hover/item:scale-110">
                                        <AvatarImage src={purchase.avatar_url || ''} />
                                        <AvatarFallback className="bg-zinc-800 text-[10px] text-zinc-500 font-bold">
                                            {purchase.pz_username.charAt(0).toUpperCase()}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="absolute -bottom-1 -right-1 bg-amber-500 rounded-lg p-0.5 border border-[#0b1121] shadow-lg">
                                        <ShoppingBag className="w-2 h-2 text-zinc-950" />
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-bold text-white group-hover/item:text-amber-400 transition-colors">
                                        {purchase.pz_username}
                                    </span>
                                    <span className="text-[10px] text-zinc-400 font-mono uppercase tracking-tighter opacity-70">
                                        supported with
                                    </span>
                                    <span className="text-xs font-black text-amber-500 tracking-tight bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                                        {purchase.package_name}
                                    </span>
                                    <span className="text-[9px] text-zinc-500 font-mono font-medium lowercase">
                                        {formatDistanceToNow(new Date(purchase.created_at), { addSuffix: true })}
                                    </span>
                                </div>

                                {/* Modern Separator */}
                                <div className="h-4 w-px bg-gradient-to-b from-transparent via-white/10 to-transparent mx-4" />
                            </div>
                        ))}
                    </motion.div>

                    {/* Left/Right Fades for smooth entry/exit inside the pill */}
                    <div className="absolute left-0 top-0 h-full w-12 bg-gradient-to-r from-[#0b1121] to-transparent z-10 pointer-events-none opacity-50" />
                    <div className="absolute right-0 top-0 h-full w-24 bg-gradient-to-l from-[#0b1121] to-transparent z-10 pointer-events-none" />
                </div>
            </div>
        </div>
    );
}
