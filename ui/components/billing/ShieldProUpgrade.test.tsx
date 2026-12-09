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

describe("Free Core billing", () => {
  it("shows the active subscription, cycle usage meters, and a link to Shield Pro", () => {
    expect(container.textContent).toContain("FaultPlane Free Core");
    expect(container.textContent).toContain("$0/mo");
    expect(container.textContent).toContain("Active");
    expect(container.textContent).toContain("1 / 1");
    expect(container.textContent).toContain("Local Node Used");
    expect(container.textContent).toContain("Agent-Minutes Used");
    expect(container.textContent).toContain("0 / 10,000 Free Quota");
    expect(container.textContent).toContain("Free Forever");
    expect(container.querySelectorAll("[role='progressbar']")).toHaveLength(2);
    expect(container.querySelector("[role='progressbar'][aria-valuenow='1'][aria-valuemax='1']")).not.toBeNull();
    expect(container.querySelector("[role='progressbar'][aria-valuenow='0'][aria-valuemax='10000']")).not.toBeNull();
    expect(container.querySelector("a[href='/pro']")?.textContent).toContain("Explore Shield™ Pro");
    expect(container.querySelector(".fp-billing-pro")).toBeNull();
    expect(container.querySelector(".fp-early-access-button")).toBeNull();
    expect(container.querySelector("input[type='range']")).toBeNull();
    expect(container.querySelector("a[href^='/checkout']")).toBeNull();
  });
});
