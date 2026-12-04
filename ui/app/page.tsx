"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function RootPage() {
  const router = useRouter();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const completeSignIn = async () => {
      const currentUrl = new URL(window.location.href);
      const code = currentUrl.searchParams.get("code");
      try {
        const supabase = createClient();
        if (code) {
          const callbackUrl = new URL("/auth/callback", window.location.origin);
          callbackUrl.searchParams.set("code", code);
          router.replace(`${callbackUrl.pathname}${callbackUrl.search}`);
          return;
        }

        const { data, error } = await supabase.auth.getUser();
        if (!error && data.user) {
          router.replace("/dashboard");
          return;
        }
        router.replace("/login");
      } catch {
        router.replace("/login");
      }
    };

    void completeSignIn();
  }, [router]);

  return (
    <main className="fp-auth-fallback" role="status" aria-live="polite">
      Completing sign-in…
    </main>
  );
}
