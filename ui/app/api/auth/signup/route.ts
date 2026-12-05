import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getRequestOrigin } from "@/lib/auth/requestOrigin";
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
  const payload = body as Record<string, unknown>;
  const email = typeof payload.email === "string" ? payload.email.trim() : "";
  const password = payload.password;
  const fullName = typeof payload.fullName === "string" ? payload.fullName.trim() : "";
  const companyName = typeof payload.companyName === "string" ? payload.companyName.trim() : "";
  const origin = getRequestOrigin(request);
  if (!email || typeof password !== "string" || password.length < 8 || !fullName) {
    return NextResponse.json({ error: "Enter your name, a valid email, and a password of at least 8 characters." }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: new URL("/auth/callback", origin).toString(),
        data: { full_name: fullName, company_name: companyName },
      },
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    if (data.session && data.user) {
      return NextResponse.json({ authenticated: true, user: getPublicAuthUser(data.user) });
    }
    return NextResponse.json({ authenticated: false });
  } catch {
    return NextResponse.json({ error: "Authentication is not configured on the server." }, { status: 503 });
  }
}
