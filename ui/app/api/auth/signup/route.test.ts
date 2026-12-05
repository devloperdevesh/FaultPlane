import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signUp: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signUp: mocks.signUp } }),
}));

import { POST } from "./route";

describe("signup confirmation redirects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signUp.mockResolvedValue({
      data: { session: null, user: null },
      error: null,
    });
  });

  it("uses the trusted forwarded production host for confirmation links", async () => {
    const response = await POST(new Request("http://localhost:3000/api/auth/signup", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-host": "faultplane.vercel.app",
      },
      body: JSON.stringify({
        email: "person@example.com",
        password: "a-secure-password",
        fullName: "Example Person",
      }),
    }));

    expect(response.status).toBe(200);
    expect(mocks.signUp).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.objectContaining({
        emailRedirectTo: "https://faultplane.vercel.app/auth/callback",
      }),
    }));
  });
});
