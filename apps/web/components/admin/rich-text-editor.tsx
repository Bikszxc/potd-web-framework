"use client"

import { SimpleEditor } from "@/components/tiptap-templates/simple/simple-editor"

interface RichTextEditorProps {
    content: string
    onChange: (content: string) => void
}

export function RichTextEditor({ content, onChange }: RichTextEditorProps) {
    return (
        <div className="w-full border border-white/10 rounded-[2rem] overflow-hidden bg-black/40 ring-1 ring-white/5 shadow-2xl transition-all duration-300 focus-within:ring-red-500/10 focus-within:border-red-500/20 max-h-[800px] overflow-y-auto">
            <SimpleEditor content={content} onChange={onChange} />
        </div>
    )
}
