export interface FactionOverview {
    id: string
    name: string
    tag: string
    member_count: number
    image_url: string | null
    cover_url: string | null
    owner_username: string | null
    owner_avatar: string | null
    is_active: boolean
    total_score: number
}

export interface FactionDetails {
    id: string
    name: string
    tag: string
    description: string | null
    image_url: string | null
    cover_url: string | null
    owner_id: string | null
    moderator_ids: string[]
    created_at: string
    owner_username: string | null
    owner_avatar: string | null
    member_count: number
}

export interface FactionMember {
    username: string
    character_name: string
    avatar_url: string | null
    role: 'owner' | 'moderator' | 'member'
}

export interface UserFactionRole {
    faction_id: string
    faction_name: string
    faction_tag: string
    role: 'owner' | 'moderator' | 'member'
    image_url: string | null
}
