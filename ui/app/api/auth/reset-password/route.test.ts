import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resetPasswordForEmail: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { resetPasswordForEmail: mocks.resetPasswordForEmail } }),
}));

import { POST } from "./route";

describe("password reset redirects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resetPasswordForEmail.mockResolvedValue({ error: null });
  });

  it("uses the trusted forwarded production host for recovery links", async () => {
    const response = await POST(new Request("http://localhost:3000/api/auth/reset-password", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-host": "faultplane.vercel.app",
      },
      body: JSON.stringify({ email: "person@example.com" }),
    }));

    expect(response.status).toBe(200);
    expect(mocks.resetPasswordForEmail).toHaveBeenCalledWith(
      "person@example.com",
      { redirectTo: "https://faultplane.vercel.app/auth/callback?flow=recovery" },
    );
  });
});
