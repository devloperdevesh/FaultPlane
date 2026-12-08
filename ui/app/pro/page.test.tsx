// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import ProPage from "./page";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<ProPage />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Shield Pro plan comparison", () => {
  it("calculates a 1–50 node quote and routes to the request flow", () => {
    const slider = container.querySelector<HTMLInputElement>("#fp-pro-nodes");
    const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    act(() => {
      valueSetter?.call(slider, "50");
      slider?.dispatchEvent(new Event("input", { bubbles: true }));
      slider?.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(container.textContent).toContain("$1,749/mo");
    expect(slider?.min).toBe("1");
    expect(slider?.max).toBe("50");
    expect(container.querySelector<HTMLAnchorElement>(".fp-plan-cta")?.getAttribute("href")).toBe(
      "/checkout?plan=shield-pro&nodes=50",
    );
    expect(container.textContent).toContain("Free Core");
    expect(container.textContent).toContain("Hard $/hr Runaway-Token Spend Caps");
    expect(container.textContent).toContain("GPU plans from $328/mo");
    expect(container.textContent).toContain("Team-reviewed Shield™ Pro requests");
    expect(container.textContent).not.toContain("Request flow; no payment is processed here");
    expect(container.textContent).not.toContain("No charge or license activation occurs on this page.");
  });
});
