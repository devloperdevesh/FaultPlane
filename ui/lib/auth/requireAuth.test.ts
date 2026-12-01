import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
}));

import { requireApiUser } from "./requireAuth";

describe("requireApiUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the server-verified Supabase user", async () => {
    const user = { id: "verified-user" };
    mocks.getUser.mockResolvedValue({ data: { user }, error: null });

    const result = await requireApiUser();

    expect(mocks.getUser).toHaveBeenCalledOnce();
    expect(result).toEqual({ authenticated: true, user });
  });

  it("returns a 401 response when Supabase has no valid user", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: "Invalid session" },
    });

    const result = await requireApiUser();

    expect(mocks.getUser).toHaveBeenCalledOnce();
    expect(result.authenticated).toBe(false);
    if (!result.authenticated) {
      expect(result.response.status).toBe(401);
      await expect(result.response.json()).resolves.toEqual({
        error: "Unauthorized: Valid session required",
      });
    }
  });
});
