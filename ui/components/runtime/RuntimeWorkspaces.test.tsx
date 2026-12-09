// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClustersWorkspace from "./ClustersWorkspace";
import CheckpointsWorkspace from "./CheckpointsWorkspace";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("runtime workspaces", () => {
  it("shows a real offline cluster state and opens the Shield Pro request modal", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      Response.json({ connected: false, metrics: null }),
    ));
    await act(async () => {
      root.render(<ClustersWorkspace />);
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Waiting for Go Daemon");
    expect(container.textContent).toContain("Run: go run ./cmd/daemon");
    const addNode = Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent?.includes("Add 2nd Standby GPU Node (Pro)"));
    act(() => addNode?.click());

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain("Early Access / Design Partner Preview");
    expect(dialog?.textContent).toContain("No checkout or payment details");
    expect(dialog?.querySelector(".fp-early-access-button")?.textContent).toBe("Request Early Access");
    expect(dialog?.querySelector("input[type='range']")).toBeNull();
  });

  it("shows daemon checkpoint and recovery counters without sample events", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
      connected: true,
      metrics: {
        status: "healthy",
        service: "faultplane-gateway",
        uptime_seconds: 45,
        active_sessions: null,
        checkpoints_total: 3,
        failover_ms: null,
        tokens_preserved: null,
        worker_status: null,
        requests: 8,
        workers: 1,
        recoveries: 2,
        latency: 1.25,
        cpu: 0,
        memory: 12,
        updated_at: "2026-12-04T12:00:00.000Z",
      },
      events: [],
      workers: [],
    })));
    await act(async () => {
      root.render(<CheckpointsWorkspace />);
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Checkpoints recorded3");
    expect(container.textContent).toContain("Recoveries reported2");
    expect(container.textContent).toContain(
      "No live runtime events yet — start the local Go daemon or run agent_sim to record real events",
    );
    expect(container.textContent).not.toContain("9.4ms");
  });
});
