// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ShieldProEarlyAccessButton from "./ShieldProEarlyAccessButton";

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

describe("ShieldProEarlyAccessButton", () => {
  it("confirms only a request accepted by the server", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({
      request: { id: "request-1" },
    }, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    await act(async () => {
      root.render(<ShieldProEarlyAccessButton />);
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/shield-pro-requests", expect.objectContaining({
      method: "POST",
      credentials: "same-origin",
      body: JSON.stringify({ nodes: 1 }),
    }));
    expect(container.querySelector('[role="status"]')?.textContent).toContain("Your request is recorded");
  });

  it("surfaces authentication failures instead of showing a false confirmation", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "Unauthorized" }, { status: 401 })));
    await act(async () => {
      root.render(<ShieldProEarlyAccessButton />);
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
    });

    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Sign in to request");
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it("does not confirm malformed successful responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "Request was not recorded." }, { status: 201 })));
    await act(async () => {
      root.render(<ShieldProEarlyAccessButton />);
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
    });

    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Request was not recorded.");
    expect(container.querySelector('[role="status"]')).toBeNull();
  });
});
