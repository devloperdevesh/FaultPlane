import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
}));

import { GET } from "./route";

describe("auth session profile route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("serves the local developer profile only on localhost in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: { message: "No session" } });

    const response = await GET(new Request("http://localhost:3000/api/auth/session", {
      headers: { host: "localhost:3000" },
    }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      user: { id: "local-dev-user", email: "local@faultplane.dev", name: "Devesh Chauhan" },
    });
  });

  it("keeps unauthenticated production requests protected", async () => {
    vi.stubEnv("NODE_ENV", "production");
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: { message: "No session" } });

    const response = await GET(new Request("http://localhost:3000/api/auth/session", {
      headers: { host: "localhost:3000" },
    }));

    expect(response.status).toBe(401);
  });
});
