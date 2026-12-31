"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { fetchUnclaimedPastRewards, claimPineapplePassReward, pollItemDeliveryQueue, forceItemDeliveryClaim } from "@/app/actions/pineapple-pass-actions";
import { Button } from "@/components/ui/button";
import { ClaimDialog } from "@/components/pineapple-pass/claim-dialog";
import { ChevronRight, Bookmark, Target, CheckCircle2, Loader2, Award, RefreshCw, Gift, Coins, Shield } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import Image from "next/image";

export function UnclaimedRewardsSidebar() {
    const [isOpen, setIsOpen] = useState(false);
    const [rewards, setRewards] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [claimingId, setClaimingId] = useState<string | null>(null);
    const [claimingReward, setClaimingReward] = useState<any | null>(null);
    const [failedQueueId, setFailedQueueId] = useState<string | null>(null);
    const [isClaimDialogOpen, setIsClaimDialogOpen] = useState(false);
    const [claimDialogStatus, setClaimDialogStatus] = useState<"PROCESSING" | "SUCCESS" | "ERROR" | "WARNING_INVENTORY_FULL">("PROCESSING");
    const [claimDialogMessage, setClaimDialogMessage] = useState<string>("Processing your reward...");

    const [isRefreshing, setIsRefreshing] = useState(false);

    const loadRewards = async (isManual = false) => {
        if (isManual) setIsRefreshing(true);
        else setLoading(true);

        const res = await fetchUnclaimedPastRewards();
        if (res.success) {
            setRewards(res.data || []);
        }

        if (isManual) setIsRefreshing(false);
        else setLoading(false);
    };

    useEffect(() => {
        if (isOpen && rewards.length === 0) {
            loadRewards();
        }
    }, [isOpen]);


    const getErrorMessage = (errorKey: string) => {
        switch (errorKey) {
            case 'INVALID_ITEM': return "The requested item does not exist in-game.";
            case 'PLAYER_OFFLINE': return "You must be online in the server to receive this item.";
            case 'INVENTORY_FULL': return "Your inventory is too full. Please make some space and try again.";
            case 'NO_RESPONSE': return "The game server timed out. Please try again later.";
            default: return errorKey || "An unknown error occurred.";
        }
    };

    const pollQueue = async (queueId: string, levelId: string, passId: string) => {
        let attempts = 0;
        const maxAttempts = 30; // 30 seconds max

        const interval = setInterval(async () => {
            attempts++;
            if (attempts > maxAttempts) {
                clearInterval(interval);
                setClaimDialogStatus("ERROR");
                setClaimDialogMessage("Timed out waiting for server response. Please check your inventory or try again.");
                setClaimingId(null);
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
                setRewards(prev => prev.filter(r => r.level.id !== levelId));
                setClaimingId(null);
            } else if (res.status === 'FAILED') {
                clearInterval(interval);
                if (res.errorReason === 'INVENTORY_FULL') {
                    setFailedQueueId(queueId);
                    setClaimDialogStatus("WARNING_INVENTORY_FULL");
                    setClaimDialogMessage("Your inventory is currently full. Forcing this delivery will cause the item to drop on the ground near your character.");
                } else {
                    setClaimDialogStatus("ERROR");
                    setClaimDialogMessage(getErrorMessage(res.errorReason));
                    setClaimingId(null);
                }
            }
        }, 1000);
    };

    const handleClaim = async (rewardData: any) => {
        const passId = rewardData.pass.id;
        const levelId = rewardData.level.id;

        setClaimingId(levelId);
        setClaimingReward(rewardData.level);
        setFailedQueueId(null);
        setIsClaimDialogOpen(true);
        setClaimDialogStatus("PROCESSING");
        setClaimDialogMessage("Starting claim process...");

        try {
            const res = await claimPineapplePassReward(levelId);

            if (res.success) {
                if (res.path === 1 && res.queueId) {
                    setClaimDialogMessage("Waiting in queue...");
                    pollQueue(res.queueId, levelId, passId);
                } else if (res.path === 2) {
                    setClaimDialogMessage("Processing your reward...");
                    setTimeout(() => {
                        setClaimDialogStatus("SUCCESS");
                        setClaimDialogMessage("Item will be delivered to your inventory in a moment.");
                        setRewards(prev => prev.filter(r => r.level.id !== levelId));
                        setClaimingId(null);
                    }, 1500);
                } else if (res.path === 3) {
                    setClaimDialogMessage("Applying your cosmetic...");
                    setTimeout(() => {
                        setClaimDialogStatus("SUCCESS");
                        setClaimDialogMessage("Cosmetic unlocked successfully!");
                        setRewards(prev => prev.filter(r => r.level.id !== levelId));
                        setClaimingId(null);
                    }, 1000);
                } else {
                    // Fallback success
                    setClaimDialogStatus("SUCCESS");
                    setClaimDialogMessage("Item will be delivered to your inventory in a moment.");
                    setRewards(prev => prev.filter(r => r.level.id !== levelId));
                    setClaimingId(null);
                }
            } else {
                setClaimDialogStatus("ERROR");
                setClaimDialogMessage("Action Failed: " + res.error);
                setClaimingId(null);
            }
        } catch (e: any) {
            setClaimDialogStatus("ERROR");
            setClaimDialogMessage("Action Failed: " + e.message);
            setClaimingId(null);
        }
    };

    const renderRewardIcon = (level: any) => {
        if (!level) return null;
        if (level.reward_category === 'WEBSITE' && level.asset_url) {
            return <img src={level.asset_url} alt="Cosmetic" className="w-16 h-16 object-cover drop-shadow-lg" />;
        }
        if ((level.reward_type === 'ITEM' || level.reward_type === 'WEAPON') && level.pz_item?.icon_url) {
            return <img src={level.pz_item.icon_url} alt="Item" className="w-16 h-16 object-contain drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]" style={{ imageRendering: 'pixelated' }} />;
        }
        if (level.reward_type === 'MONEY') return <Coins className="w-12 h-12 text-yellow-500 drop-shadow-[0_0_10px_rgba(234,179,8,0.5)]" />;
        if (level.reward_type === 'ROLE') return <Shield className="w-12 h-12 text-purple-500 drop-shadow-[0_0_10px_rgba(168,85,247,0.5)]" />;
        return <Gift className="w-12 h-12 text-emerald-500/50 drop-shadow-lg" />;
    };

    return (
        <>
            {/* Bookmark Trigger Button - Positioned below the Weekly one */}
            <AnimatePresence>
                {!isOpen && (
                    <motion.div
                        initial={{ x: 100 }}
                        animate={{ x: 0 }}
                        exit={{ x: 100 }}
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                        className="fixed right-0 top-1/2 mt-24 z-[70] cursor-pointer group"
                        onClick={() => setIsOpen(true)}
                    >
                        <div className="bg-gradient-to-t from-emerald-700 to-emerald-500 text-black p-3 pr-2 rounded-l-2xl shadow-[-5px_0_20px_rgba(16,185,129,0.3)] flex flex-col items-center gap-3 border-y border-l border-emerald-400 group-hover:from-emerald-500 group-hover:to-emerald-400 transition-colors">
                            <Gift className="w-5 h-5 drop-shadow-md" />
                            <span className="[writing-mode:vertical-lr] font-black tracking-widest uppercase text-xs rotate-180 drop-shadow-md whitespace-nowrap">
                                Unclaimed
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
                                    <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-emerald-600 uppercase tracking-tighter flex items-center gap-2">
                                        <Gift className="w-6 h-6 text-emerald-500" /> Past Rewards
                                    </h2>
                                    <p className="text-xs font-bold text-muted-foreground mt-1 uppercase tracking-widest">Claim your forgotten loot.</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button variant="ghost" size="icon" onClick={() => loadRewards(true)} disabled={isRefreshing} className="rounded-full hover:bg-white/5 text-muted-foreground hover:text-white shrink-0">
                                        <RefreshCw className={`w-5 h-5 ${isRefreshing ? 'animate-spin text-emerald-400' : ''}`} />
                                    </Button>
                                    <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)} className="rounded-full hover:bg-white/5 text-muted-foreground hover:text-white shrink-0">
                                        <ChevronRight className="w-6 h-6" />
                                    </Button>
                                </div>
                            </div>

                            <div className="flex-1 overflow-y-auto p-6 space-y-6 flex flex-col items-center">
                                {loading ? (
                                    <div className="flex justify-center py-24">
                                        <Loader2 className="w-10 h-10 animate-spin text-emerald-500/50" />
                                    </div>
                                ) : rewards.length === 0 ? (
                                    <div className="text-center py-24 text-muted-foreground">
                                        <Target className="w-16 h-16 mx-auto mb-4 opacity-20 text-emerald-500" />
                                        <p className="font-bold tracking-widest uppercase text-sm">No Unclaimed Rewards</p>
                                        <p className="text-xs mt-2 opacity-50">You're all caught up on past seasons.</p>
                                    </div>
                                ) : (
                                    rewards.map((rewardData, idx) => {
                                        const { pass, level } = rewardData;
                                        const isWeapon = level.reward_type === 'WEAPON';
                                        const isItem = level.reward_type === 'ITEM';
                                        const isMoney = level.reward_type === 'MONEY';
                                        const isRole = level.reward_type === 'ROLE';

                                        let rewardTitle = isItem ? level.pz_item?.display_name || 'Mystery Item' :
                                            isWeapon ? level.wm_detail?.modifier_name + " Weapon" || 'Weapon' :
                                                isMoney ? `${level.reward_data?.amount || 0} COINS` :
                                                    isRole ? `${level.reward_data?.roleName || 'UNKNOWN'} ROLE` :
                                                        level.reward_type;

                                        if (level.reward_category === "WEBSITE") {
                                            rewardTitle = "Cosmetic " + level.reward_type.replace('_', ' ');
                                        }

                                        const seasonName = pass.seasons?.name || 'Unknown Pass';

                                        return (
                                            <div key={`${pass.id}-${level.id}-${idx}`} className={`w-full p-6 rounded-2xl border relative overflow-hidden transition-colors bg-card border-border hover:border-emerald-500/50 shrink-0`}>

                                                <div className="flex justify-between items-start mb-4 relative z-10 gap-4">
                                                    <div className="flex-1">
                                                        <div className="text-[10px] text-emerald-500 font-bold uppercase tracking-widest mb-1 flex items-center gap-1.5">
                                                            {pass.seasons?.logo_url ? (
                                                                <img src={pass.seasons.logo_url} alt="Season" className="w-4 h-4 rounded-sm" />
                                                            ) : null}
                                                            {seasonName} - Lvl {level.level}
                                                        </div>
                                                        <h3 className={`font-black tracking-tight text-xl leading-tight text-white`}>
                                                            {rewardTitle}
                                                        </h3>
                                                        <div className="flex items-center gap-2 mt-2">
                                                            <div className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded ${level.track_type === 'PREMIUM' ? 'bg-yellow-500/20 text-yellow-500' : 'bg-white/10 text-white/50'}`}>
                                                                {level.track_type}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Reward Icon */}
                                                    <div className="w-16 h-16 shrink-0 bg-background rounded-xl border border-border flex items-center justify-center overflow-hidden">
                                                        {level.reward_category === 'WEBSITE' && level.asset_url ? (
                                                            <img src={level.asset_url} alt="Cosmetic" className="w-full h-full object-cover" />
                                                        ) : (level.reward_type === 'ITEM' || level.reward_type === 'WEAPON') && level.pz_item?.icon_url ? (
                                                            <img src={level.pz_item.icon_url} alt="Item" className="max-w-[80%] max-h-[80%] object-contain drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]" style={{ imageRendering: 'pixelated' }} />
                                                        ) : isMoney ? (
                                                            <Coins className="w-8 h-8 text-yellow-500 drop-shadow-[0_0_10px_rgba(234,179,8,0.5)]" />
                                                        ) : isRole ? (
                                                            <Shield className="w-8 h-8 text-purple-500 drop-shadow-[0_0_10px_rgba(168,85,247,0.5)]" />
                                                        ) : (
                                                            <Gift className="w-6 h-6 text-emerald-500/50" />
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="mt-4 relative z-10">
                                                    <Button
                                                        onClick={() => handleClaim(rewardData)}
                                                        disabled={claimingId === level.id}
                                                        className="w-full py-6 bg-emerald-500 hover:bg-emerald-400 text-black font-black uppercase tracking-widest text-sm rounded-xl shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:shadow-[0_0_30px_rgba(16,185,129,0.5)] hover:scale-[1.02] transition-all"
                                                    >
                                                        {claimingId === level.id ? <Loader2 className="w-5 h-5 animate-spin" /> : "Claim Reward"}
                                                    </Button>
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

            <ClaimDialog
                isOpen={isClaimDialogOpen}
                onOpenChange={(open) => {
                    if (claimDialogStatus !== "PROCESSING" || !open) {
                        setIsClaimDialogOpen(open);
                    }
                }}
                status={claimDialogStatus}
                message={claimDialogMessage}
                reward={claimingReward}
                icon={renderRewardIcon(claimingReward)}
                onForceClaim={async () => {
                    if (!failedQueueId || !claimingReward) return;
                    setClaimDialogStatus("PROCESSING");
                    setClaimDialogMessage("Forcing reward delivery...");
                    const res = await forceItemDeliveryClaim(failedQueueId);
                    if (res.success) {
                        setClaimDialogStatus("SUCCESS");
                        setClaimDialogMessage("Item will be dropped near your character in a moment!");
                        setRewards(prev => prev.filter(r => r.level.id !== claimingReward.id));
                        setClaimingId(null);
                    } else {
                        setClaimDialogStatus("ERROR");
                        setClaimDialogMessage(`Force claim failed: ${res.error}`);
                        setClaimingId(null);
                    }
                }}
                onClose={() => setIsClaimDialogOpen(false)}
            />
        </>
    );
}
