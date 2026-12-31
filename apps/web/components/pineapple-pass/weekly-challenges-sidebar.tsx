"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { fetchActiveWeeklyChallenges, claimWeeklyChallengeReward } from "@/app/actions/pineapple-pass-actions";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ChevronRight, Bookmark, Target, CheckCircle2, Loader2, Award, RefreshCw, HelpCircle, Clock } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

export function WeeklyChallengesSidebar() {
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);
    const [challenges, setChallenges] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [claimingId, setClaimingId] = useState<string | null>(null);
    const [userId, setUserId] = useState<string | null>(null);
    const [weekEndAt, setWeekEndAt] = useState<string | null>(null);
    const [timeLeft, setTimeLeft] = useState<string>("--:--:--");

    const [isRefreshing, setIsRefreshing] = useState(false);

    const loadChallenges = async (isManual = false) => {
        if (isManual) setIsRefreshing(true);
        else setLoading(true);

        const res = await fetchActiveWeeklyChallenges();
        if (res.success) {
            setChallenges(res.data);
            if (res.data.length > 0) {
                setWeekEndAt(res.data[0].week_end_at);
            } else {
                setWeekEndAt(null);
            }
        }

        if (isManual) setIsRefreshing(false);
        else setLoading(false);
    };

    useEffect(() => {
        if (!isOpen) return;
        if (challenges.length === 0) {
            loadChallenges();
        }

        const interval = setInterval(() => {
            if (!weekEndAt) {
                setTimeLeft("--:--:--");
                return;
            }
            const EndDate = new Date(weekEndAt).getTime();
            const now = new Date().getTime();
            const distance = EndDate - now;

            if (distance < 0) {
                setTimeLeft("00:00:00");
                return;
            }

            const days = Math.floor(distance / (1000 * 60 * 60 * 24));
            const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((distance % (1000 * 60)) / 1000);

            if (days > 0) {
                setTimeLeft(`${days}d ${hours}h ${minutes}m`);
            } else {
                setTimeLeft(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
            }
        }, 1000);

        return () => clearInterval(interval);
    }, [isOpen, weekEndAt]);

    // Fetch User ID for Realtime Filtering
    useEffect(() => {
        const getSession = async () => {
            const supabase = createClient();
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                setUserId(user.id);
            }
        };
        getSession();
    }, []);

    // Realtime Subscription
    useEffect(() => {
        if (!isOpen || !userId) return;

        const supabase = createClient();

        const channel = supabase.channel('weekly_challenges_progress')
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'pineapple_pass_user_challenge_progress',
                    filter: `user_id=eq.${userId}`
                },
                (payload) => {
                    const updatedRow = payload.new as any;

                    setChallenges(prev => prev.map(c => {
                        if (c.id === updatedRow.active_challenge_id) {
                            const req = c.challenge.stat_requirement;
                            const newCurrent = updatedRow.current_progress;
                            const percent = Math.min((newCurrent / req) * 100, 100);

                            return {
                                ...c,
                                user_progress: {
                                    ...c.user_progress,
                                    current: newCurrent,
                                    percent: percent,
                                    is_completed: updatedRow.is_completed
                                }
                            };
                        }
                        return c;
                    }));
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [isOpen]);

    const handleClaim = async (id: string) => {
        setClaimingId(id);
        const res = await claimWeeklyChallengeReward(id);
        if (res.success) {
            // Optimistically update current modal
            setChallenges(prev => prev.map(c => c.id === id ? { ...c, user_progress: { ...c.user_progress, is_completed: true } } : c));
            // Force Next.js to re-fetch Server Components (like the main Pineapple Pass page behind the sidebar)
            router.refresh();
        } else {
            alert("Claim Failed: " + res.error);
        }
        setClaimingId(null);
    };

    return (
        <>
            {/* Bookmark Trigger Button */}
            <AnimatePresence>
                {!isOpen && (
                    <motion.div
                        initial={{ x: 100 }}
                        animate={{ x: 0 }}
                        exit={{ x: 100 }}
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                        className="fixed right-0 top-1/2 -translate-y-16 z-[70] cursor-pointer group"
                        onClick={() => setIsOpen(true)}
                    >
                        <div className="bg-gradient-to-t from-yellow-700 to-yellow-500 text-black p-3 pr-2 rounded-l-2xl shadow-[-5px_0_20px_rgba(234,179,8,0.3)] flex flex-col items-center gap-3 border-y border-l border-yellow-400 group-hover:from-yellow-500 group-hover:to-yellow-400 transition-colors">
                            <Award className="w-5 h-5 drop-shadow-md" />
                            <span className="[writing-mode:vertical-lr] font-black tracking-widest uppercase text-xs rotate-180 drop-shadow-md">
                                Challenges
                            </span>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Sidebar Overlay */}
            <AnimatePresence>
                {isOpen && (
                    <>
                        {/* Backdrop */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9998]"
                            onClick={() => setIsOpen(false)}
                        />

                        {/* Sidebar Panel */}
                        <motion.div
                            initial={{ x: "100%" }}
                            animate={{ x: 0 }}
                            exit={{ x: "100%" }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="fixed right-0 top-0 bottom-0 w-[420px] max-w-[100vw] bg-background border-l border-border z-[9999] shadow-2xl flex flex-col"
                        >
                            <div className="p-6 border-b border-border flex items-center justify-between bg-card">
                                <div>
                                    <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-yellow-600 uppercase tracking-tighter flex items-center gap-2">
                                        <Award className="w-6 h-6 text-yellow-500" /> Weekly Challenges
                                    </h2>
                                    <div className="flex items-center gap-2 mt-1.5">
                                        <div className="bg-yellow-500/10 border border-yellow-500/20 px-2.5 py-1 rounded-md flex items-center gap-1.5 text-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.1)]">
                                            <Clock className="w-3.5 h-3.5" />
                                            <span className="text-sm font-black tracking-widest tabular-nums leading-none mt-0.5">{timeLeft}</span>
                                        </div>
                                        <div className="group/tooltip relative inline-flex items-center justify-center cursor-help">
                                            <HelpCircle className="w-4 h-4 text-muted-foreground/50 hover:text-muted-foreground transition-colors" />
                                            <div className="absolute top-full mt-2 w-48 p-2 text-xs text-center font-bold tracking-wide rounded border border-border bg-popover text-popover-foreground shadow-xl opacity-0 invisible group-hover/tooltip:opacity-100 group-hover/tooltip:visible transition-all z-50">
                                                Weekly challenges reset every Wednesday.
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button variant="ghost" size="icon" onClick={() => loadChallenges(true)} disabled={isRefreshing} className="rounded-full hover:bg-white/5 text-muted-foreground hover:text-white shrink-0">
                                        <RefreshCw className={`w-5 h-5 ${isRefreshing ? 'animate-spin text-yellow-400' : ''}`} />
                                    </Button>
                                    <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)} className="rounded-full hover:bg-white/5 text-muted-foreground hover:text-white shrink-0">
                                        <ChevronRight className="w-6 h-6" />
                                    </Button>
                                </div>
                            </div>

                            <div className="flex-1 overflow-y-auto p-6 space-y-6 flex flex-col items-center">
                                {loading ? (
                                    <div className="flex justify-center py-24">
                                        <Loader2 className="w-10 h-10 animate-spin text-yellow-500/50" />
                                    </div>
                                ) : challenges.length === 0 ? (
                                    <div className="text-center py-24 text-muted-foreground">
                                        <Target className="w-16 h-16 mx-auto mb-4 opacity-20 text-yellow-500" />
                                        <p className="font-bold tracking-widest uppercase text-sm">No Active Challenges</p>
                                        <p className="text-xs mt-2 opacity-50">Check back later when the rotation occurs.</p>
                                    </div>
                                ) : (
                                    challenges.map((ac) => {
                                        const { challenge, user_progress } = ac;
                                        const req = challenge.stat_requirement;
                                        const isFinished = user_progress.current >= req;
                                        const isClaimed = user_progress.is_completed;

                                        return (
                                            <div key={ac.id} className={`w-full p-6 rounded-2xl border relative overflow-hidden transition-colors ${isClaimed ? 'bg-emerald-950/20 border-emerald-500/30' : 'bg-card border-border hover:border-yellow-500/50'}`}>
                                                {/* Celebratory Background Glow if claimed */}
                                                {isClaimed && (
                                                    <div className="absolute -right-8 -top-8 bg-emerald-500/20 w-32 h-32 rounded-full blur-[40px] pointer-events-none" />
                                                )}

                                                <div className="flex justify-between items-start mb-4 relative z-10 gap-4">
                                                    <div className="flex-1">
                                                        <h3 className={`font-black tracking-tight text-xl leading-tight ${isClaimed ? 'text-emerald-400' : 'text-white'}`}>
                                                            {challenge.title}
                                                        </h3>
                                                        <p className="text-sm text-muted-foreground mt-1.5">{challenge.description}</p>
                                                    </div>
                                                    <div className="bg-yellow-500/10 border border-yellow-500/20 px-3 py-1.5 rounded-lg text-sm font-black text-yellow-500 shrink-0 shadow-[0_0_10px_rgba(234,179,8,0.1)]">
                                                        +{challenge.xp_reward} XP
                                                    </div>
                                                </div>

                                                <div className="mt-6 relative z-10">
                                                    <div className="flex justify-between text-[11px] mb-2 font-black uppercase tracking-widest">
                                                        <span className="text-muted-foreground">Progress</span>
                                                        <span className={isFinished ? 'text-emerald-400' : 'text-yellow-500'}>
                                                            {Math.floor(Math.min(user_progress.current, req)).toLocaleString()} / {req.toLocaleString()}
                                                        </span>
                                                    </div>
                                                    <div className="h-2.5 w-full bg-background rounded-full overflow-hidden border border-border shadow-inner">
                                                        <motion.div
                                                            initial={{ width: 0 }}
                                                            animate={{ width: `${user_progress.percent}%` }}
                                                            transition={{ duration: 1, ease: "easeOut" }}
                                                            className={`h-full rounded-full ${isClaimed ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]' : isFinished ? 'bg-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.5)]' : 'bg-gradient-to-r from-yellow-700 to-yellow-500'}`}
                                                        />
                                                    </div>
                                                </div>

                                                <div className="mt-6 relative z-10">
                                                    {isClaimed ? (
                                                        <div className="w-full flex items-center justify-center gap-2 py-3 text-emerald-400 font-black tracking-widest uppercase text-sm bg-emerald-500/10 rounded-xl border border-emerald-500/30">
                                                            <CheckCircle2 className="w-5 h-5" /> Claimed
                                                        </div>
                                                    ) : isFinished ? (
                                                        <Button
                                                            onClick={() => handleClaim(ac.id)}
                                                            disabled={claimingId === ac.id}
                                                            className="w-full py-6 bg-yellow-500 hover:bg-yellow-400 text-black font-black uppercase tracking-widest text-sm rounded-xl shadow-[0_0_20px_rgba(234,179,8,0.3)] hover:shadow-[0_0_30px_rgba(234,179,8,0.5)] hover:scale-[1.02] transition-all"
                                                        >
                                                            {claimingId === ac.id ? <Loader2 className="w-5 h-5 animate-spin" /> : "Claim XP Reward"}
                                                        </Button>
                                                    ) : (
                                                        <div className="w-full text-center py-3 text-xs text-muted-foreground font-black uppercase tracking-widest bg-background rounded-xl border border-border">
                                                            In Progress...
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </>
    );
}
