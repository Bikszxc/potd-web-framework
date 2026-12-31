import { createClient } from "@/utils/supabase/server"
import { NextResponse } from "next/server"
import { safeRedirectPath } from "@/lib/safe-redirect"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get("code")
  const next = safeRedirectPath(searchParams.get("next"))

  // Detect the actual public domain from headers
  const host = request.headers.get("host")
  const protocol = request.headers.get("x-forwarded-proto") ?? "https"
  const publicOrigin = `${protocol}://${host}`

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      const { data: { session } } = await supabase.auth.getSession()

      if (session?.provider_token && session?.user?.user_metadata?.provider_id) {
        const { syncDiscordRoles } = await import("@/lib/discord")
        await syncDiscordRoles(
          supabase,
          session.user.id,
          session.user.user_metadata.provider_id,
          session.provider_token
        )
      }

      // Use the detected public origin instead of request.url's origin
      return NextResponse.redirect(`${publicOrigin}${next}`)
    }
  }

  return NextResponse.redirect(`${publicOrigin}/auth/auth-code-error`)
}
