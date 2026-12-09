export const LOCAL_DEVELOPMENT_USER_ID = "local-dev-user";
export const LOCAL_DEVELOPMENT_USER = {
  id: LOCAL_DEVELOPMENT_USER_ID,
  email: "",
  name: "Local Developer",
};

export function isLocalDevelopmentHost(host: string | null | undefined): boolean {
  if (process.env.NODE_ENV !== "development" || !host) return false;

  try {
    const parsed = new URL(`http://${host}`);
    return !parsed.username
      && !parsed.password
      && parsed.pathname === "/"
      && !parsed.search
      && !parsed.hash
      && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  } catch {
    return false;
  }
}
