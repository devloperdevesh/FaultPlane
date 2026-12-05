import { NextResponse } from "next/server";
import { getRequestOrigin } from "@/lib/auth/requestOrigin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  }
  const email = (body as Record<string, unknown>).email;
  if (typeof email !== "string" || !email.trim()) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: new URL("/auth/callback?flow=recovery", getRequestOrigin(request)).toString(),
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ sent: true });
  } catch {
    return NextResponse.json({ error: "Authentication is not configured on the server." }, { status: 503 });
  }
}
