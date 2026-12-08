import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { getSupabaseConfig } from './config'
import { createEncryptedAuthCookieMethods } from './encryptedCookies'

export async function createClient() {
  const cookieStore = await cookies()
  const { url, anonKey } = getSupabaseConfig()
  const cookieMethods = createEncryptedAuthCookieMethods(
    () => cookieStore.getAll(),
    async (cookiesToSet) => {
      try {
        cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.includes("Cookies can only be modified in a Server Action or Route Handler")
        ) {
          return
        }
        throw error
      }
    },
  )
  return createServerClient(
    url,
    anonKey,
    {
      cookies: cookieMethods,
    }
  )
}
