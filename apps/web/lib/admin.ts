import 'server-only'

import { cache } from 'react'
import { createClient } from '@/utils/supabase/server'

/**
 * The Discord role that makes someone an admin. It is stored once, in the database
 * (private.app_config), so that the website and the row level security policies always agree.
 * Null means it has not been set and nobody is an admin.
 */
export const getAdminRoleId = cache(async (): Promise<string | null> => {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('get_admin_role_id')
    if (error) {
        console.error('Could not read the admin role ID:', error.message)
        return null
    }
    return data || null
})

export async function isCurrentUserAdmin(): Promise<boolean> {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('is_admin')
    return !error && data === true
}

/**
 * Call this first in every admin Server Action. Server Actions are public HTTP endpoints: hiding
 * the admin page does not protect them. Throws unless the signed-in user is an admin.
 */
export async function requireAdmin() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Unauthorized')
    if (!(await isCurrentUserAdmin())) throw new Error('Access denied: admin role required')
    return { supabase, user }
}
