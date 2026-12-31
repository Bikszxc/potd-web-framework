import { getTebexMappings, getStoreData, getMilestoneLevels, getTebexStoreStatus, getMonthlyGoalStatus } from '@/app/actions/tebex-actions';

import { MappingManager } from '@/components/admin/tebex/mapping-manager';
import { StoreStatusToggle } from '@/components/admin/tebex/store-status-toggle';
import { MonthlyGoalConfig } from "@/components/admin/tebex/monthly-goal-config";

import { TebexPurchasesTable } from '@/components/admin/tebex/tebex-purchases-table';
import { MilestoneManager } from '@/components/admin/tebex/milestone-manager';
import { ManualDonationForm } from '@/components/admin/tebex/manual-donation-form';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminTabs } from '@/components/admin/admin-tabs';
import { TebexCategory, TebexPackage } from '@/types/tebex';

import { createClient } from '@/utils/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminTebexPage() {
    const supabase = await createClient();

    const [mappings, categories, milestones, storeEnabled, monthlyGoal] = await Promise.all([
        getTebexMappings(),
        getStoreData(),
        getMilestoneLevels(),
        getTebexStoreStatus(),
        getMonthlyGoalStatus()
    ]);

    // Flatten packages from categories
    const availablePackages: TebexPackage[] = [];
    if (categories) {
        (categories as TebexCategory[]).forEach(cat => {
            if (cat.packages) {
                availablePackages.push(...cat.packages);
            }
        });
    }

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold tracking-tight">Tebex Integration</h2>
                <p className="text-muted-foreground">
                    Manage Tebex package-to-command mappings and view transaction history.
                </p>
            </div>

            <AdminTabs defaultTab="config">
                <TabsList className="bg-zinc-950/50 border border-white/10">
                    <TabsTrigger value="config">Configuration</TabsTrigger>
                    <TabsTrigger value="milestones">Milestones</TabsTrigger>
                    <TabsTrigger value="purchases">Purchases</TabsTrigger>
                </TabsList>

                <TabsContent value="config" className="space-y-4">
                    <Separator className="bg-white/10" />
                    <StoreStatusToggle initialEnabled={storeEnabled} />
                    <MonthlyGoalConfig initialTarget={monthlyGoal.target} />
                    <MappingManager initialMappings={mappings} availablePackages={availablePackages} />
                </TabsContent>

                <TabsContent value="milestones" className="space-y-4">
                    <Separator className="bg-white/10" />
                    <MilestoneManager initialMilestones={milestones || []} />
                </TabsContent>

                <TabsContent value="purchases" className="space-y-4">
                    <Separator className="bg-white/10" />
                    <ManualDonationForm />
                    <div className="bg-card/50 border border-white/5 rounded-xl p-6 backdrop-blur">
                        <TebexPurchasesTable />
                    </div>
                </TabsContent>
            </AdminTabs>
        </div>
    );
}
