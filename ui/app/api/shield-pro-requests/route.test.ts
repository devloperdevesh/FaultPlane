import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireApiUser: vi.fn(),
  from: vi.fn(),
  insert: vi.fn(),
  select: vi.fn(),
  single: vi.fn(),
}));

vi.mock("@/lib/auth/requireAuth", () => ({
  requireApiUser: mocks.requireApiUser,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ from: mocks.from }),
}));

import { POST } from "./route";

describe("Shield Pro request API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireApiUser.mockResolvedValue({
      authenticated: true,
      user: { id: "user-1" },
    });
    mocks.from.mockReturnValue({ insert: mocks.insert });
    mocks.insert.mockReturnValue({ select: mocks.select });
    mocks.select.mockReturnValue({ single: mocks.single });
    mocks.single.mockResolvedValue({
      data: { id: "request-1", created_at: "2026-12-04T12:00:00.000Z" },
      error: null,
    });
  });

  it("persists the selected node count and server-calculated monthly price for the user", async () => {
    const response = await POST(new Request("http://localhost:3000/api/shield-pro-requests", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nodes: 3 }),
    }));

    expect(response.status).toBe(201);
    expect(mocks.from).toHaveBeenCalledWith("shield_pro_requests");
    expect(mocks.insert).toHaveBeenCalledWith({
      user_id: "user-1",
      node_count: 3,
      quoted_monthly_usd: 386,
    });
    await expect(response.json()).resolves.toMatchObject({
      request: { id: "request-1", nodes: 3, monthly_price_usd: 386 },
    });
  });

  it("rejects node counts outside the advertised 1–50 range", async () => {
    const response = await POST(new Request("http://localhost:3000/api/shield-pro-requests", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nodes: 51 }),
    }));

    expect(response.status).toBe(400);
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
