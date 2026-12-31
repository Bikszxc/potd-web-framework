"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Pencil, Plus, Loader2, Trash2, X } from "lucide-react"
import { updateProfileDetails, updateSocials } from "@/actions/update-profile"
import { useRouter } from "next/navigation"
import { SocialIcon } from "@/components/profile/social-icon"

const SOCIAL_PLATFORMS = [
    { value: "twitter", label: "Twitter / X" },
    { value: "twitch", label: "Twitch" },
    { value: "youtube", label: "YouTube" },
    { value: "github", label: "GitHub" },
    { value: "facebook", label: "Facebook" },
    { value: "instagram", label: "Instagram" },
    { value: "tiktok", label: "TikTok" },
]

interface EditDetailsDialogProps {
    isOwner: boolean
    initialPronouns: string
    initialSocials: Record<string, string>
}

export function EditDetailsDialog({ isOwner, initialPronouns, initialSocials }: EditDetailsDialogProps) {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)

    // Form State
    const [pronouns, setPronouns] = useState(initialPronouns)

    // Socials State (Client-side management until save? Or immediate?)
    // Decision: Save changes immediately for socials to simplify "add/delete" flow without complex form state management?
    // User requested: "First have a button... then selector... edit button and delete button"
    // Let's rely on local state merging and final save to be cleaner for "Edit Details"
    // WAIT: Previous plan said immediate. But actually, standard "Edit Profile" dialog usually has one Save button.
    // However, I made `updateSocials` separate. Let's make the Add/Delete buttons immediate interactions for now, 
    // OR keep a local state `socials` and save all at once.
    // Saving all at once is better UX (can cancel).

    const [socials, setSocials] = useState<Record<string, string>>(initialSocials)
    const [isAddingSocial, setIsAddingSocial] = useState(false)
    const [newPlatform, setNewPlatform] = useState("")
    const [newUsername, setNewUsername] = useState("")

    const router = useRouter()

    // Sync initial state when dialog opens
    useEffect(() => {
        if (open) {
            setPronouns(initialPronouns || "")
            setSocials(initialSocials || {})
        }
    }, [open, initialPronouns, initialSocials])

    const handleAddSocial = () => {
        if (!newPlatform || !newUsername) return
        setSocials(prev => ({ ...prev, [newPlatform]: newUsername }))
        setIsAddingSocial(false)
        setNewPlatform("")
        setNewUsername("")
    }

    const handleRemoveSocial = (platform: string) => {
        const next = { ...socials }
        delete next[platform]
        setSocials(next)
    }

    const handleUpdateSocial = (platform: string, value: string) => {
        setSocials(prev => ({ ...prev, [platform]: value }))
    }

    const handleSave = async () => {
        setLoading(true)

        // Parallel requests
        const [profileRes, socialsRes] = await Promise.all([
            updateProfileDetails({ pronouns }),
            updateSocials(socials)
        ])

        setLoading(false)

        if (profileRes.error || socialsRes.error) {
            alert("Failed to save changes")
            return
        }

        setOpen(false)
        router.refresh()
    }

    const availablePlatforms = SOCIAL_PLATFORMS.filter(p => !socials[p.value])

    if (!isOwner) return null

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="w-full mt-4 gap-2">
                    <Pencil className="h-3.5 w-3.5" />
                    Edit details
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] bg-background border-border max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Edit Profile Details</DialogTitle>
                    <DialogDescription>
                        Update your personal information and social links.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 py-4">

                    {/* Section 1: Personal Info */}
                    <div className="space-y-4">
                        <Label className="text-base font-semibold">Personal Info</Label>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="pronouns" className="text-right text-muted-foreground">
                                Pronouns
                            </Label>
                            <Input
                                id="pronouns"
                                value={pronouns}
                                onChange={(e) => setPronouns(e.target.value)}
                                placeholder="e.g. He/Him"
                                className="col-span-3"
                            />
                        </div>
                    </div>

                    <Separator />

                    {/* Section 2: Social Links */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <Label className="text-base font-semibold">Social Links</Label>
                        </div>

                        {/* List of Added Socials */}
                        <div className="space-y-3">
                            {Object.entries(socials).map(([platform, handle]) => (
                                <div key={platform} className="flex items-center gap-3 bg-secondary/20 p-2 rounded-md border border-border/50">
                                    <div className="p-1.5 bg-background rounded-md border border-border/50">
                                        <SocialIcon platform={platform} className="h-4 w-4 invert opacity-70" />
                                    </div>
                                    <Input
                                        value={handle}
                                        onChange={(e) => handleUpdateSocial(platform, e.target.value)}
                                        className="h-8 text-sm bg-transparent border-transparent hover:border-border focus:border-border transition-colors"
                                    />
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
                                        onClick={() => handleRemoveSocial(platform)}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            ))}

                            {Object.keys(socials).length === 0 && !isAddingSocial && (
                                <p className="text-sm text-muted-foreground italic text-center py-2">
                                    No social links added yet.
                                </p>
                            )}
                        </div>

                        {/* Add New Social Flow */}
                        {isAddingSocial ? (
                            <div className="bg-secondary/10 border border-border rounded-lg p-3 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium">Add New Link</span>
                                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => setIsAddingSocial(false)}>
                                        <X className="h-3 w-3" />
                                    </Button>
                                </div>
                                <div className="grid gap-3">
                                    <Select value={newPlatform} onValueChange={setNewPlatform}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select Platform" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {availablePlatforms.map((p) => (
                                                <SelectItem key={p.value} value={p.value}>
                                                    {p.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Input
                                        value={newUsername}
                                        onChange={(e) => setNewUsername(e.target.value)}
                                        placeholder="Username / Handle"
                                    />
                                    <Button size="sm" onClick={handleAddSocial} disabled={!newPlatform || !newUsername}>
                                        Confirm
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <Button
                                variant="outline"
                                size="sm"
                                className="w-full border-dashed"
                                onClick={() => setIsAddingSocial(true)}
                                disabled={availablePlatforms.length === 0}
                            >
                                <Plus className="h-3.5 w-3.5 mr-2" />
                                Add Social Link
                            </Button>
                        )}
                    </div>
                </div>

                <DialogFooter className="gap-2 sm:justify-between">
                    <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button onClick={handleSave} disabled={loading} className="min-w-[100px]">
                        {loading && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                        Save Changes
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
