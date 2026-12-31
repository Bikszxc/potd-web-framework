import { createClient } from "@/utils/supabase/server";
import { AdminNav } from "@/components/admin/admin-nav";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PineapplePassManager from "./pineapple-pass-manager";
import WeeklyChallengesManager from "./weekly-challenges-manager";
import { fetchWeaponModifiers } from "@/app/actions/pineapple-pass-actions";
import { Trophy } from "lucide-react";

export const metadata = {
    title: "Admin - Pineapple Pass",
    description: "Manage Pineapple Passes",
};

export default async function AdminPineapplePassPage() {
    const supabase = await createClient();

    // Fetch existing passes
    const { data: passes, error: passesError } = await supabase
        .from("pineapple_passes")
        .select(`
            id, status, created_at,
            seasons ( id, name, start_at, is_active, end_at ),
            levels:pineapple_pass_levels ( id ),
            matrix:pineapple_pass_xp_matrix ( id )
        `)
        .order("created_at", { ascending: false });

    // Fetch seasons for dropdowns
    const { data: seasons } = await supabase
        .from("seasons")
        .select("id, name, start_at")
        .order("start_at", { ascending: false });

    // Fetch weapon modifiers for dropdowns
    const modifiers = await fetchWeaponModifiers();

    return (
        <div className="container py-8 max-w-6xl space-y-8">

            <div>
                <h1 className="text-3xl font-bold tracking-tight text-white mb-2 flex items-center gap-3">
                    <Trophy className="text-yellow-500" /> Pineapple Pass Management
                </h1>
                <p className="text-zinc-400">
                    Create and manage the XP-based seasonal reward tracks ("Pineapple Passes").
                </p>
            </div>

            <div className="w-full">
                <Tabs defaultValue="passes" className="w-full">
                    <TabsList className="bg-zinc-900 border border-white/5 mb-6 p-1">
                        <TabsTrigger value="passes" className="data-[state=active]:bg-yellow-500 data-[state=active]:text-black">Season Passes</TabsTrigger>
                        <TabsTrigger value="weekly" className="data-[state=active]:bg-yellow-500 data-[state=active]:text-black">Weekly Challenges</TabsTrigger>
                    </TabsList>

                    <TabsContent value="passes" className="m-0">
                        <PineapplePassManager seasons={seasons || []} modifiers={modifiers || []} passes={passes || []} />
                    </TabsContent>

                    <TabsContent value="weekly" className="m-0">
                        <WeeklyChallengesManager />
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    );
}
