import { createClient } from "@/utils/supabase/server"
import { redirect } from "next/navigation"
import { isCurrentUserAdmin } from "@/lib/admin"
import { AdminNav } from "@/components/admin/admin-nav"

export default async function AdminLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect("/auth")
    }

    if (!(await isCurrentUserAdmin())) {
        return (
            <div className="flex h-screen w-full flex-col items-center justify-center gap-4 text-center">
                <h1 className="text-4xl font-bold text-red-500">ACCESS DENIED</h1>
                <p className="text-muted-foreground">You do not have clearance for this area.</p>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-background text-foreground pb-20">
            <div className="container mx-auto pt-24 px-4 max-w-6xl">
                <div className="mb-8">
                    <h1 className="text-3xl font-bold tracking-tight text-white mb-2">Admin Command</h1>
                    <p className="text-zinc-400">System Control & Surveillance</p>
                </div>

                <AdminNav />

                <div className="mt-8">
                    {children}
                </div>
            </div>
        </div>
    )
}
