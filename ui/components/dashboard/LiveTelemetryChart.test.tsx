// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchRuntimeStatusMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/runtimeStatus", () => ({ fetchRuntimeStatus: fetchRuntimeStatusMock }));
vi.mock("@/components/LiveActivityIsland", () => ({ announceLiveActivity: vi.fn() }));

import LiveTelemetryChart from "./LiveTelemetryChart";
import type { RuntimeStatus } from "@/lib/runtimeStatus";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let container: HTMLDivElement;
let root: Root;

const connectedStatus: RuntimeStatus = {
  connected: true,
  metrics: {
    status: "healthy",
    service: "faultplane",
    uptime_seconds: 12,
    active_sessions: 1,
    checkpoints_total: 12,
    failovers_total: 1,
    last_failover_ms: 8.3,
    failover_ms: 8.3,
    stream_byte_offset: 4096,
    tokens_preserved: 0,
    worker_status: null,
    requests: 4,
    workers: 1,
    recoveries: 1,
    latency: 1.2,
    cpu: 0,
    memory: 1,
    updated_at: "2026-12-04T12:00:00.000Z",
  },
  events: [{
    type: "recovery_completed",
    timestamp: "2026-12-04T12:00:00.000Z",
    value: 8.3,
    metadata: { stream_byte_offset: "4096" },
  }],
  workers: null,
};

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

describe("live telemetry chart", () => {
  it("plots measured recovery latency and formats the reported stream byte offset", async () => {
    await act(async () => {
      root.render(<LiveTelemetryChart status={connectedStatus} checking={false} />);
    });

    expect(container.querySelectorAll(".fp-live-telemetry-point")).toHaveLength(1);
    expect(container.querySelector(".fp-live-telemetry-point.is-recovery")).not.toBeNull();
    expect(container.querySelector(".fp-live-telemetry-line.is-latency")).toBeNull();
    expect(container.querySelectorAll(".fp-live-telemetry-stat")).toHaveLength(4);
    expect(Array.from(container.querySelectorAll(".fp-live-telemetry-value"))
      .map((value) => value.textContent)).toEqual(["Online", "12", "8.30 ms", "4,096 B"]);
    expect(container.textContent).toContain("Verified recovery event");
    expect(container.querySelectorAll(".fp-live-telemetry-axis-label")[0].textContent).not.toBe("0");
    expect(container.querySelectorAll(".fp-live-telemetry-axis-label")[5].textContent).toContain("ms");
  });

  it("plots each checkpoint and recovery event as separate smooth series samples", async () => {
    const multiStepStatus: RuntimeStatus = {
      ...connectedStatus,
      metrics: { ...connectedStatus.metrics, checkpoints_total: 3, stream_byte_offset: 4096 },
      events: [
        {
          type: "checkpoint_recorded",
          timestamp: "2026-12-04T12:00:00.100Z",
          value: 1,
          metadata: { stream_byte_offset: "512", step: "1" },
        },
        {
          type: "checkpoint_recorded",
          timestamp: "2026-12-04T12:00:00.200Z",
          value: 2,
          metadata: { stream_byte_offset: "1024", step: "2" },
        },
        {
          type: "checkpoint_recorded",
          timestamp: "2026-12-04T12:00:00.300Z",
          value: 3,
          metadata: { stream_byte_offset: "4096", step: "3" },
        },
        {
          type: "recovery_completed",
          timestamp: "2026-12-04T12:00:00.400Z",
          value: 8.3,
          metadata: { stream_byte_offset: "4096" },
        },
        {
          type: "failover_simulation_completed",
          timestamp: "2026-12-04T12:00:00.500Z",
          value: 5.2,
          metadata: {
            worker_id: "worker-local",
            source: "control-plane",
            stream_byte_offset: "4096",
          },
        },
      ],
    };

    await act(async () => {
      root.render(<LiveTelemetryChart status={multiStepStatus} checking={false} />);
    });

    expect(container.querySelectorAll(".fp-live-telemetry-point.is-checkpoints")).toHaveLength(3);
    expect(container.querySelectorAll(".fp-live-telemetry-point.is-latency")).toHaveLength(2);
    expect(container.querySelector(".fp-live-telemetry-line")?.getAttribute("d")).toContain(" C ");
    expect(container.querySelector(".fp-live-telemetry-line.is-latency")?.getAttribute("d")).toContain(" C ");
    expect(Array.from(container.querySelectorAll(".fp-live-telemetry-axis-label"))
      .some((label) => label.textContent?.includes("ms"))).toBe(true);
    expect(container.textContent).toContain("4,096 B");
  });

  it("clears stale latency points when the daemon restarts", async () => {
    const previousDaemon: RuntimeStatus = {
      ...connectedStatus,
      metrics: { ...connectedStatus.metrics, uptime_seconds: 100 },
      events: [{
        type: "recovery_completed",
        timestamp: "2026-12-04T12:00:00.000Z",
        value: 0,
      }],
    };
    const restartedDaemon: RuntimeStatus = {
      ...connectedStatus,
      metrics: { ...connectedStatus.metrics, uptime_seconds: 1, last_failover_ms: 6.3 },
      events: [{
        type: "recovery_completed",
        timestamp: "2026-12-04T12:01:00.000Z",
        value: 6.3,
      }],
    };

    await act(async () => {
      root.render(<LiveTelemetryChart status={previousDaemon} checking={false} />);
    });
    expect(container.textContent).toContain("0.00 ms");

    await act(async () => {
      root.render(<LiveTelemetryChart status={restartedDaemon} checking={false} />);
    });

    expect(container.querySelectorAll(".fp-live-telemetry-point.is-latency")).toHaveLength(1);
    expect(container.textContent).not.toContain("0.00 ms");
    expect(container.textContent).toContain("6.30 ms");
  });

  it("adds timed probe samples without claiming they are verified recoveries", async () => {
    fetchRuntimeStatusMock.mockResolvedValue(connectedStatus);
    await act(async () => {
      root.render(<LiveTelemetryChart status={connectedStatus} checking={false} />);
    });

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const probeButton = Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent?.includes("Test Live Recovery"));
    expect(probeButton).not.toBeUndefined();

    await act(async () => {
      probeButton?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(fetchRuntimeStatusMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(container.querySelectorAll(".fp-live-telemetry-point")).toHaveLength(1);
    expect(container.querySelectorAll(".fp-live-telemetry-point.is-recovery")).toHaveLength(1);
    expect(container.textContent).toContain("Not reported");
  });

  it("keeps offline polling honest without adding repeated empty samples", async () => {
    const offlineStatus: RuntimeStatus = { connected: false, metrics: null };
    await act(async () => {
      root.render(<LiveTelemetryChart status={offlineStatus} checking={false} />);
    });
    await act(async () => {
      root.render(<LiveTelemetryChart status={{ ...offlineStatus }} checking={false} />);
    });

    expect(container.querySelectorAll(".fp-live-telemetry-point")).toHaveLength(0);
    expect(container.querySelectorAll(".fp-live-telemetry-time-label")).toHaveLength(1);
    expect(container.textContent).toContain("No live runtime data yet");
    expect(container.querySelectorAll(".fp-live-telemetry-axis-label")).toHaveLength(10);
    expect(Array.from(container.querySelectorAll(".fp-live-telemetry-axis-label"))
      .every((label) => label.textContent === "—")).toBe(true);
  });
});
