import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isLocalDevelopmentHost } from "@/lib/auth/localDevelopment";

export async function POST(request: Request) {
  const requestHost = request.headers.get("host") ?? new URL(request.url).host;
  const isLocalDevelopment = isLocalDevelopmentHost(requestHost);
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ signedOut: true });
  } catch {
    if (isLocalDevelopment) return NextResponse.json({ signedOut: true });
    return NextResponse.json({ error: "Unable to sign out. Please try again." }, { status: 503 });
  }
}
