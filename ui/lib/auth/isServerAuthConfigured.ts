import "server-only";

import { getAuthCookieEncryptionKey } from "@/lib/supabase/encryptedCookies";
import { getSupabaseConfig } from "@/lib/supabase/config";

export function getServerAuthReadiness() {
  let hasSupabaseEnv = false;
  let hasValidEncryptionKey = false;

  try {
    getSupabaseConfig();
    hasSupabaseEnv = true;
  } catch {
    // Missing or invalid public Supabase configuration means auth is not ready.
  }

  try {
    getAuthCookieEncryptionKey();
    hasValidEncryptionKey = true;
  } catch {
    // Missing or invalid server encryption key means auth is not ready.
  }

  return { hasValidEncryptionKey, hasSupabaseEnv };
}

export function isServerAuthConfigured() {
  const { hasValidEncryptionKey, hasSupabaseEnv } = getServerAuthReadiness();
  return hasValidEncryptionKey && hasSupabaseEnv;
}
