"use client";

import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import { User, Gift, Coins, RectangleEllipsis, Loader2, Check, AlertCircle, Clock, ChevronRight, ChevronLeft, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { claimPineapplePassReward, pollItemDeliveryQueue, forceItemDeliveryClaim } from "../actions/pineapple-pass-actions";
import { ClaimDialog } from "@/components/pineapple-pass/claim-dialog";
import { SquareRewardBox } from "@/components/pineapple-pass/square-reward-box";
import { createClient } from "@/utils/supabase/client";
import { AnimatePresence, motion } from "framer-motion";
import Confetti from "react-confetti";
import { useWindowSize } from "react-use";

type PassClientProps = {
    pass: any;
    progress: { total_xp: number, current_level: number, has_premium: boolean };
    claimedRewards: string[]; // level IDs
    user: any;
    isLinked: boolean;
    uniqueXPThesholds: number[];
};

export function PineapplePassClient({ pass, progress, claimedRewards, user, isLinked, uniqueXPThesholds }: PassClientProps) {
    const [liveProgress, setLiveProgress] = useState(progress);
    const [liveClaimed, setLiveClaimed] = useState<string[]>(claimedRewards);
    const loadedImages = useRef(new Set<string>());

    // Sync state when props change (e.g., from router.refresh() triggered by Weekly Challenges)
    useEffect(() => {
        setLiveProgress(progress);
    }, [progress.total_xp, progress.current_level, progress.has_premium]);

    useEffect(() => {
        setLiveClaimed(claimedRewards);
    }, [claimedRewards.length]);

    useEffect(() => {
        if (!user || !pass) return;
        const supabase = createClient();

        const progressSub = supabase.channel('progress-updates')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'pineapple_pass_user_progress', filter: `user_id=eq.${user.id}` }, (payload: any) => {
                if (payload.new && payload.new.pass_id === pass.id) {
                    setLiveProgress({
                        total_xp: payload.new.total_xp,
                        current_level: payload.new.current_level,
                        // If the server already determined we have premium via Tebex fallback,
                        // do not let the realtime DB update override it back to false.
                        has_premium: progress.has_premium || payload.new.has_premium
                    });
                }
            }).subscribe();

        const claimsSub = supabase.channel('claims-updates')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pineapple_pass_rewards_claimed', filter: `user_id=eq.${user.id}` }, (payload: any) => {
                if (payload.new && payload.new.pass_id === pass.id) {
                    setLiveClaimed((prev) => {
                        if (!prev.includes(payload.new.level_id)) return [...prev, payload.new.level_id];
                        return prev;
                    });
                }
            }).subscribe();

        return () => {
            supabase.removeChannel(progressSub);
            supabase.removeChannel(claimsSub);
        };
    }, [user, pass]);

    const { width, height } = useWindowSize();

    const [claimingReward, setClaimingReward] = useState<any | null>(null);
    const [failedQueueId, setFailedQueueId] = useState<string | null>(null);
    const [isClaimDialogOpen, setIsClaimDialogOpen] = useState(false);
    const [claimDialogStatus, setClaimDialogStatus] = useState<"PROCESSING" | "SUCCESS" | "ERROR" | "WARNING_INVENTORY_FULL">("PROCESSING");
    const [claimDialogMessage, setClaimDialogMessage] = useState<string>("Processing your reward...");

    const getErrorMessage = (errorKey: string) => {
        switch (errorKey) {
            case 'INVALID_ITEM': return "The requested item does not exist in-game.";
            case 'PLAYER_OFFLINE': return "You must be online in the server to receive this item.";
            case 'INVENTORY_FULL': return "Your inventory is too full. Please make some space and try again.";
            case 'NO_RESPONSE': return "The game server timed out. Please try again later.";
            default: return errorKey || "An unknown error occurred.";
        }
    };

    const pollQueue = async (queueId: string, levelId: string) => {
        let attempts = 0;
        const maxAttempts = 30; // 30 seconds max

        const interval = setInterval(async () => {
            attempts++;
            if (attempts > maxAttempts) {
                clearInterval(interval);
                setClaimDialogStatus("ERROR");
                setClaimDialogMessage("Timed out waiting for server response. Please check your inventory or try again.");
                // setClaimingReward(null); // Keep it open to show what failed
                return;
            }

            const res = await pollItemDeliveryQueue(queueId);
            if (!res.success) return; // Wait for next tick if API fails momentarily

            if (res.status === 'VALIDATING' || res.status === 'VALIDATED') {
                setClaimDialogMessage("Validating your claim... this may take a few seconds.");
            } else if (res.status === 'COMPLETED') {
                clearInterval(interval);
                setClaimDialogStatus("SUCCESS");
                setClaimDialogMessage("Item will be delivered to your inventory in a moment.");
                if (!liveClaimed.includes(levelId)) setLiveClaimed((prev) => [...prev, levelId]);
            } else if (res.status === 'FAILED') {
                clearInterval(interval);
                if (res.errorReason === 'INVENTORY_FULL') {
                    setFailedQueueId(queueId);
                    setClaimDialogStatus("WARNING_INVENTORY_FULL");
                    setClaimDialogMessage("Your inventory is currently full. Forcing this delivery will cause the item to drop on the ground near your character.");
                } else {
                    setClaimDialogStatus("ERROR");
                    setClaimDialogMessage(getErrorMessage(res.errorReason));
                }
            }
        }, 1000);
    };

    const handleClaim = async (reward: any) => {
        if (!user) {
            alert("Error: You must be logged in to claim rewards.");
            return;
        }

        const levelId = reward.id;
        setClaimingReward(reward);
        setFailedQueueId(null);
        setIsClaimDialogOpen(true);
        setClaimDialogStatus("PROCESSING");
        setClaimDialogMessage("Starting claim process...");

        try {
            const res = await claimPineapplePassReward(levelId);

            if (res.success) {
                if (res.path === 1 && res.queueId) {
                    setClaimDialogMessage("Waiting in queue...");
                    pollQueue(res.queueId, levelId);
                } else if (res.path === 2) {
                    setClaimDialogMessage("Processing your reward...");
                    // Simulate a small delay for UI UX
                    setTimeout(() => {
                        setClaimDialogStatus("SUCCESS");
                        setClaimDialogMessage("Item will be delivered to your inventory in a moment.");
                        if (!liveClaimed.includes(levelId)) setLiveClaimed((prev) => [...prev, levelId]);
                    }, 1500);
                } else if (res.path === 3) {
                    setClaimDialogMessage("Applying your cosmetic...");
                    setTimeout(() => {
                        setClaimDialogStatus("SUCCESS");
                        setClaimDialogMessage("Cosmetic unlocked successfully!");
                        if (!liveClaimed.includes(levelId)) setLiveClaimed((prev) => [...prev, levelId]);
                    }, 1000);
                } else {
                    // Fallback success
                    setClaimDialogStatus("SUCCESS");
                    setClaimDialogMessage("Item will be delivered to your inventory in a moment.");
                    if (!liveClaimed.includes(levelId)) setLiveClaimed((prev) => [...prev, levelId]);
                }
            } else {
                setClaimDialogStatus("ERROR");
                setClaimDialogMessage("Action Failed: " + res.error);
            }
        } catch (e: any) {
            setClaimDialogStatus("ERROR");
            setClaimDialogMessage("Action Failed: " + e.message);
        }
    };

    const renderRewardIcon = (reward: any, onLoad?: () => void) => {
        if (reward?.pz_item?.icon_url) {
            return (
                <div className="relative w-16 h-16 drop-shadow-2xl">
                    <Image src={reward.pz_item.icon_url} fill alt="Icon" className="object-contain" style={{ imageRendering: "pixelated" }} onLoad={onLoad} />
                </div>
            );
        }

        const category = reward.reward_category;
        const type = reward.reward_type;

        if (category === "WEBSITE" && reward.asset_url) {
            return (
                <div className="relative w-[72px] h-[72px] drop-shadow-xl">
                    <Image src={reward.asset_url} fill alt="Cosmetic" className="object-contain" onLoad={onLoad} />
                </div>
            );
        }

        if (category === "WEBSITE") {
            if (type === "PROFILE_BANNER") return <Image src="/images/banner-icon.png" width={64} height={64} alt="Banner" className="opacity-50 drop-shadow-lg" onLoad={onLoad} />;
            if (type === "AVATAR_BORDER") return <User className="w-16 h-16 text-blue-400 drop-shadow-lg" />;
        } else {
            if (type === "ITEM") return <Gift className="w-16 h-16 text-zinc-400 drop-shadow-lg" />;
            if (type === "WEAPON") return <span className="text-[64px] leading-none drop-shadow-lg">🔫</span>;
            if (type === "MONEY") return <Coins className="w-16 h-16 text-yellow-500 drop-shadow-lg" />;
            if (type === "ROLE") return <RectangleEllipsis className="w-16 h-16 text-purple-500 drop-shadow-lg" />;
        }
        return <Gift className="w-16 h-16 text-zinc-500 drop-shadow-lg" />;
    };

    const [selectedLevelId, setSelectedLevelId] = useState<string | null>(null);
    const [currentPage, setCurrentPage] = useState(0);
    const itemsPerPage = 10;
    const totalPages = Math.ceil(uniqueXPThesholds.length / itemsPerPage);

    // Auto-select the first appropriate level
    if (!selectedLevelId && uniqueXPThesholds.length > 0) {
        let defaultLevelId = pass.levels[0].id; // Fallback to very first
        let defaultPage = 0;
        // Try finding the first un-claimed level
        for (let i = 0; i < uniqueXPThesholds.length; i++) {
            const xpThresh = uniqueXPThesholds[i];
            const levelsAtThresh = pass.levels.filter((l: any) => l.xp_required === xpThresh);
            const reward = levelsAtThresh.find((l: any) => l.reward_category !== 'NONE') || levelsAtThresh[0];
            if (reward && !liveClaimed.includes(reward.id)) {
                defaultLevelId = reward.id;
                defaultPage = Math.floor(i / itemsPerPage);
                break;
            }
        }
        setSelectedLevelId(defaultLevelId);
        setCurrentPage(defaultPage);
    }

    const selectedReward = pass.levels.find((l: any) => l.id === selectedLevelId);

    return (
        <div className="w-full relative z-10">
            <div className="container max-w-[1400px] mx-auto px-4 mt-8 flex flex-col items-center">

                {/* --- PREVIEW BANNER --- */}
                {selectedReward && (() => {
                    const isClaimed = liveClaimed.includes(selectedReward.id);
                    const isUnlocked = liveProgress.total_xp >= selectedReward.xp_required;
                    const isPremiumLocked = isUnlocked && selectedReward.track_type === 'PREMIUM' && !liveProgress.has_premium;

                    const xpShortfall = Math.max(0, selectedReward.xp_required - liveProgress.total_xp);
                    const progressPercent = Math.min(100, Math.max(0, (liveProgress.total_xp / selectedReward.xp_required) * 100));

                    // Determine visual theme based on track and rarity
                    let themeColor = "border-border";
                    let glowColor = "shadow-md";

                    if (selectedReward.track_type === 'PREMIUM') {
                        themeColor = "border-yellow-500/30 ring-1 ring-yellow-500/10";
                        glowColor = "shadow-[0_0_30px_rgba(234,179,8,0.05)]";
                    } else if (selectedReward.track_type === 'FREE') {
                        themeColor = "border-blue-500/30 ring-1 ring-blue-500/10";
                        glowColor = "shadow-[0_0_30px_rgba(59,130,246,0.05)]";
                    }

                    if (selectedReward.wm_detail?.rarity === 'legendary') themeColor = "border-orange-500/40 ring-1 ring-orange-500/20";
                    if (selectedReward.wm_detail?.rarity === 'epic') themeColor = "border-purple-500/40 ring-1 ring-purple-500/20";
                    if (selectedReward.wm_detail?.rarity === 'insane') themeColor = "border-red-500/40 ring-1 ring-red-500/20";

                    return (
                        <div className="w-full max-w-6xl flex flex-col gap-6 mb-16">
                            <Card className={`w-full min-h-[440px] md:min-h-[400px] rounded-[32px] bg-card overflow-hidden relative ${themeColor} ${glowColor} transition-all duration-500`}>
                                {/* Inner Container */}
                                <div className="w-full h-full p-6 md:p-12 flex flex-col md:flex-row gap-8 md:gap-16 items-center relative z-10">

                                    {/* Background ambient glow */}
                                    <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
                                        <div className={`absolute -top-[50%] -left-[10%] w-[120%] h-[150%] opacity-[0.05] md:opacity-[0.08] lg:opacity-10 bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] ${selectedReward.track_type === 'PREMIUM' ? 'from-yellow-500' : 'from-blue-500'} via-transparent to-transparent`} />
                                    </div>

                                    {/* Reward Icon Display */}
                                    <div className="relative z-10 shrink-0 group w-full md:w-auto flex justify-center">
                                        <div className={`absolute inset-0 bg-gradient-to-tr ${themeColor} blur-2xl opacity-50 group-hover:opacity-100 transition-opacity duration-700 rounded-full`} />
                                        <div className="w-48 h-48 md:w-72 md:h-72 bg-gradient-to-b from-white-5 to-transparent rounded-3xl border border-white/10 flex items-center justify-center p-8 relative backdrop-blur-xl shadow-2xl transform transition-transform duration-500 group-hover:scale-105 group-hover:-rotate-3 bg-white/5">
                                            <div className="scale-[2.5] relative w-full h-full flex items-center justify-center filter drop-shadow-[0_20px_20px_rgba(0,0,0,0.8)]">
                                                {renderRewardIcon(selectedReward)}
                                            </div>
                                        </div>

                                        {/* Status Badge floating on image */}
                                        <div className="absolute -bottom-4 right-0 md:-right-4 z-20">
                                            {isClaimed ? (
                                                <div className="flex items-center gap-2 bg-emerald-950/80 border border-emerald-500 text-emerald-400 px-6 py-3 rounded-full backdrop-blur-md shadow-2xl font-black tracking-widest text-sm uppercase">
                                                    <Check className="w-5 h-5" /> Claimed
                                                </div>
                                            ) : isPremiumLocked ? (
                                                <div className="flex items-center gap-2 bg-rose-950/80 border border-rose-500 text-rose-400 px-6 py-3 rounded-full backdrop-blur-md shadow-2xl font-black tracking-widest text-sm uppercase">
                                                    <Lock className="w-5 h-5" /> Premium Required
                                                </div>
                                            ) : isUnlocked ? (
                                                <Button onClick={() => handleClaim(selectedReward)} disabled={claimingReward?.id === selectedReward.id} className="bg-yellow-500 hover:bg-yellow-400 text-black h-auto px-6 py-3 font-black uppercase tracking-widest rounded-full shadow-[0_0_20px_rgba(234,179,8,0.4)] hover:shadow-[0_0_30px_rgba(234,179,8,0.6)] hover:scale-105 transition-all">
                                                    {claimingReward?.id === selectedReward.id ? "Claiming..." : "Claim Now"} <ChevronRight className="w-5 h-5 ml-1" />
                                                </Button>
                                            ) : (
                                                <div className="flex items-center gap-2 bg-sky-950/30 border border-zinc-700 text-zinc-400 px-6 py-3 rounded-full backdrop-blur-md shadow-2xl font-black tracking-widest text-sm uppercase">
                                                    <Lock className="w-4 h-4" /> Locked
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Information Layout */}
                                    <div className="flex-1 w-full space-y-6 relative z-10 text-center md:text-left mt-8 md:mt-0">
                                        {/* Header info */}
                                        <div className="flex flex-col gap-2 items-center md:items-start">
                                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-1">
                                                <Badge className={`bg-transparent border uppercase tracking-widest font-black text-[10px] md:text-xs px-2 py-0.5 rounded-md ${selectedReward.track_type === 'PREMIUM' ? 'text-yellow-500 border-yellow-500/50' : 'text-blue-400 border-blue-400/50'
                                                    }`}>
                                                    {selectedReward.track_type} TRACK
                                                </Badge>
                                                <span className="text-zinc-500 font-black uppercase tracking-widest text-xs md:text-sm">LEVEL {selectedReward.level}</span>
                                            </div>

                                            {(() => {
                                                if (selectedReward.reward_category === "NONE") {
                                                    return <h2 className="text-4xl md:text-6xl font-black text-white/20 uppercase">No Reward</h2>;
                                                }

                                                let primaryTitle = "Unknown";
                                                let categoryLabel = "";

                                                if (selectedReward.reward_type === 'ITEM') {
                                                    primaryTitle = selectedReward.pz_item?.display_name || selectedReward.reward_data?.item_id;
                                                    categoryLabel = `Item • x${selectedReward.reward_data?.count || 1} `;
                                                } else if (selectedReward.reward_type === 'WEAPON') {
                                                    primaryTitle = selectedReward.pz_item?.display_name || selectedReward.reward_data?.item_id;
                                                    categoryLabel = `Weapon`;
                                                } else if (selectedReward.reward_type === 'MONEY') {
                                                    primaryTitle = `${selectedReward.reward_data?.amount} Coins`;
                                                    categoryLabel = "Currency";
                                                } else if (selectedReward.reward_type === 'ROLE') {
                                                    primaryTitle = `${selectedReward.reward_data?.roleName} Role`;
                                                    categoryLabel = "Discord & Chat Role";
                                                } else if (['PROFILE_BANNER', 'AVATAR_BORDER'].includes(selectedReward.reward_type)) {
                                                    primaryTitle = selectedReward.reward_type.replace("_", " ");
                                                    categoryLabel = "Profile Cosmetic";
                                                }

                                                return (
                                                    <div className="flex flex-col items-center md:items-start gap-1">
                                                        <h2 className="text-3xl md:text-4xl lg:text-5xl font-black text-white uppercase tracking-tight drop-shadow-md leading-none max-w-2xl">
                                                            {primaryTitle}
                                                        </h2>
                                                        <div className="flex flex-wrap justify-center md:justify-start items-center gap-2 mt-2">
                                                            <span className="text-blue-400/80 font-bold uppercase tracking-widest text-[10px] md:text-xs bg-blue-950/30 px-2 py-1 rounded-md border border-blue-900/50 shadow-inner">
                                                                {categoryLabel}
                                                            </span>
                                                            {selectedReward.reward_type === "WEAPON" && selectedReward.wm_detail && (
                                                                <span className={`text-xs font-black uppercase tracking-wider px-2 py-1 rounded-md border ${selectedReward.wm_detail.rarity === 'legendary' ? 'text-orange-500 border-orange-500/50 bg-orange-950/30' :
                                                                    selectedReward.wm_detail.rarity === 'insane' ? 'text-red-500 border-red-500/50 bg-red-950/30' :
                                                                        selectedReward.wm_detail.rarity === 'epic' ? 'text-purple-500 border-purple-500/50 bg-purple-950/30' :
                                                                            selectedReward.wm_detail.rarity === 'rare' ? 'text-blue-500 border-blue-500/50 bg-blue-950/30' :
                                                                                'text-slate-400 border-slate-700 bg-slate-800'
                                                                    } `}>
                                                                    {selectedReward.wm_detail.rarity}
                                                                </span>
                                                            )}
                                                            {(selectedReward.reward_type === 'ITEM' || selectedReward.reward_type === 'WEAPON') && (
                                                                <span className="text-zinc-500 font-mono text-[10px] md:text-xs font-medium bg-zinc-900/50 px-2 py-1 rounded-md border border-zinc-800">
                                                                    ID: {selectedReward.reward_data?.item_id}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })()}
                                        </div>

                                        {/* Weapon Specifics block */}
                                        {selectedReward.reward_type === "WEAPON" && selectedReward.wm_detail && (
                                            <div className="pt-6 border-t border-border mt-4 w-full">
                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                                                    {/* Weapon Details Column */}
                                                    <div className="w-full col-span-1">
                                                        <h4 className="text-[10px] uppercase font-black text-muted-foreground tracking-widest text-center md:text-left mb-3">Weapon Details</h4>
                                                        <div className="flex flex-col justify-center md:justify-start gap-3 w-full">
                                                            <div className="flex flex-col bg-muted/50 border border-border rounded-lg px-3 py-2 shrink-0">
                                                                <span className="text-[9px] text-muted-foreground uppercase font-black tracking-widest mb-1">Type</span>
                                                                <span className="text-xs font-bold text-foreground uppercase">{selectedReward.wm_detail.weapon_type}</span>
                                                            </div>
                                                            <div className="flex flex-col bg-muted/50 border border-border rounded-lg px-3 py-2 shrink-0 flex-1 min-w-[120px]">
                                                                <span className="text-[9px] text-muted-foreground uppercase font-black tracking-widest mb-1">Modifier</span>
                                                                <div className="flex items-center">
                                                                    <span className="text-xs font-black tracking-wide uppercase truncate max-w-full" style={{ color: selectedReward.wm_detail.font_color ? `rgb(${selectedReward.wm_detail.font_color.join(',')})` : 'inherit' }}>
                                                                        {selectedReward.wm_detail.modifier_name}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Stat Multipliers */}
                                                    {selectedReward.wm_detail.stats_multipliers && Object.keys(selectedReward.wm_detail.stats_multipliers).length > 0 && (
                                                        <div className="w-full col-span-2">
                                                            <h4 className="text-[10px] uppercase font-black text-muted-foreground tracking-widest text-center md:text-left mb-3">Performance Enhancements</h4>
                                                            <div className="grid grid-cols-3 gap-2 w-full">
                                                                {Object.entries(selectedReward.wm_detail.stats_multipliers).map(([stat, val]: [string, any]) => {
                                                                    let renderVal: string | number = val;
                                                                    let isPositive = false;

                                                                    if (typeof val === 'number') {
                                                                        const percentageDiff = Math.round((val - 1) * 100);

                                                                        if (val > 1) {
                                                                            renderVal = `+ ${percentageDiff}% `;
                                                                            isPositive = true;
                                                                        } else if (val < 1) {
                                                                            renderVal = `${percentageDiff}% `; // Negative is implicit
                                                                            isPositive = false;
                                                                        } else {
                                                                            renderVal = `+ 0 % `;
                                                                            isPositive = true;
                                                                        }
                                                                    }

                                                                    return (
                                                                        <div key={stat} className="flex flex-col bg-muted/30 border border-border rounded-md px-3 py-1.5 w-full shrink-0 shadow-sm">
                                                                            <span className="text-muted-foreground font-bold uppercase text-[9px] tracking-widest leading-none mb-1">{stat.replace(/_/g, " ")}</span>
                                                                            <span className={`font-mono text-xs font-black leading-none ${isPositive ? 'text-emerald-500' : 'text-rose-500'}`}>
                                                                                {renderVal}
                                                                            </span>
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </Card>
                        </div>
                    );
                })()}

                {/* --- SELECTION TRACK PAGINATION CONTROLS --- */}
                <div className="w-full max-w-[1200px] flex flex-col md:flex-row justify-between items-end md:items-center px-4 mt-8 mb-6 border-b border-white/10 pb-4 gap-4">
                    {/* Left: Mini Progress Tracker */}
                    <div className="flex-1 w-full md:w-auto">
                        {selectedReward ? (() => {
                            const isUnlocked = liveProgress.total_xp >= selectedReward.xp_required;
                            const xpShortfall = Math.max(0, selectedReward.xp_required - liveProgress.total_xp);
                            const progressPercent = Math.min(100, Math.max(0, (liveProgress.total_xp / selectedReward.xp_required) * 100));
                            const selectedVirtualLevel = uniqueXPThesholds.indexOf(selectedReward.xp_required) + 1;

                            return isUnlocked ? (
                                <div className="flex items-center gap-3 text-emerald-400">
                                    <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-emerald-500/20 flex items-center justify-center border border-emerald-500/50 shrink-0 shadow-[0_0_15px_rgba(16,185,129,0.2)]">
                                        <Check className="w-4 h-4 md:w-5 md:h-5" />
                                    </div>
                                    <div className="flex flex-col">
                                        <div className="flex items-center gap-2">
                                            <span className="font-black text-sm md:text-base uppercase tracking-widest text-emerald-300">Level {selectedVirtualLevel} Unlocked</span>
                                        </div>
                                        <span className="text-[10px] text-emerald-500/80 uppercase tracking-widest font-medium">{selectedReward.xp_required.toLocaleString()} XP Obtained</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="w-full max-w-md space-y-2 relative z-10">
                                    <div className="flex justify-between items-end">
                                        <div className="flex flex-col shrink-0">
                                            <div className="flex items-center gap-2 mb-0.5">
                                                <Lock className="w-3 h-3 text-zinc-500" />
                                                <span className="font-black text-zinc-300 text-xs uppercase tracking-widest">Level {selectedVirtualLevel} Progress</span>
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-medium bg-black/40 px-2 py-0.5 mr-14 rounded inline-block w-max">Need <span className="text-yellow-500 font-bold">{xpShortfall.toLocaleString()}</span> more XP</span>
                                            <span className="text-sm md:text-base font-black text-white">{liveProgress.total_xp.toLocaleString()}</span>
                                            <span className="text-zinc-600 text-[10px] md:text-xs font-bold"> / {selectedReward.xp_required.toLocaleString()}</span>
                                        </div>
                                    </div>
                                    <div className="w-full h-2.5 bg-card/90 rounded-full overflow-hidden border border-white/5 shadow-inner relative">
                                        <div className="absolute top-0 left-0 h-full bg-gradient-to-r from-yellow-600 via-yellow-400 to-yellow-300 rounded-full transition-all duration-1000 ease-out shadow-[0_0_10px_rgba(250,204,21,0.5)]" style={{ width: `${progressPercent}% ` }} />
                                    </div>
                                </div>
                            );
                        })() : <div />}
                    </div>

                    {/* Right: Condensed Pagination */}
                    <div className="flex items-center gap-2 bg-slate-900/80 backdrop-blur-md rounded-full border border-blue-900/50 px-2 py-1.5 shrink-0 shadow-[0_0_15px_rgba(30,58,138,0.2)]">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setCurrentPage(p => Math.max(0, p - 1))}
                            disabled={currentPage === 0}
                            className="h-8 w-8 rounded-full text-blue-300 hover:text-white hover:bg-blue-800/50 disabled:opacity-30 disabled:hover:bg-transparent"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </Button>
                        <div className="flex flex-col items-center justify-center min-w-[70px]">
                            <span className="text-blue-100 font-black text-xs uppercase tracking-widest drop-shadow-md">
                                {currentPage + 1} / {totalPages || 1}
                            </span>
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setCurrentPage(p => Math.min(totalPages - 1, p + 1))}
                            disabled={currentPage >= totalPages - 1}
                            className="h-8 w-8 rounded-full text-blue-300 hover:text-white hover:bg-blue-800/50 disabled:opacity-30 disabled:hover:bg-transparent"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </Button>
                    </div>
                </div>

                {/* --- SELECTION TRACK --- */}
                <div className="w-full relative overflow-hidden pb-8 flex justify-center min-h-[220px] overflow-visible">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={currentPage}
                            initial={{ opacity: 0, x: 30 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -30 }}
                            transition={{ duration: 0.25, ease: "easeOut" }}
                            className="flex flex-wrap justify-center items-center gap-2 sm:gap-3 lg:gap-4 w-full max-w-[1200px]"
                        >

                            {uniqueXPThesholds.slice(currentPage * itemsPerPage, (currentPage + 1) * itemsPerPage).map((xpThreshold) => {
                                const idx = uniqueXPThesholds.indexOf(xpThreshold);
                                const levelsAtThisXP = pass.levels.filter((l: any) => l.xp_required === xpThreshold);
                                const reward = levelsAtThisXP.find((l: any) => l.reward_category !== 'NONE') || levelsAtThisXP[0];
                                if (!reward) return null;

                                const trackType = reward.track_type;
                                const virtualLevel = idx + 1;
                                const isUnlocked = liveProgress.total_xp >= xpThreshold;
                                const isCurrent = liveProgress.current_level === virtualLevel;
                                const isSelected = selectedReward?.id === reward.id;

                                return (
                                    <div
                                        key={xpThreshold}
                                        className={`relative flex flex-col items-center w-[75px] sm:w-[85px] lg:w-[100px] shrink-0 group cursor-pointer transition-transform duration-300 ${isSelected ? 'scale-110 z-20' : 'hover:scale-105 opacity-80 hover:opacity-100 z-10'} `}
                                        onClick={() => setSelectedLevelId(reward.id)}
                                    >
                                        {/* Top Container: FREE / PREMIUM Stamped Label */}
                                        <div className={`w-full px-2 py-1 text-center text-[8px] md:text-[9px] font-black tracking-widest rounded-full uppercase shadow-md mb-2 transition-transform duration-300 
                                            ${isSelected ? 'translate-y-[-5px]' : ''}
                                            ${trackType === 'PREMIUM' ? 'bg-yellow-900/40 text-yellow-500 border border-yellow-500/30' : 'bg-blue-950/60 text-blue-400 border border-blue-500/30'} `}>
                                            {trackType}
                                        </div>

                                        {/* Middle Container: Icon Banner */}
                                        <div className="w-full h-[75px] sm:h-[85px] lg:h-[100px] shadow-xl relative rounded-2xl">
                                            {reward.reward_category !== 'NONE' ? (
                                                <SquareRewardBox
                                                    reward={reward}
                                                    isUnlocked={isUnlocked && (trackType !== 'PREMIUM' || liveProgress.has_premium)}
                                                    isClaimed={liveClaimed.includes(reward.id)}
                                                    onClaim={(e: any) => { e.stopPropagation(); handleClaim(reward); }}
                                                    isClaiming={claimingReward?.id === reward.id}
                                                    renderIcon={(onLoad: () => void) => renderRewardIcon(reward, onLoad)}
                                                    track={trackType}
                                                    isPremiumLocked={isUnlocked && trackType === 'PREMIUM' && !liveProgress.has_premium}
                                                    forceHover={isSelected}
                                                    alreadyLoaded={loadedImages.current.has(reward.id)}
                                                    onLoaded={() => loadedImages.current.add(reward.id)}
                                                />
                                            ) : (
                                                <div className="h-full w-full rounded-2xl border border-dashed border-white/5 bg-white/[0.01]" />
                                            )}
                                        </div>

                                        {/* Bottom Container: Level Label */}
                                        <div className={`w-full mt-2 py-1.5 text-center text-[10px] md:text-xs font-bold tracking-widest rounded-full uppercase transition-all shadow-md 
                                            ${isSelected ? 'bg-yellow-500 text-black shadow-[0_0_15px_rgba(234,179,8,0.5)] ring-2 ring-yellow-400'
                                                : isUnlocked && !liveClaimed.includes(reward.id) && !(trackType === 'PREMIUM' && !liveProgress.has_premium) ? 'bg-yellow-500/20 text-yellow-500 border border-yellow-500/50 shadow-[0_0_10px_rgba(234,179,8,0.2)]'
                                                    : isUnlocked && liveClaimed.includes(reward.id) ? 'bg-emerald-950/60 text-emerald-500 border border-emerald-500/30'
                                                        : 'bg-slate-900/80 text-slate-500 border border-slate-700/50'
                                            } `}>
                                            Level {virtualLevel}
                                        </div>
                                        {/* XP Requirement Indicator (optional, keeping it tiny below) */}
                                        <div className="text-[10px] font-mono mt-3 text-zinc-600 group-hover:text-yellow-600 transition-colors">
                                            {xpThreshold.toLocaleString()} XP
                                        </div>
                                    </div>
                                );
                            })}
                        </motion.div>
                    </AnimatePresence>
                </div>
            </div >

            {/* Confetti Celebration */}
            {isClaimDialogOpen && claimDialogStatus === "SUCCESS" && (
                <div className="fixed inset-0 z-[99999] pointer-events-none flex items-center justify-center">
                    <Confetti
                        width={width}
                        height={height}
                        recycle={false}
                        numberOfPieces={500}
                        gravity={0.15}
                        style={{ position: 'absolute', top: 0, left: 0 }}
                    />
                </div>
            )}

            {/* Claim Progress Dialog */}
            <ClaimDialog
                isOpen={isClaimDialogOpen}
                onOpenChange={(open) => {
                    if (claimDialogStatus !== "PROCESSING" || !open) {
                        setIsClaimDialogOpen(open);
                        if (!open) setClaimingReward(null);
                    }
                }}
                status={claimDialogStatus}
                message={claimDialogMessage}
                reward={claimingReward}
                icon={claimingReward ? renderRewardIcon(claimingReward) : null}
                renderIcon={claimingReward ? (onLoad) => renderRewardIcon(claimingReward, onLoad) : undefined}
                onForceClaim={async () => {
                    if (!failedQueueId) return;
                    setClaimDialogStatus("PROCESSING");
                    setClaimDialogMessage("Forcing reward delivery...");
                    const res = await forceItemDeliveryClaim(failedQueueId);
                    if (res.success) {
                        setClaimDialogStatus("SUCCESS");
                        setClaimDialogMessage("Item will be dropped near your character in a moment!");
                        setLiveClaimed((prev) => [...prev, claimingReward.id]);
                    } else {
                        setClaimDialogStatus("ERROR");
                        setClaimDialogMessage(`Force claim failed: ${res.error}`);
                    }
                }}
                onClose={() => {
                    setIsClaimDialogOpen(false);
                    setClaimingReward(null);
                }}
            />
        </div>
    );
}
