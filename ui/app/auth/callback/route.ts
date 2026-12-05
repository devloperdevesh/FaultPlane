import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { getRequestOrigin } from '@/lib/auth/requestOrigin'
import { getSupabaseConfig } from '@/lib/supabase/config'
import { createEncryptedAuthCookieMethods } from '@/lib/supabase/encryptedCookies'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const resolvedOrigin = getRequestOrigin(request)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/dashboard'
  const safeNext = next.startsWith('/')
    && !next.startsWith('//')
    && !next.includes('\\')
    ? next
    : '/dashboard'
  const redirectPath = searchParams.get('flow') === 'recovery' && safeNext === '/dashboard'
    ? '/reset-password'
    : safeNext

  if (code) {
    try {
      const redirectResponse = NextResponse.redirect(new URL(redirectPath, resolvedOrigin))
      const cookieStore = await cookies()
      const { url, anonKey } = getSupabaseConfig()
      const cookieMethods = createEncryptedAuthCookieMethods(
        () => cookieStore.getAll(),
        (cookiesToSet, headers) => {
          cookiesToSet.forEach(({ name, value, options }) => {
            redirectResponse.cookies.set(name, value, options)
          })
          Object.entries(headers ?? {}).forEach(([name, value]) => {
            redirectResponse.headers.set(name, value)
          })
        },
      )
      const supabase = createServerClient(url, anonKey, {
        cookies: cookieMethods,
      })
      const { data, error } = await supabase.auth.exchangeCodeForSession(code)
      if (error) {
        console.error('OAuth callback code exchange failed:', error)
        return NextResponse.redirect(new URL('/login?error=auth_failed', resolvedOrigin))
      }
      if (data.session) {
        return redirectResponse
      }
    } catch (error) {
      console.error('OAuth callback failed:', error)
      return NextResponse.redirect(new URL('/login?error=auth_failed', resolvedOrigin))
    }
  }
  return NextResponse.redirect(new URL('/login?error=auth_failed', resolvedOrigin))
}
