import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  signInWithOAuth: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signInWithOAuth: mocks.signInWithOAuth } }),
}));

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

  it("rejects unsupported providers", async () => {
    const response = await GET(
      new NextRequest("https://faultplane.test/api/auth/oauth?provider=other"),
    );

    expect(response.status).toBe(400);
    expect(mocks.signInWithOAuth).not.toHaveBeenCalled();
  });
});
