import { NextResponse } from "next/server";
import { getPublicAuthUser } from "@/lib/auth/publicUser";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json({ user: getPublicAuthUser(data.user) });
  } catch {
    return NextResponse.json({ error: "Unable to load the authenticated profile." }, { status: 503 });
  }
}
