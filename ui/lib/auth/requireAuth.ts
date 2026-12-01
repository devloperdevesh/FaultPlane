import { NextResponse } from 'next/server'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export type ApiUserAuthorization =
  | { authenticated: true; user: User }
  | { authenticated: false; response: NextResponse }

export async function requireApiUser(): Promise<ApiUserAuthorization> {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()

  if (error || !user) {
    return {
      authenticated: false,
      response: NextResponse.json(
        { error: 'Unauthorized: Valid session required' },
        { status: 401 },
      ),
    }
  }

  return { authenticated: true, user }
}
