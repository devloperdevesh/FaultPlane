// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import ShieldProUpgrade from "./ShieldProUpgrade";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<ShieldProUpgrade />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Shield Pro billing", () => {
  it("calculates node pricing and sends the selected configuration to checkout preview", () => {
    const slider = container.querySelector<HTMLInputElement>("#fp-billing-nodes");
    const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;

    act(() => {
      valueSetter?.call(slider, "3");
      slider?.dispatchEvent(new Event("input", { bubbles: true }));
      slider?.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(container.textContent).toContain("$386/mo");
    expect(container.textContent).toContain("$299/mo base + $29/node · 3 nodes");
    expect(container.querySelector<HTMLAnchorElement>(".fp-upgrade-cta")?.getAttribute("href")).toBe(
      "/checkout?plan=shield-pro&nodes=3",
    );
    expect(container.textContent).toContain("GPU plans from $328/mo");
    expect(container.textContent).not.toContain("No payment is processed");
    expect(slider?.max).toBe("50");
  });
});
