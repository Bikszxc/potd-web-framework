'use server'

import { createClient } from '@/utils/supabase/server'
import { requireAdmin } from '@/lib/admin'
import { revalidatePath } from 'next/cache'

export async function getSystemDialog(key: string) {
    const supabase = await createClient()

    // First try to get the existing dialog
    const { data, error } = await supabase
        .from('system_dialogs')
        .select('*')
        .eq('key', key)
        .single()

    if (error && error.code !== 'PGRST116') {
        console.error('Error fetching system dialog:', error)
        return null
    }

    // If it doesn't exist, return a default template based on the key
    if (!data) {
        return {
            key,
            title: key === 'store_faq' ? 'Store FAQ' :
                key === 'store_tos' ? 'Terms of Service' :
                    'System Dialog',
            content: '<p>Content coming soon...</p>'
        }
    }

    return data
}

export async function saveSystemDialog(key: string, data: { title: string, content: string }) {
    const { supabase } = await requireAdmin()

    const { error } = await supabase
        .from('system_dialogs')
        .upsert({
            key,
            title: data.title,
            content: data.content, // We trust the usage of Tiptap to sanitize/format this validation-wise, but RLS protects DB
            updated_at: new Date().toISOString()
        })

    if (error) {
        console.error('Error saving system dialog:', error)
        return { success: false, error: error.message }
    }

    revalidatePath('/store')
    revalidatePath('/admin/system')
    return { success: true }
}

export async function getAllSystemDialogs() {
    const { supabase } = await requireAdmin()

    const { data, error } = await supabase
        .from('system_dialogs')
        .select('*')
        .order('key')

    if (error) {
        console.error('Error fetching all system dialogs:', error)
        return []
    }

    return data
}
