import { siteConfig } from "@/lib/site-config";
import { createClient } from "@/utils/supabase/server";
import { Badge } from "@/components/ui/badge";
import { LandingNavbar } from "@/components/landing/landing-navbar";
import { PineapplePassClient } from "./pineapple-pass-client";
import { Trophy, ClockAlert, Clock, Skull, Heart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PassCountdown } from "@/components/pineapple-pass/pass-countdown";
import { WeeklyChallengesSidebar } from "@/components/pineapple-pass/weekly-challenges-sidebar";
import { UnclaimedRewardsSidebar } from "@/components/pineapple-pass/unclaimed-rewards-sidebar";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Pineapple Pass | Phoenix Outbreak",
    description: "Earn XP by playing the game and claim exclusive seasonal rewards!",
};

import { unstable_noStore as noStore } from "next/cache";

export default async function PineapplePassPage() {
    noStore(); // Prevent Next.js from aggressively caching this user-specific page route
    const supabase = await createClient();

    // Auth Check
    const { data: { user } } = await supabase.auth.getUser();

    // 1. Fetch Active Pass
    const { data: pass, error } = await supabase
        .from("pineapple_passes")
        .select(`
            id, status, end_at,
            seasons ( id, name, start_at, is_active, logo_url ),
            levels:pineapple_pass_levels (
                *,
                pz_item:pz_items ( display_name, icon_url, extra_data ),
                wm_detail:wm_details ( rarity, modifier_name, font_color, stats_multipliers, weapon_type )
            )
        `)
        .eq("status", "published")
        .single();

    const now = new Date();
    const isPassEnded = pass?.end_at && new Date(pass.end_at) < now;

    if (!pass || isPassEnded) {
        return (
            <div className="min-h-screen container text-white mx-auto relative flex flex-col">
                <div className="flex-1 px-4 py-8 flex flex-col items-center justify-center p-8 text-center bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-yellow-900/20 via-black to-black">
                    <ClockAlert className="w-24 h-24 text-yellow-500/30 mb-6" />
                    <h1 className="text-4xl md:text-6xl font-black uppercase tracking-tighter mb-4 text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-yellow-600">
                        Pineapple Pass
                    </h1>
                    <p className="text-zinc-400 text-lg md:text-xl max-w-lg mb-8">
                        The current season's pass is either being prepared or has ended. Check back soon for new exclusive rewards!
                    </p>
                    <Link href="/">
                        <Button variant="outline" className="border-white/10 hover:bg-white/5">
                            Return Home
                        </Button>
                    </Link>
                </div>
                {user && <UnclaimedRewardsSidebar />}
            </div>
        );
    }

    // 2. Fetch User Progress if logged in
    let progress = { total_xp: 0, current_level: 0, has_premium: false };
    let claimedRewards: string[] = []; // Array of level IDs
    let profile = null;

    if (user) {
        const { data: prog } = await supabase
            .from("pineapple_pass_user_progress")
            .select("*")
            .eq("user_id", user.id)
            .eq("pass_id", pass.id)
            .single();

        if (prog) progress = prog;

        const { data: claims } = await supabase
            .from("pineapple_pass_rewards_claimed")
            .select("level_id")
            .eq("user_id", user.id)
            .eq("pass_id", pass.id);

        if (claims) {
            claimedRewards = claims.map(c => c.level_id);
        }

        const { data: prof, error: profError } = await supabase
            .from("profiles")
            .select("username, pz_username")
            .eq("id", user.id)
            .single();

        if (profError) {
            console.error("Error fetching profile:", profError);
        }

        profile = prof;

        if (profile) {
            const { getRankForUser } = await import("@/app/actions/rank-actions")
            const rankData = await getRankForUser(profile.pz_username)

            if ((rankData?.threshold_amount ?? 0) >= siteConfig.donorThreshold) {
                progress.has_premium = true;
            }
        }
    }

    // Fetch Marketplace Items for WEBSITE cosmetics
    const websiteCosmeticIds = pass.levels
        .filter((l: any) => l.reward_category === "WEBSITE" && l.reward_data?.item_id)
        .map((l: any) => l.reward_data.item_id);

    let cosmeticsMap = new Map();
    if (websiteCosmeticIds.length > 0) {
        const { data: cosmetics } = await supabase
            .from("marketplace_items")
            .select("id, asset_url")
            .in("id", websiteCosmeticIds);

        if (cosmetics) {
            cosmetics.forEach((c: any) => cosmeticsMap.set(c.id, c.asset_url));
        }
    }

    pass.levels = pass.levels.map((l: any) => {
        let enhancedLevel = { ...l };
        
        // Handle wm_detail if it comes back as an array
        if (Array.isArray(l.wm_detail)) {
            enhancedLevel.wm_detail = l.wm_detail[0];
        }

        if (l.reward_category === "WEBSITE" && l.reward_data?.item_id) {
            enhancedLevel.asset_url = cosmeticsMap.get(l.reward_data.item_id) || null;
        }
        return enhancedLevel;
    });

    // Sort levels
    const sortedLevels = pass.levels.sort((a: any, b: any) => a.xp_required - b.xp_required);

    // Calculate max XP
    const maxXP = sortedLevels.length > 0 ? sortedLevels[sortedLevels.length - 1].xp_required : 0;

    // Group levels by XP tier for visual layout
    const uniqueXPThesholds = Array.from(new Set(sortedLevels.map((l: any) => l.xp_required))).sort((a: any, b: any) => a - b);

    // Derived UI details for header
    const seasonLogo = (pass.seasons as any)?.logo_url;
    const seasonName = (pass.seasons as any)?.name || "PINEAPPLE PASS";

    // Dynamically calculate user level to ensure truthfulness
    let calculatedLevel = 0;
    sortedLevels.forEach((l: any, index: number) => {
        if (progress.total_xp >= l.xp_required) {
            calculatedLevel = index + 1;
        }
    });

    return (
        <div className="min-h-screen text-white relative">
            <div className="relative container mx-auto px-4 py-8 max-w-[1400px]">

                {/* Hero Header */}
                <div className="flex flex-col xl:flex-row items-center justify-between gap-4 mb-12 max-w-[1200px] mx-auto">

                    {/* Left: Branding */}
                    <div className="text-center md:text-left flex flex-col md:flex-row items-center gap-6">
                        {/* Season Logo */}
                        <div>
                            <div className="flex items-center justify-center md:justify-start gap-3 mb-2">
                                <h1 className="text-4xl md:text-5xl font-black uppercase tracking-tighter italic text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]">
                                    Pineapple Pass
                                </h1>
                            </div>
                            <div className="flex flex-col sm:flex-row items-center justify-center md:justify-start gap-3">
                                <Badge className="bg-zinc-800 text-zinc-300 px-3 py-1 font-black tracking-widest uppercase border-white/5 flex gap-2 items-center justify-center">
                                    {seasonLogo ? (
                                        <div className="w-3 h-3 md:w-8 md:h-8 shrink-0 rounded-2xl flex items-center justify-center overflow-hidden">
                                            <img src={seasonLogo} alt="Season Logo" className="w-full h-full object-cover" />
                                        </div>
                                    ) : (
                                        <div className="w-3 h-3 md:w-8 md:h-8 shrink-0 rounded-2xl flex items-center justify-center">
                                            <Trophy className="w-8 h-8 text-yellow-500/50" />
                                        </div>
                                    )}

                                    {seasonName}
                                </Badge>
                            </div>
                        </div>
                    </div>

                    {/* Right Side: Dashboard */}
                    <div className="w-full xl:w-auto flex flex-col sm:flex-row items-center gap-4 xl:gap-6 mt-4 xl:mt-0">

                        {/* Countdown component */}
                        <div className="w-full sm:w-auto">
                            <PassCountdown endDate={pass.end_at} />
                        </div>

                        {/* User Stats Card */}
                        <div className="w-full sm:w-auto h-full">
                            {!user ? (
                                <div className="p-4 rounded-2xl bg-zinc-900/40 border border-white/5 h-full flex flex-col justify-center text-center">
                                    <h3 className="text-white font-bold mb-1 text-sm">Log in to track progress</h3>
                                    <Link href="/login" className="mt-2">
                                        <Button size="sm" className="w-full bg-yellow-500 hover:bg-yellow-600 text-black font-black uppercase tracking-widest text-[10px]">
                                            Sign In
                                        </Button>
                                    </Link>
                                </div>
                            ) : (
                                <div className="flex items-center justify-center gap-4 sm:gap-6 p-4 rounded-2xl bg-zinc-900/40 border border-white/5 h-full">
                                    <div className="text-center w-[64px] sm:w-auto flex flex-col items-center">
                                        <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mb-1">Level</div>
                                        <div className="text-2xl font-black text-white leading-none">{calculatedLevel}</div>
                                    </div>

                                    <div className="w-px h-10 bg-white/10" />

                                    <div className="text-center w-[100px] h-full py-3 sm:w-auto">
                                        <div className="text-center w-full sm:w-auto flex flex-col items-center">
                                            <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mb-1">Total Pass XP</div>
                                            <div className="text-2xl font-black text-yellow-500 flex items-baseline justify-center gap-1 leading-none">
                                                {progress.total_xp.toLocaleString()}
                                                <span className="text-xs text-zinc-600 font-bold hidden md:inline-block">/ {maxXP.toLocaleString()}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="w-px h-10 bg-white/10" />

                                    <div className="flex flex-col items-center justify-center w-[100px] sm:w-auto">
                                        {!progress.has_premium ? (
                                            <div className="flex items-center justify-center gap-2 bg-zinc-800/50 border border-white/10 px-3 py-1.5 rounded-lg w-full h-9 relative group">
                                                <span className="text-[10px] font-black text-zinc-300 uppercase tracking-widest">
                                                    Free
                                                </span>
                                                <div className="relative flex items-center justify-center group/icon cursor-help">
                                                    <div className="w-3.5 h-3.5 rounded-full border border-zinc-500 text-zinc-500 flex items-center justify-center text-[10px] font-bold">?</div>
                                                    <div className="absolute right-0 bottom-full mb-2 w-48 p-2 bg-zinc-900 border border-white/10 rounded-lg text-[10px] text-zinc-300 shadow-xl opacity-0 invisible group-hover/icon:opacity-100 group-hover/icon:visible transition-all z-50 text-center pointer-events-none">
                                                        You are on the Free Pass. Reach rank threshold or donate to unlock Premium rewards!
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex items-center justify-center gap-2 bg-yellow-500/10 border border-yellow-500/20 px-3 py-1.5 rounded-lg w-full h-9 relative group">
                                                <span className="text-[10px] font-black text-yellow-500 uppercase tracking-widest">
                                                    Premium
                                                </span>
                                                <div className="relative flex items-center justify-center group/icon cursor-help">
                                                    <div className="w-3.5 h-3.5 rounded-full border border-yellow-500 text-yellow-500 flex items-center justify-center text-[10px] font-bold">?</div>
                                                    <div className="absolute right-0 bottom-full mb-2 w-48 p-2 bg-zinc-900 border border-yellow-500/20 rounded-lg text-[10px] text-yellow-50 shadow-xl opacity-0 invisible group-hover/icon:opacity-100 group-hover/icon:visible transition-all z-50 text-center pointer-events-none">
                                                        You're a donor! All Premium rewards on the pass are claimable for you.
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Passes Track View */}
                <PineapplePassClient
                    pass={pass}
                    progress={progress}
                    claimedRewards={claimedRewards}
                    user={user}
                    isLinked={!!profile?.pz_username}
                    uniqueXPThesholds={uniqueXPThesholds}
                />
            </div>

            {user && (
                <>
                    <WeeklyChallengesSidebar />
                    <UnclaimedRewardsSidebar />
                </>
            )}
        </div>
    );
}
