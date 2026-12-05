import AuthScreen from "@/components/admin/AuthScreen";
import { isServerAuthConfigured } from "@/lib/auth/isServerAuthConfigured";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { error } = await searchParams;
  const authError =
    error === "auth_failed"
      ? "Unable to complete sign-in. Please try again."
      : error === "auth_unavailable"
        ? "Authentication is unavailable until the server configuration is completed."
        : undefined;
  return <AuthScreen mode="login" authError={authError} authAvailable={isServerAuthConfigured()} />;
}
