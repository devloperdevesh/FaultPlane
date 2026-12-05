// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PersonalizedControlPlane from "./PersonalizedControlPlane";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let container: HTMLDivElement;
let root: Root;
const writeText = vi.fn();
const generatedKey = "fp_live_0123456789abcdef01234567";

function runtimeKeyRecord() {
  return {
    id: "key-123",
    user_id: "user-123",
    name: "FaultPlane Runtime Key",
    key_prefix: `${generatedKey.slice(0, 14)}...`,
    created_at: "2026-01-01T00:00:00.000Z",
    revoked_at: null,
  };
}

async function renderControlPlane(name = "Example Engineer", workspaceName?: string) {
  await act(async () => {
    root.render(
      <PersonalizedControlPlane
        initialUser={{ id: "user-123", email: "engineer@example.com", name, workspaceName }}
      />,
    );
    await new Promise((resolve) => window.setTimeout(resolve, 0));
    await Promise.resolve();
    await Promise.resolve();
  });
}

function clickButton(label: string) {
  const button = Array.from(container.querySelectorAll("button"))
    .find((element) => element.textContent?.includes(label));
  if (!button) throw new Error(`Button not found: ${label}`);
  act(() => button.click());
}

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  writeText.mockResolvedValue(undefined);
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).includes("/api/runtime-api-keys")) {
      if (init?.method === "POST") {
        return Response.json({ key: generatedKey, keyRecord: runtimeKeyRecord(), fallback: false }, { status: 201 });
      }
      return Response.json({ keys: [], fallback: false });
    }
    if (String(input) === "/api/runtime/status") return Response.json({ connected: false, metrics: null });
    return Promise.reject(new Error("Local daemon is offline"));
  }));
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("personalized Control Plane dashboard", () => {
  it("greets the authenticated user and shows the free-tier quickstart", async () => {
    await renderControlPlane();

    expect(container.querySelector("h1")?.textContent).toMatch(
      /^Good (morning|afternoon|evening), Example Engineer — your runtime is ready\.$/,
    );
    expect(container.textContent).toContain("FaultPlane workspace · Free Core");
    expect(container.textContent).toContain("Live daemon telemetry for long-running AI workflows");
    expect(container.textContent).toContain("60-Second Connect");
    expect(container.textContent).toContain("Active Sessions");
    expect(container.textContent).toContain("Active Sessions0");
    expect(container.textContent).toContain("Measured Failover Latency—");
    expect(container.textContent).toContain("Checkpoints Recorded0");
    expect(container.textContent).toContain("Go Daemon0 / Offline");
    expect(container.querySelectorAll(".fp-bento-tile")).toHaveLength(4);
    expect(container.querySelector('[role="tabpanel"]')?.textContent).toContain("Generate API Key");
    expect(container.querySelector('[role="tabpanel"]')?.textContent).not.toContain("Start Go Daemon");
  });

  it("cleans up short auth names and shows the active workspace", async () => {
    await renderControlPlane("  xyz  ", "Studio 7");

    expect(container.querySelector("h1")?.textContent).toMatch(
      /^Good (morning|afternoon|evening), Xyz — your runtime is ready\.$/,
    );
    expect(container.textContent).toContain("Studio 7 · Free Core");
  });

  it("uses live Go daemon metrics and polls the same-origin status bridge every three seconds", async () => {
    const metrics = {
      status: "healthy",
      service: "faultplane",
      uptime_seconds: 45,
      active_sessions: 3,
      checkpoints_total: 7,
      failovers_total: 1,
      last_failover_ms: 9.4,
      failover_ms: 9.4,
      tokens_preserved: 100,
      worker_status: null,
      requests: 23,
      workers: 2,
      recoveries: 1,
      latency: 4.2,
      cpu: 2,
      memory: 12,
      updated_at: "2026-12-04T12:00:00.000Z",
    };
    const intervalSpy = vi.spyOn(window, "setInterval");
    const events = [
      {
        type: "checkpoint_recorded",
        timestamp: "2026-12-04T12:00:00.000Z",
        value: 7,
        metadata: { workflow_id: "agent-1", step: "7", source: "agent_sim" },
      },
      {
        type: "recovery_completed",
        timestamp: "2026-12-04T12:00:01.000Z",
        value: 9.4,
        metadata: { workflow_id: "agent-1", source: "agent_sim" },
      },
    ];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === "/api/runtime/status") {
        return Response.json({ connected: true, metrics, events, workers: [] });
      }
      if (String(input).includes("/api/runtime-api-keys")) {
        return Response.json({ keys: [], fallback: false });
      }
      return Promise.reject(new Error("unexpected request"));
    }));

    await renderControlPlane();

    expect(container.textContent).toContain("Connected");
    expect(container.textContent).toContain("Active Sessions3");
    expect(container.textContent).toContain("Measured Failover Latency9.4ms");
    expect(container.textContent).toContain("Checkpoints Recorded7");
    expect(container.textContent).toContain("Checkpoint recorded");
    expect(container.textContent).toContain("Recovery completed");
    expect(container.textContent).toContain("Agent simulator");
    expect(fetch).toHaveBeenCalledWith("/api/runtime/status", expect.objectContaining({
      cache: "no-store",
      credentials: "same-origin",
      signal: expect.any(AbortSignal),
    }));
    expect(intervalSpy).toHaveBeenCalledWith(expect.any(Function), 3000);
    intervalSpy.mockRestore();
  });

  it("creates a scoped runtime key and uses it in the copyable SDK snippet", async () => {
    await renderControlPlane();
    clickButton("Generate Runtime Key");
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });

    const key = container.querySelector<HTMLElement>(".fp-new-key-reveal code")?.textContent;
    expect(key).toMatch(/^fp_live_[0-9a-f]{24}$/);
    expect(key).toBe(generatedKey);

    clickButton("Copy key");
    await act(async () => Promise.resolve());
    expect(writeText).toHaveBeenCalledWith(key);
    expect(container.textContent).toContain("Copied");

    clickButton("3. SDK Line");
    expect(container.textContent).toContain(`api_key="${key}"`);
  });

  it("offers copyable Python, TypeScript, vLLM, and cURL snippets", async () => {
    await renderControlPlane();

    clickButton("3. SDK Line");
    expect(container.querySelectorAll(".fp-sdk-tabs [role='tab']")).toHaveLength(4);
    for (const language of ["TypeScript", "vLLM", "cURL"]) {
      clickButton(language);
      expect(container.textContent).toContain("http://localhost:8080/v1");
    }
    expect(container.textContent).toContain("Authorization: Bearer");
  });

  it("copies the exact daemon setup command and shows feedback", async () => {
    await renderControlPlane();
    clickButton("2. Go Daemon");
    clickButton("Copy command");
    await act(async () => Promise.resolve());

    expect(writeText).toHaveBeenCalledWith(
      "go run ./cmd/daemon",
    );
    expect(container.textContent).toContain("Copied");
  });

  it("offers one-click daemon and simulator command copies", async () => {
    await renderControlPlane();

    clickButton("Copy daemon command");
    await act(async () => Promise.resolve());
    clickButton("Copy simulator command");
    await act(async () => Promise.resolve());

    expect(writeText).toHaveBeenNthCalledWith(1, "go run ./cmd/daemon");
    expect(writeText).toHaveBeenNthCalledWith(2, "go run ./data-plane/agent_sim");
    expect(container.textContent).toContain("Copied");
  });

  it("runs a failover flow simulation without reporting it as measured daemon telemetry", async () => {
    await renderControlPlane();
    vi.useFakeTimers();
    clickButton("Simulate Crash");
    expect(container.textContent).toContain("Simulating…");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(900);
    });

    expect(container.textContent).toContain("Simulation complete");
    expect(container.textContent).toContain("SIMULATION");
    expect(container.textContent).not.toContain("9.4ms");
  });

  it("reports clipboard failures instead of claiming a copy succeeded", async () => {
    writeText.mockRejectedValueOnce(new Error("Clipboard denied"));
    await renderControlPlane();
    clickButton("2. Go Daemon");
    clickButton("Copy command");
    await act(async () => Promise.resolve());

    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Clipboard denied");
    expect(container.textContent).not.toContain("Copied");
  });
});
