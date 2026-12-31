"use server"

import { createClient } from "@/utils/supabase/server"
import { revalidatePath } from "next/cache"

export async function updateBio(bio: string) {
  const supabase = await createClient()

  // 1. Get current user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: "Unauthorized" }
  }

  // 2. Update profile
  const { error } = await supabase
    .from('profiles')
    .update({ bio, updated_at: new Date().toISOString() })
    .eq('id', user.id)

  if (error) {
    console.error("Bio update error:", error)
    return { error: "Failed to update bio" }
  }

  // 3. Revalidate to show changes immediately
  revalidatePath('/[username]', 'page')
  // We strictly revalidate the dynamic route, though typically specific paths are safer.
  // Since we don't know the exact username url pattern here easily without passing it, 
  // we can also just rely on the client component to refresh or the fact that revalidatePath works on the current visited route if invoked from there? 
  // Actually, standard practice:

  return { success: true }
}

// Unified update for text details (Bio, Pronouns)
export async function updateProfileDetails(data: { bio?: string, pronouns?: string }) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Unauthorized" }

  const updates: any = { updated_at: new Date().toISOString() }
  if (data.bio !== undefined) updates.bio = data.bio
  if (data.pronouns !== undefined) updates.pronouns = data.pronouns

  const { error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', user.id)

  if (error) {
    console.error("Profile details update error:", error)
    return { error: "Failed to update profile details" }
  }

  revalidatePath('/[username]', 'page')
  return { success: true }
}

// Update socials with full object (allows add/edit/delete)
export async function updateSocials(socials: Record<string, string>) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Unauthorized" }

  const { error } = await supabase
    .from('profiles')
    .update({
      socials,
      updated_at: new Date().toISOString()
    })
    .eq('id', user.id)

  if (error) {
    console.error("Socials update error:", error)
    return { error: "Failed to update socials" }
  }

  revalidatePath('/[username]', 'page')
  return { success: true }
}
