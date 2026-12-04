import "server-only";

import { getAuthCookieEncryptionKey } from "@/lib/supabase/encryptedCookies";
import { getSupabaseConfig } from "@/lib/supabase/config";

export function isServerAuthConfigured() {
  try {
    getSupabaseConfig();
    getAuthCookieEncryptionKey();
    return true;
  } catch {
    return false;
  }
}
