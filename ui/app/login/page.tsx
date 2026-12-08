import AuthScreen from "@/components/admin/AuthScreen";
import { getServerAuthReadiness } from "@/lib/auth/isServerAuthConfigured";
import { connection } from "next/server";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  await connection();
  const { error } = await searchParams;
  const authError =
    error === "auth_failed"
      ? "Unable to complete sign-in. Please try again."
      : error === "auth_unavailable"
        ? "Authentication is unavailable until the server configuration is completed."
        : undefined;
  const { hasValidEncryptionKey, hasSupabaseEnv } = getServerAuthReadiness();
  return (
    <AuthScreen
      mode="login"
      authError={authError}
      isServerAuthReady={hasValidEncryptionKey && hasSupabaseEnv}
    />
  );
}
