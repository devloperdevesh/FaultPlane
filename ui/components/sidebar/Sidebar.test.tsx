// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pathname = vi.hoisted(() => vi.fn(() => "/dashboard"));
vi.mock("next/navigation", () => ({ usePathname: pathname }));

import Sidebar from "./Sidebar";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
    user: { id: "user-1", name: "Example", email: "example@example.com" },
  })));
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

describe("production sidebar", () => {
  it("shows only the seven requested destinations and routes the free plan CTA to Pro", async () => {
    await act(async () => {
      root.render(<Sidebar />);
    });

    const links = Array.from(container.querySelectorAll<HTMLAnchorElement>(".fp-nav-item"));
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/dashboard",
      "/clusters",
      "/checkpoints",
      "/api-keys",
      "/pro",
      "/billing",
      "/settings",
    ]);
    expect(links.find((link) => link.getAttribute("href") === "/pro")?.textContent).toContain("PRO");
    expect(container.querySelector(".fp-pro-upgrade-link")?.getAttribute("href")).toBe("/pro");
    expect(container.querySelector(".fp-pro-plan-line")?.textContent).toContain("Free Core");
    expect(container.querySelector(".fp-pro-card")?.classList.contains("mb-12")).toBe(true);
    expect(container.querySelector(".fp-sidebar-bottom")).toBeNull();
    const workspace = container.querySelector(".fp-workspace-switch");
    expect(workspace?.textContent).toContain("Example's Workspace");
    expect(workspace?.querySelector(".fp-workspace-plan")?.textContent).toBe("Workspace");
    expect(workspace?.textContent).not.toContain("example@example.com");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("creates and switches between workspaces using per-user storage", async () => {
    await act(async () => {
      root.render(<Sidebar />);
    });

    await act(async () => {
      container.querySelector<HTMLButtonElement>(".fp-workspace-switch")?.click();
    });
    await act(async () => {
      Array.from(container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'))
        .find((button) => button.textContent?.includes("Create New Workspace"))
        ?.click();
    });

    const input = container.querySelector<HTMLInputElement>(".fp-workspace-create input");
    expect(input).not.toBeNull();
    const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    valueSetter?.call(input, "Agent Platform");
    await act(async () => {
      input?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      container.querySelector<HTMLFormElement>(".fp-workspace-create")?.requestSubmit();
    });

    expect(container.querySelector(".fp-workspace-switch")?.textContent).toContain("Agent Platform");
    const saved = JSON.parse(window.localStorage.getItem("faultplane:workspaces:v1:user-1") ?? "null") as {
      workspaces: Array<{ id: string; name: string }>;
      activeWorkspaceId: string;
    };
    expect(saved.workspaces.map((workspace) => workspace.name)).toEqual(["Example's Workspace", "Agent Platform"]);
    expect(saved.workspaces.find((workspace) => workspace.id === saved.activeWorkspaceId)?.name).toBe("Agent Platform");

    await act(async () => {
      container.querySelector<HTMLButtonElement>(".fp-workspace-switch")?.click();
    });
    await act(async () => {
      Array.from(container.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'))
        .find((button) => button.textContent?.includes("Example's Workspace"))
        ?.click();
    });

    expect(container.querySelector(".fp-workspace-switch")?.textContent).toContain("Example's Workspace");
    expect(JSON.parse(window.localStorage.getItem("faultplane:workspaces:v1:user-1") ?? "null").activeWorkspaceId).toBe("primary");
  });
});
