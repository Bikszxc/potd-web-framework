import { createClient } from "@/utils/supabase/server"

import { getPosts } from "@/app/actions/post-actions"
import { RealtimeGlobalFeed } from "@/components/news-feed/realtime-global-feed"
import { CreatePostCard } from "@/components/profile/create-post-card"
import { Radio } from "lucide-react"
import { NewsFeedSidebar } from "@/components/news-feed/news-feed-sidebar"
import { NewsFeedNav } from "@/components/news-feed/news-feed-nav"
import { GSAPLanding } from "@/components/landing/gsap-landing"
import { LandingNavbar } from "@/components/landing/landing-navbar"
import { fetchActiveSeason, fetchLeaderboard } from "@/app/actions/leaderboard-actions"
import { HeroSection } from "@/components/landing/hero-section"
import { Footer } from "@/components/footer"
import { AuthToastListener } from "@/components/auth/auth-toast-listener"
import { Suspense } from "react"
import { FeedSidebarWrapper } from "@/components/news-feed/feed-sidebar-wrapper"

export default async function Home({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const supabase = await createClient()
  const resolvedParams = await searchParams
  const filter = (resolvedParams?.tab || 'all') as 'all' | 'posts' | 'system'

  // 1. Check if user is logged in
  const { data: { user } } = await supabase.auth.getUser()

  if (user) {
    // 2. Check if user is verified (has linked PZ account)
    const { data: profile } = await supabase
      .from('profiles')
      .select(`
          *,
          equipped_border:marketplace_items!equipped_border_id(asset_url, metadata)
      `)
      .eq('id', user.id)
      .single()

    if (profile?.pz_username) {
      // 3. If Verified -> Show GLOBAL NEWS FEED
      const initialPosts = await getPosts(null, 1, 10, filter)

      // Fetch character name for the "Create Post" widget
      const { data: statsData } = await supabase
        .from('player_stats')
        .select('data')
        .eq('username', profile.pz_username)
        .single()

      const characterName = (statsData?.data as any)?.character?.name || profile.pz_username

      return (
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <Suspense fallback={null}>
            <AuthToastListener />
          </Suspense>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* LEFT: Feed Main Area */}
            <div className="lg:col-span-8 space-y-6">
              <CreatePostCard author={{
                id: profile.id,
                name: characterName,
                avatarUrl: profile.avatar_url || "",
                fallback: profile.pz_username.slice(0, 2).toUpperCase(),
                equippedBorder: Array.isArray(profile.equipped_border) ? profile.equipped_border[0] : profile.equipped_border
              }} />

              <NewsFeedNav />

              <RealtimeGlobalFeed
                key={filter}
                initialPosts={initialPosts}
                filter={filter}
                currentUser={{
                  ...user,
                  ...profile,
                  characterName: characterName, // ensure this is passed if needed, mainly for display
                  equippedBorder: Array.isArray(profile.equipped_border) ? profile.equipped_border[0] : profile.equipped_border
                }}
              />
            </div>

            {/* RIGHT: Trends/Activity Area (Mobile FAB / Desktop Sidebar) */}
            <FeedSidebarWrapper>
              <NewsFeedSidebar
                user={user}
                profile={{
                  characterName,
                  avatarUrl: profile.avatar_url || "",
                  pz_username: profile.pz_username,
                  username: profile.username
                }}
              />
            </FeedSidebarWrapper>
          </div>
        </div>
      )

    } else {
      // 4. If Logged in but NOT Verified -> Render landing page, modal auto-opens at step 2
      const activeSeason = await fetchActiveSeason()
      const { data: topPlayers } = await fetchLeaderboard(activeSeason?.id ?? null, 1, 25)
      return (
        <div>
          <LandingNavbar autoOpenStep={2} />
          <Suspense fallback={null}>
            <AuthToastListener />
          </Suspense>
          <HeroSection />
          <GSAPLanding
            season={activeSeason ? { name: activeSeason.name, logoUrl: activeSeason.logo_url } : null}
            rewards={activeSeason?.rewards || null}
            leaderboard={topPlayers.map((p: any, i: number) => ({
              rank: p.rank || i + 1,
              username: p.username,
              characterName: p.character_name,
              points: parseInt(p.points) || 0,
              factionTag: p.faction_tag || p.faction_name,
            }))}
          />
          <Footer />
        </div>
      )
    }
  }

  // 5. If Guest -> Show New Landing Page
  const activeSeason = await fetchActiveSeason()
  const { data: topPlayers } = await fetchLeaderboard(activeSeason?.id ?? null, 1, 25)

  return (
    <div>
      <Suspense fallback={null}>
        <LandingNavbar />
      </Suspense>
      <Suspense fallback={null}>
        <AuthToastListener />
      </Suspense>
      <HeroSection />
      <GSAPLanding
        season={activeSeason ? { name: activeSeason.name, logoUrl: activeSeason.logo_url } : null}
        rewards={activeSeason?.rewards || null}
        leaderboard={topPlayers.map((p: any, i: number) => ({
          rank: p.rank || i + 1,
          username: p.username,
          characterName: p.character_name,
          points: parseInt(p.points) || 0,
          factionTag: p.faction_tag || p.faction_name,
        }))}
      />
      <Footer />
    </div>
  )
}
