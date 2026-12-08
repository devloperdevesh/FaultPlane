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
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
    user: { name: "Example", email: "example@example.com" },
  })));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("production sidebar", () => {
  it("shows only the seven requested destinations and routes the free plan CTA to Pro", async () => {
    await act(async () => {
      root.render(<Sidebar />);
      await Promise.resolve();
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
    expect(container.querySelector(".fp-sidebar-bottom")).toBeNull();
    expect(container.querySelector(".fp-workspace-switch")?.textContent).toContain("example@example.com");
  });
});
