// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/layout/RoutePage", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/runtime/ManualFaultTestButton", () => ({
  default: () => <button type="button">Run live check</button>,
}));
vi.mock("@/components/runtime/OperationalEventFeed", () => ({ default: () => null }));
vi.mock("@/lib/useRuntimeStatus", () => ({
  useRuntimeStatus: () => ({
    status: { connected: false, metrics: null, events: null },
    checking: false,
  }),
}));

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
});

describe("CheckpointsWorkspace", () => {
  it("shows unknown counters instead of zeroes when the daemon is offline", async () => {
    await act(async () => {
      root.render(<CheckpointsWorkspace />);
      await Promise.resolve();
    });

    const counters = Array.from(container.querySelectorAll(".fp-runtime-stat strong"))
      .slice(0, 2)
      .map((counter) => counter.textContent);
    expect(counters).toEqual(["—", "—"]);
  });
});
