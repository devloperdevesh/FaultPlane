import AuthScreen from "@/components/admin/AuthScreen";
import { isServerAuthConfigured } from "@/lib/auth/isServerAuthConfigured";

export default function ResetPasswordPage() {
  return <AuthScreen mode="update" authAvailable={isServerAuthConfigured()} />;
}
