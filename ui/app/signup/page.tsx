import AuthScreen from "@/components/admin/AuthScreen";
import { getServerAuthReadiness } from "@/lib/auth/isServerAuthConfigured";
import { connection } from "next/server";

export default async function SignupPage() {
  await connection();
  const { hasValidEncryptionKey, hasSupabaseEnv } = getServerAuthReadiness();
  return (
    <AuthScreen
      mode="signup"
      isServerAuthReady={hasValidEncryptionKey && hasSupabaseEnv}
    />
  );
}
