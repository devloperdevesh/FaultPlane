import "server-only";

const PRODUCTION_HOST = "faultplane.vercel.app";

export function getRequestOrigin(request: Request) {
  const requestUrl = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host")?.trim();
  if (!forwardedHost || /[,\s/\\?#@]/.test(forwardedHost)) {
    return requestUrl.origin;
  }

  try {
    const forwardedUrl = new URL(`https://${forwardedHost}`);
    const isRequestHost = forwardedUrl.host.toLowerCase() === requestUrl.host.toLowerCase();
    const isProductionHost = forwardedUrl.hostname.toLowerCase() === PRODUCTION_HOST;
    if (
      forwardedUrl.host.toLowerCase() !== forwardedHost.toLowerCase()
      || forwardedUrl.username
      || forwardedUrl.password
      || forwardedUrl.pathname !== "/"
      || forwardedUrl.search
      || forwardedUrl.hash
      || (!isRequestHost && !isProductionHost)
    ) {
      return requestUrl.origin;
    }

    return forwardedUrl.origin;
  } catch {
    return requestUrl.origin;
  }
}
