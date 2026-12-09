import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { getSupabaseConfig } from '@/lib/supabase/config'
import {
  createEncryptedAuthCookieMethods,
  getAuthCookieEncryptionKey,
  isEncryptedAuthCookie,
  isSupabaseAuthCookie,
} from '@/lib/supabase/encryptedCookies'
import { isLocalDevelopmentHost } from '@/lib/auth/localDevelopment'

const PUBLIC_PATHS = new Set([
  '/forgot-password',
  '/auth/callback',
])

const PUBLIC_API_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/oauth',
  '/api/auth/reset-password',
  '/api/auth/signup',
])

const PUBLIC_ASSET_PATHS = new Set(['/icon.png'])

const LOCAL_DEVELOPMENT_PATHS = new Set([
  '/dashboard',
  '/clusters',
  '/workers',
  '/checkpoints',
  '/api-keys',
  '/billing',
  '/telemetry',
  '/events',
  '/settings',
  '/api/runtime/status',
  '/api/runtime/simulate',
  '/api/runtime-api-keys',
  '/api/resources',
  '/api/auth/session',
  '/api/auth/sign-out',
])

function withSecurityHeaders(response: NextResponse, request: NextRequest) {
  request.cookies.getAll().forEach(({ name, value }) => {
    if (isSupabaseAuthCookie(name) && !isEncryptedAuthCookie(value)) {
      response.cookies.set(name, '', {
        httpOnly: true,
        maxAge: 0,
        path: '/',
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      })
    }
  })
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
  if (PUBLIC_API_PATHS.has(pathname)) {
    return withSecurityHeaders(NextResponse.next({ request }), request)
  }
  if (
    PUBLIC_PATHS.has(pathname) ||
    PUBLIC_ASSET_PATHS.has(pathname) ||
    isSharedReportPage ||
    isSharedReportAccessRequest
  ) {
    return withSecurityHeaders(NextResponse.next({ request }), request)
  }

  if (
    LOCAL_DEVELOPMENT_PATHS.has(pathname)
    && isLocalDevelopmentHost(request.headers.get('host') ?? request.nextUrl.host)
  ) {
    return withSecurityHeaders(NextResponse.next({ request }), request)
  }

  if (isRootPage) {
    return withSecurityHeaders(NextResponse.next({ request }), request)
  }

  if (isLoginOrSignup) {
    try {
      const supabaseConfig = getSupabaseConfig()
      const response = NextResponse.next({ request })
      const refreshedCookies: Array<{
        name: string
        value: string
        options?: Parameters<typeof response.cookies.set>[2]
      }> = []
      const cookieMethods = createEncryptedAuthCookieMethods(
        () => request.cookies.getAll(),
        (cookiesToSet, headers) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          refreshedCookies.push(...cookiesToSet)
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
          Object.entries(headers ?? {}).forEach(([name, value]) => response.headers.set(name, value))
        },
      )
      const supabase = createServerClient(supabaseConfig.url, supabaseConfig.anonKey, {
        cookies: cookieMethods,
      })
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const redirectResponse = NextResponse.redirect(new URL('/dashboard', request.url))
        refreshedCookies.forEach(({ name, value, options }) => redirectResponse.cookies.set(name, value, options))
        return withSecurityHeaders(redirectResponse, request)
      }
      return withSecurityHeaders(response, request)
    } catch {
      return withSecurityHeaders(NextResponse.next({ request }), request)
    }
  }

  let supabaseConfig: ReturnType<typeof getSupabaseConfig>
  try {
    supabaseConfig = getSupabaseConfig()
    getAuthCookieEncryptionKey()
  } catch {
    return withSecurityHeaders(new NextResponse('Authentication is not configured.', { status: 503 }), request)
  }

  let response = NextResponse.next({ request })
  const refreshedCookies: Array<{
    name: string
    value: string
    options?: Parameters<typeof response.cookies.set>[2]
  }> = []
  const cookieMethods = createEncryptedAuthCookieMethods(
    () => request.cookies.getAll(),
    (cookiesToSet, headers) => {
      cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
      refreshedCookies.push(...cookiesToSet)
      response = NextResponse.next({ request })
      cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      Object.entries(headers ?? {}).forEach(([name, value]) => response.headers.set(name, value))
    },
  )
  const supabase = createServerClient(supabaseConfig.url, supabaseConfig.anonKey, {
    cookies: cookieMethods,
  })
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    if (isApiRequest) {
      return withSecurityHeaders(
        NextResponse.json(
          { error: 'Unauthorized: Valid session required' },
          { status: 401 },
        ),
        request,
      )
    }
    const redirectResponse = NextResponse.redirect(new URL('/login', request.url))
    refreshedCookies.forEach(({ name, value, options }) => redirectResponse.cookies.set(name, value, options))
    return withSecurityHeaders(redirectResponse, request)
  }
  return withSecurityHeaders(response, request)
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico|robots.txt|sitemap.xml).*)'],
}
