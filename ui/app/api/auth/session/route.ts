import { NextResponse } from "next/server";
import { getPublicAuthUser } from "@/lib/auth/publicUser";
import { createClient } from "@/lib/supabase/server";
import { isLocalDevelopmentHost } from "@/lib/auth/localDevelopment";

const localDeveloper = { id: "local-dev-user", email: "local@faultplane.dev", name: "Devesh Chauhan" };

export async function GET(request: Request) {
  const requestHost = request.headers.get("host") ?? new URL(request.url).host;
  const isLocalDevelopment = isLocalDevelopmentHost(requestHost);
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      if (isLocalDevelopment) {
        return NextResponse.json({ user: localDeveloper }, { headers: { "Cache-Control": "no-store" } });
      }
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json({ user: getPublicAuthUser(data.user) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    if (isLocalDevelopment) {
      return NextResponse.json({ user: localDeveloper }, { headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json({ error: "Unable to load the authenticated profile." }, { status: 503 });
  }
}
