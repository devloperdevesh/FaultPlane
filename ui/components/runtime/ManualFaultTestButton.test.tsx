// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchRuntimeStatusMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/runtimeStatus", () => ({ fetchRuntimeStatus: fetchRuntimeStatusMock }));
vi.mock("@/components/LiveActivityIsland", () => ({ announceLiveActivity: vi.fn() }));

import ManualFaultTestButton from "./ManualFaultTestButton";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  window.localStorage.clear();
  fetchRuntimeStatusMock.mockReset();
  vi.stubGlobal("crypto", { randomUUID: () => "probe-uuid-123456789" });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe("runtime probe action", () => {
  it("records a measured online probe without claiming recovery", async () => {
    fetchRuntimeStatusMock.mockResolvedValue({ connected: true, metrics: { checkpoints_total: 7 } });
    await act(async () => root.render(<ManualFaultTestButton />));

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    const saved = JSON.parse(window.localStorage.getItem("faultplane:runtime-probes:v1") ?? "[]") as Array<{
      probeId: string;
      checkpointTotal: number;
      status: string;
      latencyMs: number;
    }>;
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      probeId: "probe-uuid-1",
      checkpointTotal: 7,
      status: "Online",
    });
    expect(saved[0].latencyMs).toBeGreaterThanOrEqual(0);
    expect(container.textContent).toContain("Probe succeeded");
    expect(container.textContent).not.toContain("Recovered");
  });

  it("persists an offline probe with no fabricated checkpoint count", async () => {
    fetchRuntimeStatusMock.mockResolvedValue({ connected: false, metrics: null });
    await act(async () => root.render(<ManualFaultTestButton />));

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    const saved = JSON.parse(window.localStorage.getItem("faultplane:runtime-probes:v1") ?? "[]") as Array<{
      checkpointTotal: number | null;
      status: string;
    }>;
    expect(saved[0]).toMatchObject({ checkpointTotal: null, status: "Offline" });
    expect(container.textContent).toContain("Daemon offline");
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("No local Go daemon is connected.");
  });
});
