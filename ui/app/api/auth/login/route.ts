import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPublicAuthUser } from "@/lib/auth/publicUser";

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
  const { email, password } = body as Record<string, unknown>;
  if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
    return NextResponse.json({ error: "Enter a valid email address and password." }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return NextResponse.json({ error: error.message }, { status: 401 });
    if (!data.user) return NextResponse.json({ error: "Sign-in did not return a user." }, { status: 401 });
    return NextResponse.json({ user: getPublicAuthUser(data.user) });
  } catch {
    return NextResponse.json({ error: "Authentication is not configured on the server." }, { status: 503 });
  }
}
