"use client"

import { useState } from "react"
import { createClient } from "@/utils/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { RichTextEditor } from "./rich-text-editor"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"

interface AnnouncementFormProps {
    initialData?: any
    onSuccess: () => void
    onCancel: () => void
}

export function AnnouncementForm({ initialData, onSuccess, onCancel }: AnnouncementFormProps) {
    const [loading, setLoading] = useState(false)
    const [title, setTitle] = useState(initialData?.title || "")
    const [content, setContent] = useState(initialData?.content || "")
    const [isActive, setIsActive] = useState(initialData?.is_active ?? true)
    const [repeatable, setRepeatable] = useState(initialData?.repeatable ?? false)
    const supabase = createClient()

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        if (!title.trim() || !content.trim()) {
            toast.error("Please fill in all required fields")
            return
        }

        setLoading(true)
        const payload = {
            title,
            content,
            is_active: isActive,
            repeatable
        }

        let error
        if (initialData?.id) {
            const { error: updateError } = await supabase
                .from("announcements")
                .update(payload)
                .eq("id", initialData.id)
            error = updateError
        } else {
            const { error: insertError } = await supabase
                .from("announcements")
                .insert([payload])
            error = insertError
        }

        if (error) {
            toast.error("Failed to save announcement")
        } else {
            toast.success("Announcement saved successfully")
            onSuccess()
        }
        setLoading(false)
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
                <Label htmlFor="title" className="text-zinc-300 font-mono text-xs uppercase tracking-widest">Transmission Header</Label>
                <Input
                    id="title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter announcement title..."
                    className="bg-black/40 border-white/10 text-white placeholder:text-zinc-600 focus-visible:ring-red-500/50"
                />
            </div>

            <div className="space-y-2">
                <Label className="text-zinc-300 font-mono text-xs uppercase tracking-widest">Transmission Payload (Content)</Label>
                <RichTextEditor
                    content={content}
                    onChange={setContent}
                />
            </div>

            <div className="grid grid-cols-2 gap-6">
                <div className="flex items-center justify-between p-4 rounded-lg bg-black/20 border border-white/5">
                    <div className="space-y-0.5">
                        <Label className="text-sm font-bold text-white">SYSTEM ONLINE</Label>
                        <p className="text-xs text-zinc-500">Enable transmission visibility</p>
                    </div>
                    <Switch
                        checked={isActive}
                        onCheckedChange={setIsActive}
                        className="data-[state=checked]:bg-green-500"
                    />
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg bg-black/20 border border-white/5">
                    <div className="space-y-0.5">
                        <Label className="text-sm font-bold text-white">REPEAT BROADCAST</Label>
                        <p className="text-xs text-zinc-500">Show until manually dismissed</p>
                    </div>
                    <Switch
                        checked={repeatable}
                        onCheckedChange={setRepeatable}
                        className="data-[state=checked]:bg-amber-500"
                    />
                </div>
            </div>

            <div className="flex justify-end gap-3 pt-4">
                <Button
                    type="button"
                    variant="ghost"
                    onClick={onCancel}
                    disabled={loading}
                    className="text-zinc-400 hover:text-white"
                >
                    ABORT
                </Button>
                <Button
                    type="submit"
                    disabled={loading}
                    className="bg-red-500 hover:bg-red-600 text-white min-w-[120px]"
                >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "BROADCAST"}
                </Button>
            </div>
        </form>
    )
}
