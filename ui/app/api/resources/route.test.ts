import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const mocks = vi.hoisted(() => ({
  requireApiUser: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock("@/lib/auth/requireAuth", () => ({
  requireApiUser: mocks.requireApiUser,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

import { GET, POST } from "./route";

describe("local resource preview fallback", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns an empty local resource list when Supabase auth is unavailable", async () => {
    mocks.requireApiUser.mockRejectedValue(new Error("Auth is not configured."));

    const response = await GET(new NextRequest("http://localhost:3000/api/resources?type=cluster"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ resources: [], fallback: true });
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("creates browser-local resource metadata for the preview workspace", async () => {
    mocks.requireApiUser.mockRejectedValue(new Error("Auth is not configured."));

    const response = await POST(new NextRequest("http://127.0.0.1:3000/api/resources", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "cluster", name: "Local GPU cluster", description: "Preview only" }),
    }));
    const result = await response.json();

    expect(response.status).toBe(201);
    expect(result.fallback).toBe(true);
    expect(result.resource).toMatchObject({
      kind: "cluster",
      name: "Local GPU cluster",
      description: "Preview only",
    });
    expect(result.resource.id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("does not grant the local fallback in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    mocks.requireApiUser.mockResolvedValue({
      authenticated: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const response = await GET(new NextRequest("http://localhost:3000/api/resources"));

    expect(response.status).toBe(401);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
});
