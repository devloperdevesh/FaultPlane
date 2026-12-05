// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LocalDaemonStatus from "./LocalDaemonStatus";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let container: HTMLDivElement;
let root: Root;
const writeText = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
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
  vi.unstubAllGlobals();
});

function renderStatus(connected: boolean, checking = false) {
  act(() => root.render(<LocalDaemonStatus connected={connected} checking={checking} />));
}

describe("local Go daemon status", () => {
  it("reports a connected local daemon", () => {
    renderStatus(true);

    expect(container.textContent).toContain("Local Go Daemon Connected (127.0.0.1:8080)");
    expect(container.querySelector("button")).toBeNull();
  });

  it("shows a CLI copy action when the daemon is offline", async () => {
    renderStatus(false);
    writeText.mockResolvedValue(undefined);

    const copyButton = Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent?.includes("Copy CLI"));
    expect(copyButton).toBeTruthy();
    await act(async () => {
      copyButton?.click();
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledWith("go run ./cmd/daemon");
    expect(container.textContent).toContain("Copied");
  });
});
