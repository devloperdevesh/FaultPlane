import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  exchangeCodeForSession: vi.fn(),
  setSessionCookie: false,
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn((
    _url: string,
    _anonKey: string,
    options: {
      cookies: {
        setAll: (cookies: Array<{ name: string; value: string; options?: { path?: string; httpOnly?: boolean } }>) => void | Promise<void>;
      };
    },
  ) => ({
    auth: {
      exchangeCodeForSession: async (code: string) => {
        if (mocks.setSessionCookie) {
          await options.cookies.setAll([{
            name: "sb-project-auth-token",
            value: "fp1_session",
            options: { path: "/", httpOnly: true },
          }]);
        }
        return mocks.exchangeCodeForSession(code);
      },
    },
  })),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => [] }),
}));
vi.mock("@/lib/supabase/config", () => ({
  getSupabaseConfig: () => ({ url: "https://project.supabase.co", anonKey: "public-key" }),
}));
vi.mock("@/lib/supabase/encryptedCookies", () => ({
  createEncryptedAuthCookieMethods: (getAll: () => unknown, setAll: (cookies: unknown[]) => unknown) => ({
    getAll,
    setAll,
  }),
}));
vi.mock("server-only", () => ({}));

import { GET } from "./route";

describe("OAuth callback redirects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.setSessionCookie = false;
    mocks.exchangeCodeForSession.mockResolvedValue({
      data: { session: { access_token: "mock-token" } },
      error: null,
    });
  });

  it("redirects callback sessions strictly to the dashboard", async () => {
    const request = new Request(
      "https://faultplane.test/auth/callback?code=mock-code&next=%2F%2Fevil.example",
    );

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.test/dashboard");
  });

  it("attaches exchanged session cookies directly to the redirect response", async () => {
    mocks.setSessionCookie = true;
    const request = new Request("https://faultplane.test/auth/callback?code=mock-code");

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.test/dashboard");
    expect(response.headers.get("set-cookie")).toContain("sb-project-auth-token=fp1_session");
  });

  it("rejects backslash-based external redirect destinations", async () => {
    const request = new Request(
      "https://faultplane.test/auth/callback?code=mock-code&next=%2F%5Cevil.example",
    );

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.test/dashboard");
  });

  it("redirects to a same-origin next path", async () => {
    const request = new Request(
      "https://faultplane.test/auth/callback?code=mock-code&next=%2Fsettings",
    );

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.test/settings");
  });

  it("uses the forwarded HTTPS host for successful redirects", async () => {
    const request = new Request("http://localhost:3000/auth/callback?code=mock-code", {
      headers: { "x-forwarded-host": "faultplane.vercel.app" },
    });

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.vercel.app/dashboard");
  });

  it("ignores an untrusted forwarded host", async () => {
    const request = new Request("https://faultplane.test/auth/callback?code=mock-code", {
      headers: { "x-forwarded-host": "attacker.example" },
    });

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.test/dashboard");
  });

  it("uses the forwarded HTTPS host for failed callback redirects", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ data: { session: null }, error: null });
    const request = new Request("http://localhost:3000/auth/callback?code=mock-code", {
      headers: { "x-forwarded-host": "faultplane.vercel.app" },
    });

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.vercel.app/login?error=auth_failed");
  });

  it("redirects recovery sessions to the password reset page", async () => {
    const request = new Request(
      "https://faultplane.test/auth/callback?code=mock-code&flow=recovery",
    );

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.test/reset-password");
  });

  it("sends failed exchanges to the login error state", async () => {
    const error = new Error("invalid code");
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.exchangeCodeForSession.mockResolvedValue({ error });
    const request = new Request("https://faultplane.test/auth/callback?code=invalid");

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.test/login?error=auth_failed");
    expect(errorLog).toHaveBeenCalledWith("OAuth callback code exchange failed:", error);
    errorLog.mockRestore();
  });

  it("does not redirect to an internal page unless session exchange returns a session", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ data: { session: null }, error: null });
    const request = new Request("https://faultplane.test/auth/callback?code=mock-code");

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.test/login?error=auth_failed");
  });

  it("returns to the login error state when the callback exchange throws", async () => {
    mocks.exchangeCodeForSession.mockRejectedValue(new Error("network unavailable"));
    const request = new Request("https://faultplane.test/auth/callback?code=mock-code");

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.test/login?error=auth_failed");
  });
});
