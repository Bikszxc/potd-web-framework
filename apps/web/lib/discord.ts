
import { SupabaseClient } from "@supabase/supabase-js"

const DISCORD_API_BASE = "https://discord.com/api"

/**
 * Fetches the user's roles from the Discord Guild and updates the Supabase profile.
 * uses the User's OAuth Provider Token.
 */
export async function syncDiscordRoles(
    supabase: SupabaseClient,
    userId: string,
    discordUserId: string,
    providerToken: string
) {
    const guildId = process.env.DISCORD_GUILD_ID

    if (!guildId) {
        console.warn("DISCORD_GUILD_ID is not set. Skipping role sync.")
        return
    }

    try {
        // Fetch Guild Member
        const response = await fetch(
            `${DISCORD_API_BASE}/users/@me/guilds/${guildId}/member`,
            {
                headers: {
                    Authorization: `Bearer ${providerToken}`,
                },
            }
        )

        if (!response.ok) {
            const errorText = await response.text()
            console.error(`Failed to fetch Discord member data: ${response.status} ${errorText}`)
            return
        }

        const memberData = await response.json()
        const roles: string[] = memberData.roles || []

        // Update Profile
        // Use Admin Client to bypass RLS for writing roles (Security Hardening)
        const { createAdminClient } = await import("@/utils/supabase/admin")
        const adminSupabase = createAdminClient()

        const { error } = await adminSupabase
            .from("profiles")
            .update({
                discord_roles: roles,
                updated_at: new Date().toISOString(),
            })
            .eq("id", userId)

        if (error) {
            console.error("Failed to update profile with Discord roles:", error)
        } else {
            console.log(`Successfully synced ${roles.length} Discord roles for user ${userId}`)
        }

    } catch (error) {
        console.error("Error syncing Discord roles:", error)
    }
}
