import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { getSupabaseConfig } from '@/lib/supabase/config'

const PUBLIC_PATHS = new Set([
  '/forgot-password',
  '/auth/callback',
])

const PUBLIC_ASSET_PATHS = new Set(['/icon.png'])

function withSecurityHeaders(response: NextResponse) {
  response.headers.set('Cache-Control', 'private, no-store')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  return response
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  const isApiRequest = pathname === '/api' || pathname.startsWith('/api/')
  const isRootPage = pathname === '/'
  const isLoginOrSignup = pathname === '/login' || pathname === '/signup'
  const isSharedReportPage = /^\/share\/[^/]+$/.test(pathname)
  const isSharedReportAccessRequest =
    request.method === 'POST' && /^\/api\/share\/[^/]+\/access$/.test(pathname)
  if (
    PUBLIC_PATHS.has(pathname) ||
    PUBLIC_ASSET_PATHS.has(pathname) ||
    isSharedReportPage ||
    isSharedReportAccessRequest
  ) {
    return withSecurityHeaders(NextResponse.next({ request }))
  }

  if (isRootPage) {
    return withSecurityHeaders(NextResponse.next({ request }))
  }

  if (isLoginOrSignup) {
    let supabaseConfig: ReturnType<typeof getSupabaseConfig>
    try {
      supabaseConfig = getSupabaseConfig()
    } catch {
      return withSecurityHeaders(NextResponse.next({ request }))
    }

    const response = NextResponse.next({ request })
    const supabase = createServerClient(
      supabaseConfig.url,
      supabaseConfig.anonKey,
      {
        cookies: {
          getAll() { return request.cookies.getAll() },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
            cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
          },
        },
      },
    )
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      return withSecurityHeaders(NextResponse.redirect(new URL('/dashboard', request.url)))
    }
    return withSecurityHeaders(response)
  }

  let supabaseConfig: ReturnType<typeof getSupabaseConfig>
  try {
    supabaseConfig = getSupabaseConfig()
  } catch {
    return withSecurityHeaders(new NextResponse('Authentication is not configured.', { status: 503 }))
  }

  let response = NextResponse.next({ request })
  const refreshedCookies: Array<{
    name: string
    value: string
    options?: Parameters<typeof response.cookies.set>[2]
  }> = []
  const supabase = createServerClient(
    supabaseConfig.url,
    supabaseConfig.anonKey,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          refreshedCookies.push(...cookiesToSet)
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    }
  )
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    if (isApiRequest) {
      return withSecurityHeaders(
        NextResponse.json(
          { error: 'Unauthorized: Valid session required' },
          { status: 401 },
        ),
      )
    }
    const redirectResponse = NextResponse.redirect(new URL('/login', request.url))
    refreshedCookies.forEach(({ name, value, options }) => redirectResponse.cookies.set(name, value, options))
    return withSecurityHeaders(redirectResponse)
  }
  return withSecurityHeaders(response)
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico|robots.txt|sitemap.xml).*)'],
}
