import AuthScreen from "@/components/admin/AuthScreen";

function getSafeNextPath(value?: string | string[]) {
  const next = Array.isArray(value) ? value[0] : value;
  if (!next?.startsWith("/") || next.startsWith("//")) return "/dashboard";

  try {
    const destination = new URL(next, "https://faultplane.invalid");
    if (destination.origin !== "https://faultplane.invalid") return "/dashboard";
    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return "/dashboard";
  }
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[]; next?: string | string[] }>;
}) {
  const { error, next } = await searchParams;
  const authError = error === "auth_failed" ? "Unable to complete sign-in. Please try again." : undefined;
  return <AuthScreen mode="login" authError={authError} redirectPath={getSafeNextPath(next)} />;
}
