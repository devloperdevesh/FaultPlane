import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

function getSafeNextPath(next: string | null, origin: string) {
  const fallback = '/dashboard'
  if (!next?.startsWith('/') || next.startsWith('//')) return fallback

  try {
    const destination = new URL(next, origin)
    if (destination.origin !== origin) return fallback
    return `${destination.pathname}${destination.search}${destination.hash}`
  } catch {
    return fallback
  }
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const safeNext = getSafeNextPath(searchParams.get('next'), origin)

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error && data.session) {
      return NextResponse.redirect(new URL(safeNext, origin))
    }
  }
  return NextResponse.redirect(`${origin}/login?error=auth_failed`)
}
