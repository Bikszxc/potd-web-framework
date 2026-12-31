import { AnnouncementManager } from "@/components/admin/announcement-manager"
import { WorkshopBotManager } from "@/components/admin/workshop-bot-manager"
import { AdminTabs } from "@/components/admin/admin-tabs"
import { SystemDialogManager } from "@/components/admin/system-dialog-manager"
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getWorkshopTracks } from "@/app/actions/workshop-actions"

export const dynamic = "force-dynamic"

export default async function SystemAdminPage() {
    const workshopTracks = await getWorkshopTracks()

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold text-white uppercase tracking-tight">System Configuration</h2>
                    <p className="text-zinc-400 text-sm">Manage global announcements and system-wide settings.</p>
                </div>
            </div>

            <AdminTabs defaultTab="announcements">
                <TabsList className="bg-zinc-950/50 border border-white/10">
                    <TabsTrigger value="announcements">Announcements</TabsTrigger>
                    <TabsTrigger value="bot">Discord Bot</TabsTrigger>
                    <TabsTrigger value="dialogs">Dialogs</TabsTrigger>
                </TabsList>

                <TabsContent value="announcements" className="mt-6">
                    <div className="grid gap-6">
                        <AnnouncementManager />
                    </div>
                </TabsContent>

                <TabsContent value="bot" className="mt-6">
                    <WorkshopBotManager initialTracks={workshopTracks} />
                </TabsContent>

                <TabsContent value="dialogs" className="mt-6">
                    <SystemDialogManager />
                </TabsContent>
            </AdminTabs>
        </div>
    )
}
