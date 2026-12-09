import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireApiUser: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/lib/auth/requireAuth", () => ({
  requireApiUser: mocks.requireApiUser,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ from: mocks.from }),
}));

import { DELETE, GET, POST } from "./route";

const user = { id: "verified-user" };

function createQuery() {
  const query: {
    select: ReturnType<typeof vi.fn>;
    eq: ReturnType<typeof vi.fn>;
    order: ReturnType<typeof vi.fn>;
    limit: ReturnType<typeof vi.fn>;
    insert: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    is: ReturnType<typeof vi.fn>;
    single: ReturnType<typeof vi.fn>;
    maybeSingle: ReturnType<typeof vi.fn>;
  } = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    is: vi.fn(),
    single: vi.fn(),
    maybeSingle: vi.fn(),
  };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.order.mockReturnValue(query);
  query.insert.mockReturnValue(query);
  query.update.mockReturnValue(query);
  query.is.mockReturnValue(query);
  return query;
}

describe("runtime API key persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireApiUser.mockResolvedValue({ authenticated: true, user });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("lists only the authenticated user's keys", async () => {
    const query = createQuery();
    query.limit.mockResolvedValue({ data: [{ id: "key-1", user_id: user.id }], error: null });
    mocks.from.mockReturnValue(query);

    const response = await GET(new Request("https://faultplane.test/api/runtime-api-keys"));

    expect(mocks.from).toHaveBeenCalledWith("runtime_api_keys");
    expect(query.eq).toHaveBeenCalledWith("user_id", user.id);
    expect((await response.json()).keys).toEqual([{ id: "key-1", user_id: user.id }]);
  });

  it("stores a 24-hex-character key hash scoped to the authenticated user", async () => {
    const query = createQuery();
    query.single.mockImplementation(async () => ({
      data: { id: "key-1", user_id: user.id, name: "My runtime key", key_prefix: "fp_live_abcdef..." },
      error: null,
    }));
    mocks.from.mockReturnValue(query);

    const response = await POST(new Request("https://faultplane.test/api/runtime-api-keys", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "My runtime key" }),
    }));
    const result = await response.json();
    const inserted = query.insert.mock.calls[0][0] as {
      user_id: string;
      key_prefix: string;
      key_hash: string;
      name: string;
    };

    expect(response.status).toBe(201);
    expect(result.key).toMatch(/^fp_live_[0-9a-f]{24}$/);
    expect(inserted.user_id).toBe(user.id);
    expect(inserted.name).toBe("My runtime key");
    expect(inserted.key_prefix).toBe(`${result.key.slice(0, 14)}...`);
    expect(inserted.key_hash).toBe(createHash("sha256").update(result.key).digest("hex"));
    expect(result.keyRecord).not.toHaveProperty("key_hash");
  });

  it("fails closed when key storage is not provisioned", async () => {
    const query = createQuery();
    query.single.mockResolvedValue({ data: null, error: { code: "42P01", message: "table missing" } });
    mocks.from.mockReturnValue(query);

    const response = await POST(new Request("https://faultplane.test/api/runtime-api-keys", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Runtime key" }),
    }));
    const result = await response.json();

    expect(response.status).toBe(503);
    expect(result.error).toContain("runtime_api_keys database migration");
    expect(result).not.toHaveProperty("key");
    expect(result).not.toHaveProperty("keyRecord");
  });

  it("does not access Supabase when there is no authenticated user", async () => {
    const response = new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    mocks.requireApiUser.mockResolvedValue({ authenticated: false, response });

    const result = await POST(new Request("https://faultplane.test/api/runtime-api-keys", {
      method: "POST",
      body: "{}",
    }));

    expect(result.status).toBe(401);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("creates a browser-persistable key for an unauthenticated local developer", async () => {
    vi.stubEnv("NODE_ENV", "development");
    mocks.requireApiUser.mockResolvedValue({
      authenticated: false,
      response: new Response(null, { status: 401 }),
    });

    const request = new Request("http://localhost:3000/api/runtime-api-keys", {
      method: "POST",
      headers: { host: "localhost:3000", "content-type": "application/json" },
      body: JSON.stringify({ name: "Local runtime key" }),
    });
    const response = await POST(request);
    const result = await response.json();

    expect(response.status).toBe(201);
    expect(mocks.from).not.toHaveBeenCalled();
    expect(result.localDevelopment).toBe(true);
    expect(result.key).toMatch(/^fp_live_[0-9a-f]{24}$/);
    expect(result.keyRecord).toMatchObject({
      user_id: "local-dev-user",
      name: "Local runtime key",
      key_prefix: `${result.key.slice(0, 14)}...`,
      revoked_at: null,
    });
  });

  it("creates a local key when Supabase authentication is not configured in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    mocks.requireApiUser.mockRejectedValue(new Error("Supabase authentication is not configured."));

    const response = await POST(new Request("http://localhost:3000/api/runtime-api-keys", {
      headers: { host: "localhost:3000", "content-type": "application/json" },
      method: "POST",
      body: JSON.stringify({ name: "Local runtime key" }),
    }));
    const result = await response.json();

    expect(response.status).toBe(201);
    expect(result.localDevelopment).toBe(true);
    expect(result.key).toMatch(/^fp_live_[0-9a-f]{24}$/);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("lists no server keys for an unauthenticated local developer", async () => {
    vi.stubEnv("NODE_ENV", "development");
    mocks.requireApiUser.mockResolvedValue({
      authenticated: false,
      response: new Response(null, { status: 401 }),
    });

    const response = await GET(new Request("http://localhost:3000/api/runtime-api-keys", {
      headers: { host: "localhost:3000" },
    }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ keys: [], localDevelopment: true });
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("does not list keys as empty when the persistence table is missing", async () => {
    const query = createQuery();
    query.limit.mockResolvedValue({ data: null, error: { code: "42P01", message: "table missing" } });
    mocks.from.mockReturnValue(query);

    const response = await GET(new Request("https://faultplane.test/api/runtime-api-keys"));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      error: expect.stringContaining("runtime_api_keys database migration"),
    });
  });

  it("revokes a key only for its authenticated owner", async () => {
    const query = createQuery();
    query.maybeSingle.mockResolvedValue({ data: { id: "123e4567-e89b-12d3-a456-426614174000" }, error: null });
    mocks.from.mockReturnValue(query);

    const response = await DELETE(new Request("https://faultplane.test/api/runtime-api-keys", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "123e4567-e89b-12d3-a456-426614174000" }),
    }));

    expect(response.status).toBe(200);
    expect(query.eq).toHaveBeenNthCalledWith(1, "id", "123e4567-e89b-12d3-a456-426614174000");
    expect(query.eq).toHaveBeenNthCalledWith(2, "user_id", user.id);
    expect(query.is).toHaveBeenCalledWith("revoked_at", null);
    expect((await response.json()).ok).toBe(true);
  });
});
