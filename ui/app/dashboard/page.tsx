import PersonalizedControlPlane from "@/components/dashboard/PersonalizedControlPlane";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";
import { isLocalDevelopmentHost, LOCAL_DEVELOPMENT_USER_ID } from "@/lib/auth/localDevelopment";
import type { User } from "@supabase/supabase-js";

function localDeveloperProfile() {
  return {
    id: LOCAL_DEVELOPMENT_USER_ID,
    email: "local@faultplane.dev",
    name: "Devesh Chauhan",
    workspaceName: "FaultPlane workspace",
  };
}

export default async function DashboardPage() {
  const requestHeaders = await headers();
  const isLocalDevelopment = isLocalDevelopmentHost(requestHeaders.get("host"));
  let user: User | null = null;
  try {
    const supabase = await createClient();
    const result = await supabase.auth.getUser();
    user = result.data.user;
  } catch (error) {
    if (!isLocalDevelopment) throw error;
  }
  if (!user) {
    if (isLocalDevelopment) {
      return <PersonalizedControlPlane initialUser={localDeveloperProfile()} />;
    }
    redirect("/login");
  }

  const metadataName =
    typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : typeof user.user_metadata?.name === "string" && user.user_metadata.name.trim()
        ? user.user_metadata.name.trim()
        : "";
  const userName =
    metadataName || user.email?.split("@")[0] || "Builder";
  const rawWorkspaceName = user.user_metadata?.workspace_name || user.user_metadata?.company_name;
  const workspaceName =
    typeof rawWorkspaceName === "string" && rawWorkspaceName.trim()
      ? rawWorkspaceName.trim()
      : "FaultPlane workspace";

  return (
    <PersonalizedControlPlane
      initialUser={{ id: user.id, email: user.email ?? "", name: userName, workspaceName }}
    />
  );
}
