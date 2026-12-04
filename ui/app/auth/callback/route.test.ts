import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  exchangeCodeForSession: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession: mocks.exchangeCodeForSession } }),
}));

import { GET } from "./route";

describe("OAuth callback redirects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it("rejects backslash-based external redirect destinations", async () => {
    const request = new Request(
      "https://faultplane.test/auth/callback?code=mock-code&next=%2F%5Cevil.example",
    );

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.test/dashboard");
  });

  it("ignores a next parameter and redirects strictly to dashboard", async () => {
    const request = new Request(
      "https://faultplane.test/auth/callback?code=mock-code&next=%2Fdashboard",
    );

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.test/dashboard");
  });

  it("redirects password recovery sessions strictly to the dashboard", async () => {
    const request = new Request(
      "https://faultplane.test/auth/callback?code=mock-code&next=%2Freset-password",
    );

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.test/dashboard");
  });

  it("sends failed exchanges to the login error state", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ error: new Error("invalid code") });
    const request = new Request("https://faultplane.test/auth/callback?code=invalid");

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://faultplane.test/login?error=auth_failed");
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
