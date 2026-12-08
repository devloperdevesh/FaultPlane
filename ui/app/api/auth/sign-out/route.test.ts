import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signOut: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

import { POST } from "./route";

describe("sign-out route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createClient.mockResolvedValue({ auth: { signOut: mocks.signOut } });
    mocks.signOut.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("lets a local unauthenticated development profile sign out cleanly", async () => {
    vi.stubEnv("NODE_ENV", "development");
    mocks.createClient.mockRejectedValue(new Error("Supabase authentication is not configured."));

    const response = await POST(new Request("http://127.0.0.1:3000/api/auth/sign-out", {
      method: "POST",
      headers: { host: "127.0.0.1:3000" },
    }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ signedOut: true });
  });

  it("does not bypass sign-out failures in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    mocks.createClient.mockRejectedValue(new Error("Supabase unavailable"));

    const response = await POST(new Request("https://faultplane.test/api/auth/sign-out", {
      method: "POST",
      headers: { host: "faultplane.test" },
    }));

    expect(response.status).toBe(503);
  });
});
