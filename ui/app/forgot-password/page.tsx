import AuthScreen from "@/components/admin/AuthScreen";
import { getServerAuthReadiness } from "@/lib/auth/isServerAuthConfigured";

export default function ForgotPasswordPage() {
  const { hasValidEncryptionKey, hasSupabaseEnv } = getServerAuthReadiness();
  return <AuthScreen mode="reset" isServerAuthReady={hasValidEncryptionKey && hasSupabaseEnv} />;
}
