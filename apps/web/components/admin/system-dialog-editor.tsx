"use client"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RichTextEditor } from "@/components/admin/rich-text-editor"
import { toast } from "sonner"
import { Loader2, Save } from "lucide-react"
import { saveSystemDialog } from "@/app/actions/system-dialog-actions"
interface SystemDialogEditorProps {
    dialogKey: string
    initialData?: {
        title: string
        content: string
    }
    onSave?: () => void
}
export function SystemDialogEditor({ dialogKey, initialData, onSave }: SystemDialogEditorProps) {
    const [loading, setLoading] = useState(false)
    const [title, setTitle] = useState(initialData?.title || "")
    const [content, setContent] = useState(initialData?.content || "")
    async function handleSave() {
        if (!title.trim()) {
            toast.error("Title is required")
            return
        }
        setLoading(true)
        try {
            const result = await saveSystemDialog(dialogKey, { title, content })
            if (result.success) {
                toast.success("Dialog updated successfully")
                if (onSave) onSave()
            } else {
                toast.error("Failed to save dialog: " + result.error)
            }
        } catch (error) {
            toast.error("An unexpected error occurred")
            console.error(error)
        } finally {
            setLoading(false)
        }
    }
    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h3 className="text-lg font-bold text-white uppercase tracking-wider">
                        Edit: {dialogKey.replace('_', ' ')}
                    </h3>
                    <p className="text-xs text-zinc-400 font-mono">
                        Key: <span className="text-emerald-400">{dialogKey}</span>
                    </p>
                </div>
                <Button
                    onClick={handleSave}
                    disabled={loading}
                    className="bg-emerald-500 hover:bg-emerald-600 text-white"
                >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                    Save Changes
                </Button>
            </div>
            <div className="space-y-6">
                <div className="space-y-2">
                    <Label className="text-zinc-300 font-mono text-xs uppercase tracking-widest">Dialog Title</Label>
                    <Input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Enter dialog title..."
                        className="bg-black/40 border-white/10 text-white placeholder:text-zinc-600 focus-visible:ring-emerald-500/50"
                    />
                </div>
                <div className="space-y-2">
                    <Label className="text-zinc-300 font-mono text-xs uppercase tracking-widest">Dialog Content</Label>
                    <div className="min-h-[400px]">
                        <RichTextEditor
                            content={content}
                            onChange={setContent}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
