import AuthScreen from "@/components/admin/AuthScreen";
import { isServerAuthConfigured } from "@/lib/auth/isServerAuthConfigured";

export default function ForgotPasswordPage() {
  return <AuthScreen mode="reset" authAvailable={isServerAuthConfigured()} />;
}
