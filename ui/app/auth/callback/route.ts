import { NextResponse } from 'next/server'
import { getRequestOrigin } from '@/lib/auth/requestOrigin'
import { createClient } from '@/lib/supabase/server'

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
      const supabase = await createClient()
      const { data, error } = await supabase.auth.exchangeCodeForSession(code)
      if (error) {
        console.error('OAuth callback code exchange failed:', error)
        return NextResponse.redirect(new URL('/login?error=auth_failed', resolvedOrigin))
      }
      if (data.session) {
        return NextResponse.redirect(new URL(redirectPath, resolvedOrigin))
      }
    } catch (error) {
      console.error('OAuth callback failed:', error)
      return NextResponse.redirect(new URL('/login?error=auth_failed', resolvedOrigin))
    }
  }
  return NextResponse.redirect(new URL('/login?error=auth_failed', resolvedOrigin))
}
