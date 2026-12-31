export interface Profile {
    id?: string
    username?: string | null
    discord_roles?: string[] | null
}

/**
 * Tells whether a profile has the admin role. Use it to decide what to show.
 *
 * To protect a page or a Server Action use `requireAdmin()` or `isCurrentUserAdmin()` from
 * `lib/admin.ts`, which ask the database about the signed-in user.
 */
export function isAdmin(profile: Profile | null | undefined, adminRoleId: string | null): boolean {
    if (!adminRoleId || !Array.isArray(profile?.discord_roles)) return false
    return profile.discord_roles.includes(adminRoleId)
}
