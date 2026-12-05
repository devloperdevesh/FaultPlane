import { NextResponse, type NextRequest } from "next/server";
import { getRequestOrigin } from "@/lib/auth/requestOrigin";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const provider = request.nextUrl.searchParams.get("provider");
  if (provider !== "google" && provider !== "github") {
    return NextResponse.json({ error: "Unsupported OAuth provider." }, { status: 400 });
  }

  const resolvedOrigin = getRequestOrigin(request);
  const requestedRedirectTo = request.nextUrl.searchParams.get("redirectTo");
  const callbackUrl = `${resolvedOrigin}/auth/callback`;
  const redirectTo = requestedRedirectTo === callbackUrl ? requestedRedirectTo : callbackUrl;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });
    if (error || !data.url) {
      return NextResponse.redirect(new URL("/login?error=auth_failed", request.url));
    }
    return NextResponse.redirect(data.url);
  } catch {
    return NextResponse.redirect(new URL("/login?error=auth_unavailable", request.url));
  }
}
