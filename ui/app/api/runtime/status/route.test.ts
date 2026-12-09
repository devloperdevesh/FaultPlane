import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const metrics = {
  requests: 23,
  workers: 1,
  recoveries: 2,
  failovers_total: 4,
  checkpoints: 7,
  latency: 4.2,
  cpu: 4.5,
  memory: 12.3,
  updated_at: "2026-12-04T12:00:00.000Z",
};
const hardware = {
  has_avx512f: false,
  has_avx512bw: false,
  has_avx512cd: false,
  has_avx512dq: false,
  has_avx512vl: false,
  cgo_available: false,
  active_track: "Sovereign Fallback (Pure Go Lifecycle Loop)",
  vector_bits: 64,
  parallel_lanes: 1,
};
const events = {
  logs: [{
    type: "worker_recovered",
    timestamp: "2026-12-04T12:00:00.000Z",
    metadata: { node_id: "worker-local", status: "healthy" },
  }],
};
const workers = [{
  id: "worker-local",
  status: "healthy",
  region: "local",
  cpu: 2,
  memory: 1024,
}];

describe("local runtime status bridge", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns only real daemon metrics, worker records, and event data", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({
        status: "healthy",
        service: "faultplane",
        uptime_seconds: 45,
      }))
      .mockResolvedValueOnce(Response.json(metrics))
      .mockResolvedValueOnce(Response.json(events))
      .mockResolvedValueOnce(Response.json(workers))
      .mockResolvedValueOnce(Response.json(hardware));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(new Request("http://localhost:3000/api/runtime/status", {
      headers: { host: "localhost:3000" },
    }));
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenNthCalledWith(1, "http://127.0.0.1:8080/health", expect.objectContaining({
      cache: "no-store",
      redirect: "error",
      signal: expect.any(AbortSignal),
    }));
    expect(fetchMock).toHaveBeenNthCalledWith(2, "http://127.0.0.1:8080/metrics", expect.objectContaining({
      cache: "no-store",
      redirect: "error",
      signal: expect.any(AbortSignal),
    }));
    expect(fetchMock).toHaveBeenNthCalledWith(3, "http://127.0.0.1:8080/api/logs", expect.any(Object));
    expect(fetchMock).toHaveBeenNthCalledWith(4, "http://127.0.0.1:8080/api/workers", expect.any(Object));
    expect(fetchMock).toHaveBeenNthCalledWith(5, "http://127.0.0.1:8080/api/hardware/status", expect.any(Object));
    expect(result).toEqual({
      connected: true,
      metrics: {
        status: "healthy",
        service: "faultplane",
        uptime_seconds: 45,
        active_sessions: null,
        checkpoints_total: 7,
        failovers_total: metrics.failovers_total,
        last_failover_ms: null,
        failover_ms: null,
        stream_byte_offset: null,
        tokens_preserved: null,
        worker_status: null,
        requests: metrics.requests,
        workers: metrics.workers,
        recoveries: metrics.recoveries,
        latency: metrics.latency,
        cpu: metrics.cpu,
        memory: metrics.memory,
        updated_at: metrics.updated_at,
      },
      events: events.logs,
      workers,
      hardware,
    });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("leaves unsupported telemetry fields null instead of deriving fake values", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ status: "healthy", service: "faultplane" }))
      .mockResolvedValueOnce(Response.json(metrics))
      .mockResolvedValueOnce(Response.json({ logs: [] }))
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json(null));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(new Request("http://localhost:3000/api/runtime/status", {
      headers: { host: "localhost:3000" },
    }));
    const result = await response.json();

    expect(result.connected).toBe(true);
    expect(result.metrics.uptime_seconds).toBeNull();
    expect(result.metrics.active_sessions).toBeNull();
    expect(result.metrics.failovers_total).toBe(metrics.failovers_total);
    expect(result.metrics.last_failover_ms).toBeNull();
    expect(result.metrics.failover_ms).toBeNull();
    expect(result.metrics.stream_byte_offset).toBeNull();
    expect(result.metrics.tokens_preserved).toBeNull();
    expect(result.metrics.checkpoints_total).toBe(metrics.checkpoints);
  });

  it("reports the daemon offline if it omits the failover counter", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ status: "healthy", service: "faultplane" }))
      .mockResolvedValueOnce(Response.json(Object.fromEntries(
        Object.entries(metrics).filter(([key]) => key !== "failovers_total"),
      )))
      .mockResolvedValueOnce(Response.json({ logs: [] }))
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json(null));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(new Request("http://localhost:3000/api/runtime/status", {
      headers: { host: "localhost:3000" },
    }));

    await expect(response.json()).resolves.toMatchObject({
      connected: false,
      metrics: null,
      error: "The local Go daemon returned incomplete or invalid telemetry.",
    });
  });

  it("maps live session, checkpoint, and failover fields from daemon metrics", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({
        status: "healthy",
        service: "faultplane",
        active_sessions: 2,
      }))
      .mockResolvedValueOnce(Response.json({
        ...metrics,
        active_sessions: 3,
        checkpoints_total: 11,
        failovers_total: 4,
        last_failover_ms: 12.5,
        stream_byte_offset: 4096,
      }))
      .mockResolvedValueOnce(Response.json({ logs: [] }))
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json(null));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(new Request("http://localhost:3000/api/runtime/status", {
      headers: { host: "localhost:3000" },
    }));
    const result = await response.json();

    expect(result.connected).toBe(true);
    expect(result.metrics).toMatchObject({
      active_sessions: 3,
      checkpoints_total: 11,
      failovers_total: 4,
      last_failover_ms: 12.5,
      failover_ms: 12.5,
      stream_byte_offset: 4096,
    });
  });

  it("accepts the current Go daemon metrics and recovery-event payload", async () => {
    const runtimeEvents = [
      {
        type: "checkpoint_recorded",
        timestamp: "2026-12-07T17:32:07.000Z",
        metadata: { workflow_id: "demo-agent", step: "2", source: "agent_sim" },
      },
      {
        type: "recovery_completed",
        timestamp: "2026-12-07T17:32:08.000Z",
        value: 0.398,
        metadata: { workflow_id: "demo-agent", source: "agent_sim" },
      },
    ];
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({
        status: "healthy",
        service: "faultplane-gateway",
        uptime_seconds: 45,
      }))
      .mockResolvedValueOnce(Response.json({
        requests: 4,
        workers: 1,
        recoveries: 2,
        checkpoints: 2,
        active_sessions: 1,
        checkpoints_total: 2,
        failovers_total: 2,
        last_failover_ms: 0.398,
        stream_byte_offset: 4096,
        tokens_preserved: 0,
        recent_events: runtimeEvents,
        latency: 1.2,
        cpu: 0,
        memory: 1,
        updated_at: "2026-12-07T17:32:08.024Z",
      }))
      .mockResolvedValueOnce(Response.json({ logs: [] }))
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json(null));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(new Request("http://localhost:3000/api/runtime/status", {
      headers: { host: "localhost:3000" },
    }));
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result).toMatchObject({
      connected: true,
      metrics: {
        service: "faultplane-gateway",
        checkpoints_total: 2,
        failovers_total: 2,
        last_failover_ms: 0.398,
        stream_byte_offset: 4096,
      },
      events: runtimeEvents,
    });
  });

  it("keeps live core metrics available when optional telemetry endpoints time out", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/health")) {
        return Promise.resolve(Response.json({ status: "healthy", service: "faultplane" }));
      }
      if (url.endsWith("/metrics")) return Promise.resolve(Response.json(metrics));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("optional request timed out")), {
          once: true,
        });
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const responsePromise = GET(new Request("http://localhost:3000/api/runtime/status", {
      headers: { host: "localhost:3000" },
    }));
    await vi.advanceTimersByTimeAsync(500);
    const response = await responsePromise;

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      connected: true,
      metrics: { latency: metrics.latency, checkpoints_total: metrics.checkpoints },
      events: null,
      workers: null,
    });
    vi.useRealTimers();
  });

  it("returns a null metric payload when the daemon is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("daemon offline")));

    const response = await GET(new Request("http://127.0.0.1:3000/api/runtime/status", {
      headers: { host: "127.0.0.1:3000" },
    }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      connected: false,
      metrics: null,
      error: "Could not reach the local Go daemon.",
    });
  });

  it("does not proxy runtime requests from non-local hosts", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(new Request("http://attacker.example/api/runtime/status", {
      headers: { host: "attacker.example" },
    }));

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps the loopback bridge disabled outside development", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(new Request("http://localhost:3000/api/runtime/status", {
      headers: { host: "localhost:3000" },
    }));

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
