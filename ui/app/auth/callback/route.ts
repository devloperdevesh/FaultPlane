import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const forwardedHost = request.headers.get('x-forwarded-host')
  const resolvedOrigin = forwardedHost ? `https://${forwardedHost}` : origin
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/dashboard'
  const requestedNext = searchParams.get('flow') === 'recovery' && next === '/dashboard'
    ? '/reset-password'
    : next
  const redirectPath = requestedNext.startsWith('/')
    && !requestedNext.startsWith('//')
    && !requestedNext.includes('\\')
    ? requestedNext
    : '/dashboard'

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
