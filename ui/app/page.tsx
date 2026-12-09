import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { isLocalDevelopmentHost } from "@/lib/auth/localDevelopment";

export default async function RootPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  const { code } = await searchParams;
  if (typeof code === "string" && code) {
    redirect(`/auth/callback?code=${encodeURIComponent(code)}`);
  }

  const requestHeaders = await headers();
  if (isLocalDevelopmentHost(requestHeaders.get("host"))) {
    redirect("/dashboard");
  }

  let isAuthenticated = false;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    isAuthenticated = !error && Boolean(data.user);
  } catch {
    isAuthenticated = false;
  }
  redirect(isAuthenticated ? "/dashboard" : "/login");
}
