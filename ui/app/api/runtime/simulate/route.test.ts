import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("local failover simulation route", () => {
  it("preserves the daemon-measured simulation duration", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const daemonResult = {
      status: "recovered",
      simulation: true,
      worker_id: "worker-local",
      latency_ms: 2.5,
      session_id: "simulation-123",
    };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(daemonResult, { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(new Request("http://localhost:3000/api/runtime/simulate", {
      method: "POST",
      headers: { host: "localhost:3000" },
    }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(daemonResult);
  });

  it("rejects a simulation response without a real duration measurement", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
      status: "recovered",
      simulation: true,
      worker_id: "worker-local",
    }, { status: 202 })));

    const response = await POST(new Request("http://localhost:3000/api/runtime/simulate", {
      method: "POST",
      headers: { host: "localhost:3000" },
    }));

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toMatchObject({
      simulated: false,
      error: expect.stringContaining("valid simulated worker transition"),
    });
  });
});
