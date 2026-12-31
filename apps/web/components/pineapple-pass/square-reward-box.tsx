import { Lock, Check } from "lucide-react";
import { useState, useEffect } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export function SquareRewardBox({ reward, isUnlocked, isClaimed, isClaiming, icon, renderIcon, track, isPremiumLocked = false, forceHover = false, alreadyLoaded = false, hideDecorations = false, onLoaded }: any) {
    const [isImageLoaded, setIsImageLoaded] = useState(alreadyLoaded);

    const hasImage = !!(
        reward?.pz_item?.icon_url ||
        (reward?.reward_category === "WEBSITE" && reward?.asset_url) ||
        (reward?.reward_category === "WEBSITE" && reward?.reward_type === "PROFILE_BANNER")
    );

    useEffect(() => {
        // If there is no image to load, mark as loaded
        if (!hasImage) {
            setIsImageLoaded(true);
            onLoaded?.();
        }
    }, [hasImage]);

    let title = "Unknown";
    let countOrDetail = "";

    if (reward.reward_category === "IN_GAME") {
        if (reward.reward_type === "ITEM") {
            title = reward.pz_item?.display_name || reward.reward_data.item_id || "Item";
            if (reward.reward_data.count > 1) countOrDetail = `x${reward.reward_data.count} `;
        }
        else if (reward.reward_type === "WEAPON") {
            title = reward.pz_item?.display_name || reward.reward_data.item_id || "Weapon";
            countOrDetail = reward.reward_data.rarity || "";
        }
        else if (reward.reward_type === "MONEY") title = `$${reward.reward_data.amount || 0} `;
        else if (reward.reward_type === "ROLE") title = "Role";
    } else {
        title = reward.reward_type === "PROFILE_BANNER" ? "Banner" : "Border";
    }

    // Determine state visual classes
    let containerClass = "relative w-full h-full rounded-xl flex flex-col items-center justify-center border transition-all p-3 text-center overflow-hidden ";

    // Base Style depending on reachability
    if (!isUnlocked || isPremiumLocked) {
        // Locked state: Darker color, no grayscale
        if (track === "PREMIUM") {
            containerClass += "bg-yellow-950/20 border-yellow-900/30 ";
        } else {
            containerClass += "bg-slate-900/80 border-slate-700/50 ";
        }
    } else {
        // Unlocked State: Brighter, normal colors
        if (track === "PREMIUM") {
            containerClass += "bg-gradient-to-b from-yellow-900/80 to-yellow-800/60 border-yellow-500/50 ";
        } else {
            containerClass += "bg-slate-800 border-slate-600/50 ";
        }
    }

    // Add highlighted unclaimed border effect (Unclaimed)
    if (isUnlocked && !isClaimed && !isPremiumLocked) {
        containerClass += "ring-1 ring-white/50 ring-offset-slate-950 ring-offset-2 shadow-[0_0_15px_rgba(255,255,255,0.1)] ";
    }

    // Add glowing effect to the container if forceHovered from Preview Panel
    if (forceHover) {
        containerClass += "border-yellow-500 ring-2 ring-yellow-500/80 shadow-[0_0_20px_rgba(234,179,8,0.4)] -translate-y-1 ";
    }

    const hoverTooltip = `${title} ${countOrDetail}`.trim();

    return (
        <div className={containerClass} title={hoverTooltip}>
            {/* Pulsing Highlight for Unclaimed */}
            {!hideDecorations && isUnlocked && !isClaimed && !isPremiumLocked && (
                <div className="absolute inset-0 bg-white/5 animate-pulse rounded-xl" />
            )}

            <div className={`flex items-center justify-center relative z-10 w-full h-full ${!isUnlocked ? 'text-zinc-600' : (track === 'PREMIUM' ? 'text-yellow-400 drop-shadow-md' : 'text-zinc-300')}`}>
                {/* Skeleton Loader Overlay */}
                {!isImageLoaded && hasImage && (
                    <div className="absolute inset-0 flex items-center justify-center z-20">
                        <Skeleton className="w-12 h-12 md:w-16 md:h-16 rounded-lg bg-white/10" />
                    </div>
                )}
                
                {/* The actual icon content */}
                <div className={`flex items-center justify-center w-full h-full transition-opacity duration-300 ${(!isImageLoaded && hasImage) ? 'opacity-0' : 'opacity-100'}`}>
                    {isPremiumLocked ? <Lock className="w-10 h-10 opacity-30 text-yellow-600" /> : (renderIcon ? renderIcon(() => {
                        setIsImageLoaded(true);
                        onLoaded?.();
                    }) : icon)}
                </div>

                {/* --- Indicator Badges (Item Count, Rarity, Money Amount) --- */}
                {!hideDecorations && reward.reward_category === "IN_GAME" && (
                    <div className="absolute bottom-1 right-1 flex flex-col items-end gap-1 z-30 opacity-90 pointer-events-none">
                        {reward.reward_type === 'ITEM' && reward.reward_data?.count != null && reward.reward_data.count > 1 && (
                            <span className="bg-slate-900/90 text-white text-[10px] font-black px-1.5 py-0.5 rounded-md border border-white/20 shadow-md transform scale-90 sm:scale-100">
                                x{reward.reward_data.count}
                            </span>
                        )}
                        {reward.reward_type === 'MONEY' && reward.reward_data?.amount != null && (
                            <span className="bg-yellow-900/90 text-yellow-400 text-[10px] font-black px-1.5 py-0.5 rounded-md border border-yellow-500/30 shadow-md transform scale-90 sm:scale-100 tracking-wider">
                                ${reward.reward_data.amount}
                            </span>
                        )}
                        {reward.reward_type === 'WEAPON' && reward.wm_detail?.rarity && (
                            <span className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md border shadow-md transform scale-90 sm:scale-100 ${
                                reward.wm_detail.rarity === 'legendary' ? 'text-orange-500 border-orange-500/50 bg-orange-950/90' :
                                reward.wm_detail.rarity === 'insane' ? 'text-red-500 border-red-500/50 bg-red-950/90' :
                                reward.wm_detail.rarity === 'epic' ? 'text-purple-500 border-purple-500/50 bg-purple-950/90' :
                                reward.wm_detail.rarity === 'rare' ? 'text-blue-500 border-blue-500/50 bg-blue-950/90' :
                                reward.wm_detail.rarity === 'great' ? 'text-emerald-500 border-emerald-500/50 bg-emerald-950/90' :
                                'text-slate-300 border-slate-500/50 bg-slate-900/90'
                            }`}>
                                {reward.wm_detail.rarity}
                            </span>
                        )}
                    </div>
                )}
            </div>

            {/* Claimed overlay */}
            {!hideDecorations && isClaimed && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] z-20 flex items-center justify-center rounded-xl">
                    <div className="bg-emerald-500/20 border border-emerald-500/50 text-emerald-400 rounded-full p-2 shadow-[0_0_15px_rgba(16,185,129,0.3)]">
                        <Check className="w-6 h-6" />
                    </div>
                </div>
            )}
            {/* Locked overlay */}
            {!hideDecorations && isPremiumLocked && (
                <div className="absolute top-2 right-2 bg-black/50 rounded-full p-1 border border-yellow-500/30 backdrop-blur-md">
                    <Lock className="w-3 h-3 text-yellow-600 opacity-80" />
                </div>
            )}
        </div>
    );
}
