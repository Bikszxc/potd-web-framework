"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createTheme } from "@/actions/marketplace-admin"
import { Loader2, Plus } from "lucide-react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface ManageThemeDialogProps {
    trigger?: React.ReactNode
    onThemeCreated?: (themeId: string) => void
    open?: boolean
    onOpenChange?: (open: boolean) => void
}

export function ManageThemeDialog({ trigger, onThemeCreated, open: controlledOpen, onOpenChange: setControlledOpen }: ManageThemeDialogProps) {
    const [internalOpen, setInternalOpen] = useState(false)
    const open = controlledOpen !== undefined ? controlledOpen : internalOpen
    const setOpen = setControlledOpen || setInternalOpen

    const [loading, setLoading] = useState(false)
    const [name, setName] = useState("")
    const [icon, setIcon] = useState("")
    const router = useRouter()

    const handleSave = async () => {
        if (!name || !icon) {
            toast.error("Please fill in all required fields")
            return
        }

        setLoading(true)
        try {
            const result = await createTheme(name, icon)

            if (result.error) {
                toast.error(result.error)
            } else {
                toast.success("Theme created successfully")
                setOpen(false)
                setName("")
                setIcon("")
                router.refresh()
                if (onThemeCreated && result.data) {
                    onThemeCreated(result.data.id)
                }
            }
        } catch (error: any) {
            console.error("Error creating theme:", error)
            toast.error(error.message || "Failed to create theme")
        } finally {
            setLoading(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            {trigger !== null && (
                <DialogTrigger asChild>
                    {trigger === undefined ? (
                        <Button variant="outline" size="sm">
                            <Plus className="mr-2 h-3 w-3" />
                            New Theme
                        </Button>
                    ) : trigger}
                </DialogTrigger>
            )}
            <DialogContent className="sm:max-w-[425px] bg-zinc-950 border-zinc-800 text-white">
                <DialogHeader>
                    <DialogTitle>Create Theme</DialogTitle>
                    <DialogDescription>
                        Add a new theme category for marketplace items.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                        <Label htmlFor="theme-name">Theme Name</Label>
                        <Input
                            id="theme-name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Scifi"
                            className="bg-zinc-900 border-zinc-800"
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="theme-icon">Icon Name (Lucide)</Label>
                        <Input
                            id="theme-icon"
                            value={icon}
                            onChange={(e) => setIcon(e.target.value)}
                            placeholder="e.g. Zap"
                            className="bg-zinc-900 border-zinc-800"
                        />
                        <p className="text-xs text-zinc-500">
                            Enter a valid Lucide React icon name (e.g. Zap, Skull, Heart).
                        </p>
                    </div>
                </div>

                <div className="flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button onClick={handleSave} disabled={loading}>
                        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Create Theme
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
