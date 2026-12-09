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
  it("keeps Free Core active and presents Shield Pro without pricing or checkout", () => {
    const coreCard = container.querySelector(".fp-billing-core");
    const proCard = container.querySelector(".fp-billing-pro");
    expect(coreCard?.textContent).toContain("ACTIVE · FREE");
    expect(coreCard?.textContent).toContain("1/1 Node");
    expect(coreCard?.textContent).toContain("Apache-2.0");
    expect(coreCard?.textContent).toContain("Core checkpointing");
    expect(proCard?.textContent).toContain("free during YC Winter 2027 beta");
    expect(proCard?.textContent).toContain("eBPF/XDP kernel guard preview");
    expect(container.querySelector(".fp-billing-summary")).toBeNull();
    expect(container.textContent).toContain("free during YC Winter 2027 beta");
    expect(container.textContent).toContain("Request Early Access");
    expect(container.textContent).toContain("No checkout or payment details are required.");
    expect(container.querySelector("input[type='range']")).toBeNull();
    expect(container.querySelector("a[href^='/checkout']")).toBeNull();
    expect(container.textContent).not.toContain("$29");
    expect(container.textContent).not.toContain("/mo");
  });
});
