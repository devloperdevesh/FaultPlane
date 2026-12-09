// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  usePathname: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: mocks.usePathname,
  useRouter: () => ({ push: mocks.push }),
}));

import CommandPalette from "./CommandPalette";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let container: HTMLDivElement;
let root: Root;
const writeText = vi.fn();

function clickCommand(label: string) {
  const command = Array.from(document.body.querySelectorAll("button"))
    .find((button) => button.textContent?.includes(label));
  if (!command) throw new Error(`Command not found: ${label}`);
  act(() => command.click());
}

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  mocks.usePathname.mockReturnValue("/dashboard");
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<CommandPalette />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("command palette", () => {
  it("opens with Ctrl+K and exposes the dashboard actions", () => {
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true })));

    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
    expect(document.body.textContent).toContain("Run Manual Fault Test (Local Run)");
    expect(document.body.textContent).toContain("Generate Free Runtime API Key");
    expect(document.body.textContent).not.toContain("9.4ms");
  });

  it("uses a dark frosted backdrop and an accessible close button", () => {
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true })));

    const backdrop = document.body.querySelector(".fp-command-palette-backdrop");
    const closeButton = document.body.querySelector<HTMLButtonElement>('button[aria-label="Close"]');
    expect(backdrop?.classList.contains("bg-zinc-950/40")).toBe(true);
    expect(backdrop?.classList.contains("backdrop-blur-sm")).toBe(true);
    expect(closeButton).not.toBeNull();
    act(() => closeButton?.click());
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });

  it("navigates to the real checkpoint and event workspace for a local manual test", () => {
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true })));
    clickCommand("Run Manual Fault Test (Local Run)");

    expect(mocks.push).toHaveBeenCalledWith("/checkpoints");
  });

  it("queues a key-generation command and navigates to API keys", () => {
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true })));
    clickCommand("Generate Free Runtime API Key");

    expect(window.sessionStorage.getItem("faultplane:pending-command")).toBe("generate-runtime-key");
    expect(mocks.push).toHaveBeenCalledWith("/api-keys");
  });

  it("copies the local daemon command", async () => {
    writeText.mockResolvedValue(undefined);
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true })));

    await act(async () => {
      clickCommand("Copy Local Go Daemon Command");
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledWith("go run ./cmd/daemon");
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });
});
