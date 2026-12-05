import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  getSupabaseConfig: vi.fn(),
  refreshCookies: false,
}));

vi.mock("server-only", () => ({}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn((
    _url: string,
    _anonKey: string,
    options: {
      cookies: {
        setAll: (cookies: Array<{ name: string; value: string; options?: { path?: string; httpOnly?: boolean } }>) => void;
      };
    },
  ) => ({
    auth: {
      getUser: async () => {
        if (mocks.refreshCookies) {
          options.cookies.setAll([{
            name: "sb-project-auth-token",
            value: "fp1_refreshed",
            options: { path: "/", httpOnly: true },
          }]);
        }
        return mocks.getUser();
      },
    },
  })),
}));

vi.mock("@/lib/supabase/config", () => ({
  getSupabaseConfig: mocks.getSupabaseConfig,
}));

vi.mock("@/lib/supabase/encryptedCookies", () => ({
  createEncryptedAuthCookieMethods: (getAll: () => unknown, setAll: () => unknown) => ({ getAll, setAll }),
  getAuthCookieEncryptionKey: () => Buffer.alloc(32),
  isEncryptedAuthCookie: (value: string) => value.startsWith("fp1_"),
  isSupabaseAuthCookie: (name: string) => /^sb-.+-auth-token/.test(name),
}));

import { proxy } from "../../proxy";

describe("proxy authentication", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.refreshCookies = false;
    mocks.getSupabaseConfig.mockReturnValue({ url: "https://project.supabase.co", anonKey: "public-key" });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    "/dashboard",
    "/clusters",
    "/workers",
    "/checkpoints",
    "/api-keys",
    "/billing",
    "/telemetry",
    "/events",
    "/settings",
    "/api/runtime/status",
    "/api/runtime-api-keys",
  ])("allows localhost development preview for %s only", async (path) => {
    vi.stubEnv("NODE_ENV", "development");
    mocks.getSupabaseConfig.mockImplementation(() => {
      throw new Error("Supabase should not be required for local preview.");
    });

    const response = await proxy(new NextRequest(`http://localhost:3000${path}`));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("does not bypass auth for non-local hosts or production localhost", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    vi.stubEnv("NODE_ENV", "development");
    const remoteHostResponse = await proxy(new NextRequest("http://faultplane.test/dashboard"));
    expect(remoteHostResponse.status).toBe(307);

    vi.stubEnv("NODE_ENV", "production");
    const productionResponse = await proxy(new NextRequest("http://localhost:3000/dashboard"));
    expect(productionResponse.status).toBe(307);
    expect(mocks.getUser).toHaveBeenCalledTimes(2);
  });

  it("allows only public authentication pages without requiring Supabase configuration", async () => {
    mocks.getSupabaseConfig.mockImplementation(() => {
      throw new Error("missing config");
    });

    for (const path of ["/login", "/signup", "/forgot-password", "/auth/callback"]) {
      const response = await proxy(new NextRequest(`https://faultplane.test${path}`));

      expect(response.status).toBe(200);
    }
    expect(mocks.getUser).not.toHaveBeenCalled();
    const response = await proxy(new NextRequest("https://faultplane.test/login"));
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
  });

  it("allows server-side login and OAuth endpoints without an existing session", async () => {
    mocks.getSupabaseConfig.mockImplementation(() => {
      throw new Error("missing config");
    });

    for (const path of [
      "/api/auth/login",
      "/api/auth/signup",
      "/api/auth/oauth",
      "/api/auth/reset-password",
    ]) {
      const response = await proxy(new NextRequest(`https://faultplane.test${path}`));
      expect(response.status).toBe(200);
    }
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it.each(["/terms", "/privacy"])("does not keep removed legal pages public (%s)", async (path) => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const response = await proxy(new NextRequest(`https://faultplane.test${path}`));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://faultplane.test/login");
    expect(mocks.getUser).toHaveBeenCalledOnce();
  });

  it("allows the public logo asset without weakening route guards", async () => {
    mocks.getSupabaseConfig.mockImplementation(() => {
      throw new Error("missing config");
    });

    const response = await proxy(new NextRequest("https://faultplane.test/icon.png"));

    expect(response.status).toBe(200);
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("allows only capability-scoped shared report page and access requests publicly", async () => {
    mocks.getSupabaseConfig.mockImplementation(() => {
      throw new Error("missing config");
    });
    const token = "A".repeat(43);

    const pageResponse = await proxy(new NextRequest(`https://faultplane.test/share/${token}`));
    const accessResponse = await proxy(new NextRequest(
      `https://faultplane.test/api/share/${token}/access`,
      { method: "POST" },
    ));

    expect(pageResponse.status).toBe(200);
    expect(accessResponse.status).toBe(200);
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("does not make private or wrong-method share APIs public", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const token = "A".repeat(43);

    const response = await proxy(new NextRequest(
      `https://faultplane.test/api/share/${token}/access`,
      { method: "GET" },
    ));

    expect(response.status).toBe(401);
    expect(mocks.getUser).toHaveBeenCalledOnce();
  });

  it("returns an API-specific 401 with security headers for unauthenticated API requests", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const response = await proxy(new NextRequest("https://faultplane.test/api/private"));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized: Valid session required",
    });
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(response.headers.get("permissions-policy")).toBe(
      "camera=(), microphone=(), geolocation=()",
    );
  });

  it("requires authentication for the health endpoint like every other API route", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const response = await proxy(new NextRequest("https://faultplane.test/api/health"));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized: Valid session required",
    });
    expect(mocks.getUser).toHaveBeenCalledOnce();
  });

  it("fails closed when Supabase configuration is missing", async () => {
    mocks.getSupabaseConfig.mockImplementation(() => {
      throw new Error("missing config");
    });

    const response = await proxy(new NextRequest("https://faultplane.test/dashboard"));

    expect(response.status).toBe(503);
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });

  it("redirects unauthenticated users directly to login", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const response = await proxy(new NextRequest("https://faultplane.test/dashboard"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://faultplane.test/login");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });

  it("lets root auth handling run without requiring Supabase configuration", async () => {
    mocks.getSupabaseConfig.mockImplementation(() => {
      throw new Error("missing config");
    });

    const response = await proxy(new NextRequest("https://faultplane.test/"));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("forwards root auth codes without exchanging or protecting them in proxy", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const response = await proxy(new NextRequest("https://faultplane.test/?code=mock-code"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("redirects authenticated users away from login and signup", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user-123" } } });

    for (const path of ["/login", "/signup"]) {
      const response = await proxy(new NextRequest(`https://faultplane.test${path}`));
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("https://faultplane.test/dashboard");
    }
  });

  it("preserves refreshed session cookies when redirecting authenticated login pages", async () => {
    mocks.refreshCookies = true;
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user-123" } } });

    const response = await proxy(new NextRequest("https://faultplane.test/login"));

    expect(response.headers.get("location")).toBe("https://faultplane.test/dashboard");
    expect(response.cookies.get("sb-project-auth-token")?.value).toBe("fp1_refreshed");
  });

  it("allows unauthenticated users to view login and signup", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    for (const path of ["/login", "/signup"]) {
      const response = await proxy(new NextRequest(`https://faultplane.test${path}`));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    }
  });

  it("requires a verified user for password update pages", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const response = await proxy(new NextRequest("https://faultplane.test/reset-password"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://faultplane.test/login");
    expect(mocks.getUser).toHaveBeenCalledOnce();
  });

  it("protects checkout rather than treating it as a public route", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const response = await proxy(new NextRequest("https://faultplane.test/checkout"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://faultplane.test/login");
    expect(mocks.getUser).toHaveBeenCalledOnce();
  });

  it.each([
    "/dashboard",
    "/workspace",
    "/api-keys",
    "/clusters",
    "/workers",
    "/checkpoints",
    "/recovery",
    "/settings",
    "/billing",
    "/team",
    "/audit",
    "/telemetry",
    "/metrics",
    "/incidents",
    "/workflows",
    "/account",
    "/pro",
    "/checkout",
  ])("server-verifies access to %s", async (path) => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const response = await proxy(new NextRequest(`https://faultplane.test${path}`));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://faultplane.test/login");
    expect(mocks.getUser).toHaveBeenCalledOnce();
  });

  it("does not bypass route authentication for dotted paths beneath protected routes", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const response = await proxy(new NextRequest("https://faultplane.test/workspace/export.json"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://faultplane.test/login");
    expect(mocks.getUser).toHaveBeenCalledOnce();
  });

  it.each(["/unlisted-route", "/unlisted.json"])(
    "server-verifies unknown application routes instead of allowing an unlisted bypass (%s)",
    async (path) => {
      mocks.getUser.mockResolvedValue({ data: { user: null } });

      const response = await proxy(new NextRequest(`https://faultplane.test${path}`));

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("https://faultplane.test/login");
      expect(mocks.getUser).toHaveBeenCalledOnce();
    },
  );

  it("allows authenticated requests through", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user-123" } } });

    const response = await proxy(new NextRequest("https://faultplane.test/workspace"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
