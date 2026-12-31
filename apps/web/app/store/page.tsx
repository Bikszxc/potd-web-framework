import { Suspense } from 'react';
import { createClient } from '@/utils/supabase/server';
import { StoreLayout } from '@/components/store/store-layout';
import { Loader2, AlertTriangle, Store, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { MilestoneProgress } from '@/components/store/milestone-progress';
import { TopDonators } from "@/components/store/top-donators";
import { RecentPurchasesTicker } from '@/components/store/recent-purchases-ticker';
import { getTebexMappings, getStoreData, getMilestoneLevels, getTopDonators, getTebexStoreStatus, getRecentPurchases, getMonthlyGoalStatus } from '@/app/actions/tebex-actions';
import { GamerCard } from "@/components/ui/gamer-ui";
import { StickyLayout } from '@/components/ui/sticky-layout';
import { MilestonesShowcase } from '@/components/store/milestones-showcase';
import { StoreSidebarLinks } from '@/components/store/store-sidebar-links';
import { headers } from 'next/headers';
import { escapeLike } from '@/lib/postgrest';
import { siteConfig } from '@/lib/site-config';
import { StoreWelcomeHandler } from "@/components/store/store-welcome-handler";
import { MonthlyGoalProgress } from "@/components/store/monthly-goal-progress";

// Force dynamic since we might need fresh data from Tebex
export const dynamic = 'force-dynamic';

export default async function StorePage() {
    const supabase = await createClient();
    const headersList = await headers();

    // Get client IP for regional pricing
    const forwardedFor = headersList.get('x-forwarded-for');
    const cfIp = headersList.get('cf-connecting-ip');
    const realIp = headersList.get('x-real-ip');
    const clientIp = cfIp || realIp || (forwardedFor ? forwardedFor.split(',')[0] : '');

    const { data: { user } } = await supabase.auth.getUser();

    const [categories, mappings, profile, milestoneLevels, topDonators, storeEnabled, recentPurchases, monthlyGoal] = await Promise.all([
        getStoreData(clientIp),
        getTebexMappings(),
        user ? supabase.from('profiles').select('pz_username, username, avatar_url').eq('id', user.id).single().then(r => r.data) : Promise.resolve(null),
        getMilestoneLevels(),
        getTopDonators(5),
        getTebexStoreStatus(),
        getRecentPurchases(10),
        getMonthlyGoalStatus()
    ]);

    const tebexUsername = profile?.pz_username;
    let ownedPackageIds: number[] = [];
    let totalSpend = 0;

    if (tebexUsername) {
        // Try Tebex API (Actually Local DB now)
        const apiPackages = await import('@/app/actions/tebex-actions').then(m => m.getUserPackages(tebexUsername));

        // Fetch purchase history for spend calc
        const { data: purchases } = await supabase
            .from('tebex_purchases')
            .select('price_paid')
            .ilike('username', escapeLike(tebexUsername));

        totalSpend = purchases?.reduce((sum, p) => sum + (Number(p.price_paid) || 0), 0) || 0;

        if (apiPackages !== null) {
            ownedPackageIds = apiPackages;
        }
    }

    if (!categories) {
        return (
            <div className="container max-w-7xl mx-auto py-12 px-4 flex flex-col items-center justify-center min-h-[50vh] text-center">
                <div className="p-4 rounded-full bg-red-500/10 mb-4">
                    <AlertTriangle className="w-8 h-8 text-red-500" />
                </div>
                <h1 className="text-2xl font-bold font-display text-white mb-2">Store Unavailable</h1>
                <p className="text-zinc-400 max-w-md mx-auto mb-6">
                    We couldn't load the store packages at this time. Please try again later or contact support.
                </p>
                <Button asChild variant="outline">
                    <Link href="/">Return Home</Link>
                </Button>
            </div>
        );
    }

    // Filter packages based on mappings
    const mappedPackageIds = new Set(mappings.map((m: any) => m.package_id));

    // Process categories to filter out unmapped packages
    const filteredCategories = categories.map((category: any) => ({
        ...category,
        packages: category.packages.filter((pkg: any) => mappedPackageIds.has(pkg.id))
    })).filter((category: any) => category.packages.length > 0);

    // If no packages are mapped at all, show a specific empty state
    if (filteredCategories.length === 0) {
        return (
            <div className="container max-w-7xl mx-auto py-12 px-4 flex flex-col items-center justify-center min-h-[50vh] text-center">
                <div className="p-4 rounded-full bg-blue-500/10 mb-4">
                    <AlertTriangle className="w-8 h-8 text-blue-500" />
                </div>
                <h1 className="text-2xl font-bold font-display text-white mb-2">Store Coming Soon</h1>
                <p className="text-zinc-400 max-w-md mx-auto mb-6">
                    No packages are currently available for purchase. Check back later!
                </p>
                <Button asChild variant="outline">
                    <Link href="/">Return Home</Link>
                </Button>
            </div>
        );
    }

    // Create mapping maps: PackageID -> Metadata
    const colorMap: Record<number, string> = {};
    const perksMap: Record<number, string[]> = {};
    mappings.forEach((m: any) => {
        if (m.rank_color && !colorMap[m.package_id]) {
            colorMap[m.package_id] = m.rank_color;
        }
        if (m.perks_list && !perksMap[m.package_id]) {
            perksMap[m.package_id] = m.perks_list;
        }
    });

    // Calculate Rank Logic
    const sortedLevels = [...(milestoneLevels || [])].sort((a, b) => a.threshold_amount - b.threshold_amount);
    const currentRank = sortedLevels.slice().reverse().find(l => totalSpend >= l.threshold_amount);

    // Calculate Dynamic Recommendation Amount (Server Side)
    // - None to Associate (Index <= 0): 500
    // - Caporegime (Index 1): 1000
    // - Godfather (Index 2): 3000
    const rankIndex = currentRank ? sortedLevels.findIndex(l => l.id === currentRank.id) : -1;
    let targetAmount: number | null = null;

    // Check if user is at max rank
    const nextRank = sortedLevels.find(l => totalSpend < l.threshold_amount);
    if (nextRank) {
        if (rankIndex <= 0) targetAmount = 500;
        else if (rankIndex === 1) targetAmount = 1000;
        else if (rankIndex === 2) targetAmount = 3000;
    }

    // Map the amount to actual Tebex Package IDs using custom_price
    const suggestedPackageIds = new Set<number>();
    if (targetAmount !== null) {
        mappings.forEach((m: any) => {
            if (Number(m.custom_price) === targetAmount) {
                suggestedPackageIds.add(m.package_id);
            }
        });
    }

    return (
        <div className="container max-w-7xl mx-auto py-8 md:py-12 px-4">
            <StoreWelcomeHandler />
            {/* Page Header (Restructured) */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-8 pb-8 border-b border-white/5">
                {/* Left: Title */}
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <Store className="h-8 w-8 text-emerald-500" />
                        <h1 className="text-4xl font-black uppercase tracking-tighter italic text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]">
                            Server Store
                        </h1>
                    </div>
                    <p className="text-zinc-400 font-mono text-sm max-w-md">
                        Support the community and unlock exclusive rewards.
                    </p>
                </div>

                {/* Right: Connected Account Info (Horizontal) */}
                {user ? (
                    profile?.pz_username ? (
                        <div className="flex items-center gap-4 bg-white/5 border border-white/5 p-3 rounded-2xl">
                            {/* Avatar */}
                            {profile.avatar_url ? (
                                <img
                                    src={profile.avatar_url}
                                    alt={profile.username}
                                    className="w-10 h-10 rounded-full border border-white/10"
                                />
                            ) : (
                                <div className="w-10 h-10 rounded-full bg-zinc-800 border border-white/10 flex items-center justify-center">
                                    <span className="text-xs font-bold text-zinc-500">
                                        {profile.username?.charAt(0).toUpperCase()}
                                    </span>
                                </div>
                            )}
                            <div className="h-8 w-px bg-white/10 mx-[-4px]" />

                            {/* Recipient */}
                            <div className="px-2">
                                <p className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold mb-0.5">
                                    Recipient
                                </p>
                                <p className="font-display font-black text-sm text-white tracking-wide leading-none">
                                    {profile.pz_username}
                                </p>
                            </div>

                            <div className="h-8 w-px bg-white/10 mx-[-4px]" />

                            {/* Current Rank */}
                            <div className="px-2">
                                <p className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold mb-0.5">
                                    Current Rank
                                </p>
                                <div className="flex items-center gap-2 font-display font-black text-sm uppercase tracking-wide leading-none" style={{ color: currentRank?.rank_color || '#71717a' }}>
                                    {currentRank ? currentRank.name : 'Unranked'}
                                </div>
                            </div>

                            {currentRank?.image_url && (
                                <img
                                    src={currentRank.image_url}
                                    alt="Rank"
                                    className="w-8 h-8 object-contain drop-shadow-md"
                                />
                            )}
                        </div>
                    ) : (
                        <GamerCard className="p-4 border-dashed opacity-50">
                            <p className="text-xs text-zinc-500 uppercase tracking-widest font-bold">Link character to track rank</p>
                        </GamerCard>
                    )
                ) : null}
            </div>

            <StickyLayout
                sidebar={
                    <div className="space-y-6">
                        {user ? (
                            <GamerCard className="p-6" allowOverflow>
                                <MilestoneProgress
                                    totalSpend={totalSpend}
                                    levels={milestoneLevels}
                                    currency={siteConfig.currency}
                                    username={tebexUsername}
                                />
                            </GamerCard>
                        ) : (
                            <GamerCard className="p-6">
                                <div className="text-center space-y-4">
                                    <div className="p-3 bg-red-500/10 rounded-full inline-flex mb-2">
                                        <Lock className="w-6 h-6 text-red-500" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-white">Not Logged In</h3>
                                        <p className="text-xs text-zinc-400 mt-1">
                                            You must be logged in to track your milestone progress.
                                        </p>
                                    </div>
                                    <Button asChild className="w-full" variant="secondary">
                                        <Link href="/">Return Home</Link>
                                    </Button>
                                </div>
                            </GamerCard>
                        )}

                        <MonthlyGoalProgress
                            currentAmount={monthlyGoal.total}
                            targetAmount={monthlyGoal.target}
                        />

                        <TopDonators donators={topDonators || []} />
                        <StoreSidebarLinks />
                    </div>
                }
            >

                <div className="space-y-12">
                    <RecentPurchasesTicker initialPurchases={recentPurchases} />
                    <StoreLayout
                        initialCategories={filteredCategories}
                        colorMap={colorMap}
                        perksMap={perksMap}
                        publicToken={process.env.TEBEX_PUBLIC_TOKEN || ''}
                        ownedPackageIds={ownedPackageIds}
                        purchasesEnabled={storeEnabled}
                        suggestedPackageIds={suggestedPackageIds}
                        milestoneLevels={milestoneLevels}
                        currentSpend={totalSpend}
                    />
                    <MilestonesShowcase levels={milestoneLevels} currentSpend={totalSpend} />
                </div>
            </StickyLayout>
        </div>
    );
}
