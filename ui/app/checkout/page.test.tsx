// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CheckoutPage from "./page";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  window.localStorage.clear();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("Shield Pro request checkout", () => {
  it("submits a server-backed request and never creates a local demo entitlement", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({
      request: { id: "request-1" },
    }, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    await act(async () => {
      root.render(<CheckoutPage />);
      await Promise.resolve();
    });

    const submit = Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent?.includes("Submit Shield™ Pro request"));
    await act(async () => {
      submit?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/shield-pro-requests", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ nodes: 1 }),
    }));
    expect(container.textContent).toContain("Your Shield™ Pro request was recorded for review");
    expect(container.textContent).toContain("No payment has been taken");
    expect(window.localStorage.getItem("fp-demo-pro-entitlement")).toBeNull();
  });
});
