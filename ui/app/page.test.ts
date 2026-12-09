import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  }),
  headers: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

vi.mock("next/headers", () => ({
  headers: mocks.headers,
}));

import RootPage from "./page";

describe("root auth redirects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.headers.mockResolvedValue({ get: () => "faultplane.example" });
  });

  it("forwards auth codes to the callback route", async () => {
    await expect(RootPage({ searchParams: Promise.resolve({ code: "mock-code" }) }))
      .rejects.toThrow("NEXT_REDIRECT:/auth/callback?code=mock-code");

    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("redirects authenticated users to the dashboard", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user-123" } }, error: null });

    await expect(RootPage({ searchParams: Promise.resolve({}) }))
      .rejects.toThrow("NEXT_REDIRECT:/dashboard");
  });

  it("redirects unauthenticated users to login", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });

    await expect(RootPage({ searchParams: Promise.resolve({}) }))
      .rejects.toThrow("NEXT_REDIRECT:/login");
  });
});
