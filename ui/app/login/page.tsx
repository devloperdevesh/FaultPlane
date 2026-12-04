import AuthScreen from "@/components/admin/AuthScreen";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { error } = await searchParams;
  const authError = error === "auth_failed" ? "Unable to complete sign-in. Please try again." : undefined;
  return <AuthScreen mode="login" authError={authError} />;
}
