"use server"

import { createHmac } from "crypto"
import { createAdminClient } from "@/utils/supabase/admin"
import { siteConfig } from "@/lib/site-config"
import { headers } from "next/headers"

/**
 * Identifies a visitor without storing the IP address. The address comes from the proxy in front of
 * the site, never from the browser, so one visitor cannot vote for others.
 */
async function getVisitorHash(): Promise<string | null> {
    const headersList = await headers()
    const ip = headersList.get('cf-connecting-ip')
        || headersList.get('x-real-ip')
        || headersList.get('x-forwarded-for')?.split(',')[0].trim()
    if (!ip) return null
    return createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY!).update(ip).digest('hex')
}

export async function logPingPreference(chosenNode: string, isp: string, location: string) {
    const visitorHash = await getVisitorHash()
    if (!visitorHash || !siteConfig.nodes.some(node => node.ip === chosenNode)) return { success: false }

    // Every visitor has one vote, which moves when they pick another node
    const { error } = await createAdminClient()
        .from('ping_preferences')
        .upsert({
            visitor_hash: visitorHash,
            chosen_node: chosenNode,
            isp: String(isp).slice(0, 100),
            location: String(location).slice(0, 100)
        }, { onConflict: 'visitor_hash' })

    return { success: !error }
}

export async function getRegionalPingStats(isp: string, location: string) {
    const supabase = createAdminClient()

    // Fetch global preferences mapping to this ISP
    const { data: ispData } = await supabase
        .from('ping_preferences')
        .select('chosen_node')
        .eq('isp', String(isp).slice(0, 100))

    // Fetch global preferences mapping to this physical location
    const { data: locData } = await supabase
        .from('ping_preferences')
        .select('chosen_node')
        .eq('location', String(location).slice(0, 100))

    return {
        ispPreferred: getMostFrequent(ispData?.map(d => d.chosen_node) || []),
        locPreferred: getMostFrequent(locData?.map(d => d.chosen_node) || []),
        ispCount: ispData?.length || 0,
        locCount: locData?.length || 0
    }
}

function getMostFrequent(arr: string[]): string | null {
    if (arr.length === 0) return null
    const counts = arr.reduce((acc, val) => {
        acc[val] = (acc[val] || 0) + 1
        return acc
    }, {} as Record<string, number>)
    
    return Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b)
}
