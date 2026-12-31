import { isDevLoginEnabled } from '@/lib/dev-login'
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value)
            response.cookies.set(name, value, options)
          })
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Redirect to home if guest tries to access protected routes
  const isAuthRoute = request.nextUrl.pathname.startsWith('/auth')
  const isWebhook = request.nextUrl.pathname.startsWith('/api/tebex/webhook')
  const isStore = request.nextUrl.pathname.startsWith('/store')
  const isDevLogin = isDevLoginEnabled() && request.nextUrl.pathname === '/dev-login'
  const isHome = request.nextUrl.pathname === '/'

  const isPing = request.nextUrl.pathname.startsWith('/ping')

  if (!user && !isAuthRoute && !isHome && !isWebhook && !isStore && !isDevLogin && !isPing) {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    url.searchParams.set('auth_error', 'not_logged_in')
    return NextResponse.redirect(url)
  }

  return response
}
