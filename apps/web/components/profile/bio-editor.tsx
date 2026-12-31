"use client"

import { useState } from "react"
import { Pencil, Check, X, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { updateBio } from "@/actions/update-profile"
import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { Separator } from "@/components/ui/separator"

interface BioEditorProps {
  initialBio: string | null
  isEditable: boolean
}

export function BioEditor({ initialBio, isEditable }: BioEditorProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [bio, setBio] = useState(initialBio || "")
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleSave = async () => {
    setIsLoading(true)
    const result = await updateBio(bio)
    setIsLoading(false)

    if (result.error) {
      // Handle error (toast or alert)
      alert("Failed to save bio")
      return
    }

    setIsEditing(false)
    router.refresh()
  }

  const handleCancel = () => {
    setBio(initialBio || "")
    setIsEditing(false)
  }

  if (isEditing) {
    return (
      <div className="space-y-2 mb-4 animate-in fade-in zoom-in-95 duration-200">
        <Textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Write something about your survivor..."
          className="min-h-[100px] resize-none text-center"
          autoFocus
        />
        <div className="flex gap-2 justify-end">
          <Button size="sm" variant="ghost" onClick={handleCancel} disabled={isLoading}>
            <X className="h-4 w-4 mr-1" />
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave} disabled={isLoading}>
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin mr-1" />
            ) : (
              <Check className="h-4 w-4 mr-1" />
            )}
            Save
          </Button>
        </div>
      </div>
    )
  }

  // View Mode
  return (
    <div className="mb-4">
      <p className={cn(
        "text-sm text-white leading-relaxed px-2 transition-colors rounded-md text-center",
        !bio && "italic opacity-50 hidden"
      )}>
        {bio}
      </p>

      {/* Edit Trigger (Only visible if owner) */}
      {isEditable && (
        <>
          {bio && <Separator className="my-4" />}
          <Button
            variant="outline"
            size="sm"
            className="w-full gap-2"
            onClick={() => setIsEditing(true)}
          >
            <Pencil className="h-3.5 w-3.5" />
            {bio ? "Edit bio" : "Add bio"}
          </Button>
        </>
      )}
    </div>
  )
}
