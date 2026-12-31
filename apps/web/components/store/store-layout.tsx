'use client';

import { TebexCategory, TebexPackage } from '@/types/tebex';
import { useState, useMemo, useEffect } from 'react';
import { CategoryNav } from './category-nav';
import { PackageCard } from './package-card';
import { Store, AlertTriangle } from 'lucide-react';
import { GamerCard } from '../ui/gamer-ui';
import { createClient } from '@/utils/supabase/client';
import { useRouter } from 'next/navigation';
import { STORE_STATUS_KEY } from '@/types/tebex';


interface StoreLayoutProps {
    initialCategories: TebexCategory[];
    colorMap?: Record<number, string>;
    perksMap?: Record<number, string[]>;
    publicToken: string;
    ownedPackageIds?: number[];
    purchasesEnabled?: boolean;
    suggestedPackageIds?: Set<number>;
    milestoneLevels?: any[]; // Pass milestone levels
    currentSpend?: number; // Pass current spend
}

export function StoreLayout({
    initialCategories,
    colorMap = {},
    perksMap = {},
    publicToken,
    ownedPackageIds = [],
    purchasesEnabled = true,
    suggestedPackageIds = new Set(),
    milestoneLevels = [],
    currentSpend = 0
}: StoreLayoutProps) {

    const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
    const [categories, setCategories] = useState<TebexCategory[]>(initialCategories);

    // Client-side fetch removed to prevent overwriting server-side filtering.
    // The StorePage ensures we have fresh data via force-dynamic.

    const router = useRouter();
    const supabase = createClient();

    // Set default category
    useEffect(() => {
        if (!selectedCategoryId && categories.length > 0) {
            setSelectedCategoryId(categories[0].id);
        }
    }, [categories, selectedCategoryId]);

    // Realtime listener for store status
    useEffect(() => {
        const channel = supabase
            .channel('store-status-refresh')
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'system_settings',
                    filter: `key=eq.${STORE_STATUS_KEY}`
                },
                () => {
                    // console.log('Store status changed, refreshing...');
                    router.refresh();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [supabase, router]);

    // Flatten all packages to facilitate searching/filtering if needed, 
    // but for now we just filter by selected category.
    // Note: standard Tebex structure -> Category contains packages.

    const selectedCategory = useMemo(() =>
        categories.find(c => c.id === selectedCategoryId),
        [categories, selectedCategoryId]
    );

    const [isGlobalPurchaseLock, setIsGlobalPurchaseLock] = useState(false);

    const displayedPackages = selectedCategory?.packages || [];

    return (
        <div className="space-y-8">
            {/* Top Navigation */}
            <div className="flex flex-col items-center space-y-6">
                {!purchasesEnabled && (
                    <div className="w-full animate-in fade-in slide-in-from-top-4 duration-500">
                        <GamerCard className="bg-amber-500/10 border-amber-500/20 p-4 border-l-4 border-l-amber-500">
                            <div className="flex items-center gap-4">
                                <div className="p-2 bg-amber-500/20 rounded-lg shrink-0">
                                    <AlertTriangle className="w-5 h-5 text-amber-500" />
                                </div>
                                <div>
                                    <h4 className="font-display font-black text-amber-500 uppercase tracking-wider text-sm">
                                        Marketplace Notice
                                    </h4>
                                    <p className="text-amber-200/70 text-xs font-mono">
                                        Purchasing is currently disabled for maintenance. You can still browse the packages.
                                    </p>
                                </div>
                            </div>
                        </GamerCard>
                    </div>
                )}

                <CategoryNav
                    categories={categories} // Use state for categories
                    selectedCategory={selectedCategoryId}
                    onSelect={setSelectedCategoryId}
                />
            </div>

            {/* Main Content */}
            <main className="space-y-6">


                {displayedPackages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-64 border border-dashed border-white/10 rounded-xl bg-white/5 text-zinc-500">
                        <Store className="w-8 h-8 opacity-20 mb-2" />
                        <p>No packages found in this category.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                        {displayedPackages.map(pkg => {
                            return (
                                <PackageCard
                                    key={pkg.id}
                                    pkg={pkg}
                                    rankColor={colorMap[pkg.id]}
                                    perks={perksMap[pkg.id] || []}
                                    purchasesEnabled={purchasesEnabled}
                                    isSuggested={suggestedPackageIds.has(pkg.id)}
                                    // Lock functionality
                                    isGlobalLock={isGlobalPurchaseLock}
                                    setGlobalLock={setIsGlobalPurchaseLock}
                                />
                            );
                        })}
                    </div>
                )}
            </main>
        </div>
    );
}
