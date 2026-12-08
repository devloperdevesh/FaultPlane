import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  signInWithOAuth: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signInWithOAuth: mocks.signInWithOAuth } }),
}));
vi.mock("server-only", () => ({}));

import { GET } from "./route";

describe("server OAuth redirects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signInWithOAuth.mockResolvedValue({
      data: { url: "https://provider.test/oauth" },
      error: null,
    });
  });

  it.each(["google", "github"] as const)("uses the app callback for %s", async (provider) => {
    const response = await GET(
      new NextRequest(`https://faultplane.test/api/auth/oauth?provider=${provider}`),
    );

    expect(mocks.signInWithOAuth).toHaveBeenCalledWith({
      provider,
      options: {
        redirectTo: "https://faultplane.test/auth/callback",
        skipBrowserRedirect: true,
      },
    });
    expect(response.headers.get("location")).toBe("https://provider.test/oauth");
  });

  it.each(["google", "github"] as const)("uses the browser callback origin for %s", async (provider) => {
    const response = await GET(
      new NextRequest(
        `https://faultplane.test/api/auth/oauth?provider=${provider}&redirectTo=https%3A%2F%2Ffaultplane.test%2Fauth%2Fcallback`,
      ),
    );

    expect(mocks.signInWithOAuth).toHaveBeenCalledWith(expect.objectContaining({
      provider,
      options: expect.objectContaining({ redirectTo: "https://faultplane.test/auth/callback" }),
    }));
    expect(response.headers.get("location")).toBe("https://provider.test/oauth");
  });

  it("uses the forwarded HTTPS host on Vercel", async () => {
    await GET(new NextRequest("https://localhost:3000/api/auth/oauth?provider=google", {
      headers: { "x-forwarded-host": "faultplane.vercel.app" },
    }));

    expect(mocks.signInWithOAuth).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.objectContaining({ redirectTo: "https://faultplane.vercel.app/auth/callback" }),
    }));
  });

  it("ignores an untrusted forwarded host", async () => {
    await GET(new NextRequest("https://faultplane.test/api/auth/oauth?provider=google", {
      headers: { "x-forwarded-host": "attacker.example" },
    }));

    expect(mocks.signInWithOAuth).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.objectContaining({ redirectTo: "https://faultplane.test/auth/callback" }),
    }));
  });

  it("rejects unsupported providers", async () => {
    const response = await GET(
      new NextRequest("https://faultplane.test/api/auth/oauth?provider=other"),
    );

    expect(response.status).toBe(400);
    expect(mocks.signInWithOAuth).not.toHaveBeenCalled();
  });
});
