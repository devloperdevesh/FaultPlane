import AuthScreen from "@/components/admin/AuthScreen";
import { getServerAuthReadiness } from "@/lib/auth/isServerAuthConfigured";

export default function ResetPasswordPage() {
  const { hasValidEncryptionKey, hasSupabaseEnv } = getServerAuthReadiness();
  return <AuthScreen mode="update" isServerAuthReady={hasValidEncryptionKey && hasSupabaseEnv} />;
}
