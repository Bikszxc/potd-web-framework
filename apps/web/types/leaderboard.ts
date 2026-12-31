export interface LeaderboardEntry {
    rank?: number
    username: string
    character_name: string
    avatar_url: string
    faction_name?: string
    faction_tag?: string

    // Stats
    points: number
    kills_zombies: number
    kills_bandits: number
    kills_survivors: number
    hours_survived: number
    economy_earned: number
}

export interface EarnerEntry {
    rank?: number
    username: string
    character_name: string
    avatar_url: string
    faction_name?: string
    faction_tag?: string

    // Stats (Rich context)
    kills_zombies: number
    kills_bandits: number
    hours_survived: number

    // Primary Metric
    total_earned: number
}

export interface FactionEntry {
    rank?: number
    faction_name: string
    faction_tag: string
    member_count: number
    total_zombie_kills: number
    total_bandit_kills: number
    total_survival_hours: number
    total_economy_earned: number
    total_score: number
    members_json?: {
        username: string
        character_name: string
        avatar_url: string
        score: number
    }[]
    faction_image_url?: string
}
