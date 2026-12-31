'use server'

import { createClient } from "@/utils/supabase/server"
import { revalidatePath } from "next/cache"

export async function updateFactionImage(factionId: string, type: 'avatar' | 'cover', url: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { error: 'Unauthorized' }

    // Verify permissions: Owner or Moderator
    const { data: faction } = await supabase
        .from('factions')
        .select('owner_id, moderator_ids, tag, name')
        .eq('id', factionId)
        .single()

    if (!faction) return { error: 'Faction not found' }

    const isOwner = faction.owner_id === user.id
    const isMod = faction.moderator_ids?.includes(user.id)

    if (!isOwner && !isMod) return { error: 'Insufficient permissions' }

    // Update Field
    const field = type === 'avatar' ? 'image_url' : 'cover_url'

    const { error } = await supabase
        .from('factions')
        .update({ [field]: url })
        .eq('id', factionId)

    if (error) {
        console.error('Error updating faction image:', error)
        return { error: 'Failed to update faction image' }
    }

    revalidatePath(`/factions/${faction.tag || faction.name}`)
    // Also revalidate home or other places where faction might check
    revalidatePath('/')

    return { success: true }
}

export async function manageFactionMember(
    factionId: string,
    targetUsername: string,
    action: 'promote' | 'demote' | 'kick'
) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { error: 'Unauthorized' }

    // 1. Get Faction & Verify Owner
    const { data: faction } = await supabase
        .from('factions')
        .select('owner_id, moderator_ids, tag, name')
        .eq('id', factionId)
        .single()

    if (!faction) return { error: 'Faction not found' }
    if (faction.owner_id !== user.id) return { error: 'Only the owner can manage members.' }

    // 2. Get Target User ID
    const { data: targetProfile } = await supabase
        .from('profiles')
        .select('id')
        .eq('pz_username', targetUsername)
        .single()

    if (!targetProfile) return { error: 'Target user not found' }
    const targetId = targetProfile.id

    if (targetId === faction.owner_id) return { error: 'Cannot modify owner status.' }

    // 3. Perform Action
    let newModIds = faction.moderator_ids || []

    if (action === 'promote') {
        if (!newModIds.includes(targetId)) {
            newModIds.push(targetId)
        }
    } else if (action === 'demote') {
        newModIds = newModIds.filter((id: string) => id !== targetId)
    }

    // TODO: Handle 'kick' logic later (requires player_stats update or blacklist)

    const { error } = await supabase
        .from('factions')
        .update({ moderator_ids: newModIds })
        .eq('id', factionId)

    if (error) {
        console.error('Error managing member:', error)
        return { error: 'Failed to update member status' }
    }

    revalidatePath(`/factions/${faction.tag || faction.name}`)
    return { success: true }
}
