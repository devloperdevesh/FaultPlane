import RoutePage from "@/components/layout/RoutePage";
import RuntimeApiKeyManager from "@/components/api-keys/RuntimeApiKeyManager";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { isLocalDevelopmentHost, LOCAL_DEVELOPMENT_USER_ID } from "@/lib/auth/localDevelopment";

export default async function ApiKeysPage() {
  const requestHeaders = await headers();
  const isLocalDevelopment = isLocalDevelopmentHost(requestHeaders.get("host"));
  let userId: string | null = null;
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    userId = user?.id ?? null;
  } catch (error) {
    if (!isLocalDevelopment) throw error;
  }
  if (!userId && isLocalDevelopment) userId = LOCAL_DEVELOPMENT_USER_ID;
  if (!userId) redirect("/login");

  return (
    <RoutePage
      eyebrow="Developer access"
      title="API keys"
      description="Create and manage your user-scoped FaultPlane runtime credentials. Full keys are shown only once."
    >
      <RuntimeApiKeyManager userId={userId} showList />
    </RoutePage>
  );
}
