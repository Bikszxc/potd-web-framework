import { siteConfig } from "@/lib/site-config";
import type { Metadata } from "next";
import { Geist, Geist_Mono, Share_Tech_Mono, Oswald } from "next/font/google"; // Oswald for headers, Share Tech Mono for terminal text
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { BackgroundGrid } from "@/components/background-grid";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const shareTechMono = Share_Tech_Mono({
  weight: "400",
  variable: "--font-share-tech",
  subsets: ["latin"],
});

const oswald = Oswald({
  variable: "--font-oswald",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: siteConfig.name,
  description: `The community website of ${siteConfig.name}, a Project Zomboid server.`,
  icons: {
    icon: [
      { url: siteConfig.logo },
      { url: siteConfig.logo, sizes: "32x32" },
    ],
    apple: siteConfig.logo,
  },
};

import { Sidebar } from "@/components/navigation/sidebar";
import { Shell } from "@/components/navigation/shell";
import { createClient } from "@/utils/supabase/server";

import { PresenceProvider } from "@/components/providers/presence-provider";
import { Toaster } from "@/components/ui/sonner";
import { AnnouncementDialog } from "@/components/announcements/announcement-dialog";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  let isVerified = false
  let profile = null
  let fullProfile = null

  if (user) {
    const { data: profileData } = await supabase
      .from('profiles')
      .select(`
        username, 
        pz_username, 
        avatar_url,
        equipped_border:marketplace_items!equipped_border_id(asset_url, metadata)
      `)
      .eq('id', user.id)
      .single()

    profile = profileData
    isVerified = !!profile?.pz_username

    if (profile?.pz_username) {
      // Fetch character name
      const { data: statsData } = await supabase
        .from('player_stats')
        .select('data')
        .eq('username', profile.pz_username)
        .single()

      const characterName = (statsData?.data as any)?.character?.name || profile.pz_username

      // Handle the border being potentially returned as an array or object depending on PostgREST version/joins
      const rawBorder = (profile as any).equipped_border
      const equippedBorder = Array.isArray(rawBorder) ? rawBorder[0] : rawBorder

      fullProfile = {
        ...profile,
        characterName,
        avatarUrl: profile.avatar_url, // Map to camelCase for standardized usage
        equippedBorder
      }
    }
  }

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${shareTechMono.variable} ${oswald.variable} antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <PresenceProvider user={user} profile={fullProfile}>
            <BackgroundGrid />
            <Shell sidebar={<Sidebar />} isVerified={isVerified}>
              {children}
            </Shell>
            <Toaster />
            <AnnouncementDialog />
          </PresenceProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
