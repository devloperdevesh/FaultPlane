import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')

  if (code) {
    try {
      const supabase = await createClient()
      const { data, error } = await supabase.auth.exchangeCodeForSession(code)
      if (!error && data.session) {
        return NextResponse.redirect(new URL('/dashboard', origin))
      }
    } catch {
      return NextResponse.redirect(new URL('/login?error=auth_failed', origin))
    }
  }
  return NextResponse.redirect(new URL('/login?error=auth_failed', origin))
}
