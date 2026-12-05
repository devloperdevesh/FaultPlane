// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import OperationalEventFeed from "./OperationalEventFeed";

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
});

describe("operational event feed", () => {
  it("shows only recorded worker, checkpoint, and recovery events", () => {
    act(() => root.render(
      <OperationalEventFeed connected events={[
        {
          type: "request_complete",
          timestamp: "2026-12-04T12:00:00.000Z",
          value: 2,
          metadata: { method: "GET", path: "/health" },
        },
        {
          type: "request_complete",
          timestamp: "2026-12-04T12:00:01.000Z",
          value: 12,
          metadata: { method: "POST", path: "/api/checkpoint" },
        },
        {
          type: "worker_failed",
          timestamp: "2026-12-04T12:00:02.000Z",
          metadata: { node_id: "worker-local" },
        },
      ]} />,
    ));

    expect(container.textContent).toContain("POST /api/checkpoint · request complete");
    expect(container.textContent).toContain("worker failed · worker-local");
    expect(container.textContent).not.toContain("GET /health");
    expect(container.textContent).not.toContain("failover completed");
  });

  it("shows an honest empty state when no operational events are recorded", () => {
    act(() => root.render(<OperationalEventFeed connected events={[]} />));

    expect(container.textContent).toContain(
      "No live runtime events yet — start the local Go daemon or run agent_sim to record real events",
    );
  });
});
