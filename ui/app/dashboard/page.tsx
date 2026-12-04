import PersonalizedControlPlane from "@/components/dashboard/PersonalizedControlPlane";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");

  const userName =
    typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : user.email?.split("@")[0] || "Engineer";

  return (
    <PersonalizedControlPlane
      initialUser={{ id: user.id, email: user.email ?? "", name: userName }}
    />
  );
}
