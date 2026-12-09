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
  it("calculates transparent node and agent-minute pricing with modeled retry savings", () => {
    const nodeSlider = container.querySelector<HTMLInputElement>("#fp-pro-nodes");
    const minuteSlider = container.querySelector<HTMLInputElement>("#fp-pro-agent-minutes");
    const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    act(() => {
      valueSetter?.call(nodeSlider, "50");
      nodeSlider?.dispatchEvent(new Event("input", { bubbles: true }));
      nodeSlider?.dispatchEvent(new Event("change", { bubbles: true }));
      valueSetter?.call(minuteSlider, "10000");
      minuteSlider?.dispatchEvent(new Event("input", { bubbles: true }));
      minuteSlider?.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(container.textContent).toContain("$1,749/mo");
    expect(container.textContent).toContain("$5,247–$8,745");
    expect(nodeSlider?.min).toBe("1");
    expect(nodeSlider?.max).toBe("50");
    expect(minuteSlider?.min).toBe("10000");
    expect(minuteSlider?.max).toBe("1000000");
    expect(container.querySelector(".fp-early-access-button")?.textContent).toBe("Request Early Access");
    expect(container.textContent).toContain("$0/mo");
    expect(container.textContent).toContain("$0.004 per extra agent-minute");
    expect(container.textContent).toContain("Free Core");
    expect(container.textContent).toContain("10,000 checkpointed agent-minutes/mo included");
    expect(container.textContent).toContain("Illustrative 3×–5× retry-savings model");
  });
});
