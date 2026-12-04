import type { User } from "@supabase/supabase-js";

export function getPublicAuthUser(user: User) {
  const metadataName = user.user_metadata?.full_name ?? user.user_metadata?.name;
  return {
    id: user.id,
    email: user.email ?? "",
    name:
      typeof metadataName === "string" && metadataName.trim()
        ? metadataName.trim()
        : user.email?.split("@")[0] || "Engineer",
  };
}
