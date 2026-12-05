// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PersonalizedControlPlane from "./PersonalizedControlPlane";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let container: HTMLDivElement;
let root: Root;
const writeText = vi.fn();
const generatedKey = "fp_live_0123456789abcdef01234567";

function runtimeKeyRecord() {
  return {
    id: "key-123",
    user_id: "user-123",
    name: "FaultPlane Runtime Key",
    key_prefix: `${generatedKey.slice(0, 14)}...`,
    created_at: "2026-01-01T00:00:00.000Z",
    revoked_at: null,
  };
}

async function renderControlPlane(name = "Example Engineer") {
  await act(async () => {
    root.render(
      <PersonalizedControlPlane
        initialUser={{ id: "user-123", email: "engineer@example.com", name }}
      />,
    );
    await Promise.resolve();
    await Promise.resolve();
  });
}

function clickButton(label: string) {
  const button = Array.from(container.querySelectorAll("button"))
    .find((element) => element.textContent?.includes(label));
  if (!button) throw new Error(`Button not found: ${label}`);
  act(() => button.click());
}

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  writeText.mockResolvedValue(undefined);
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).includes("/api/runtime-api-keys")) {
      if (init?.method === "POST") {
        return Response.json({ key: generatedKey, keyRecord: runtimeKeyRecord(), fallback: false }, { status: 201 });
      }
      return Response.json({ keys: [], fallback: false });
    }
    if (String(input) === "/api/runtime/status") return Response.json({ connected: false, metrics: null });
    return Promise.reject(new Error("Local daemon is offline"));
  }));
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("personalized Control Plane dashboard", () => {
  it("greets the authenticated user and shows the free-tier quickstart", async () => {
    await renderControlPlane();

    expect(container.querySelector("h1")?.textContent).toBe(
      "Hey Example Engineer, welcome to your FaultPlane Control Plane.",
    );
    expect(container.textContent).toContain("FREE TIER · APACHE-2.0");
    expect(container.textContent).toContain("Quickstart: Connect Your First Agent");
    expect(container.textContent).toContain("Active Agent Sessions");
  });

  it("uses live Go daemon metrics and polls the same-origin status bridge every three seconds", async () => {
    const metrics = {
      status: "healthy",
      service: "faultplane",
      uptime_seconds: 45,
      active_sessions: null,
      checkpoints_total: 7,
      failover_ms: null,
      tokens_preserved: null,
      worker_status: null,
      requests: 23,
      workers: 2,
      recoveries: 1,
      latency: 4.2,
      cpu: 2,
      memory: 12,
      updated_at: "2026-12-04T12:00:00.000Z",
    };
    const intervalSpy = vi.spyOn(window, "setInterval");
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === "/api/runtime/status") {
        return Response.json({ connected: true, metrics, events: [], workers: [] });
      }
      if (String(input).includes("/api/runtime-api-keys")) {
        return Response.json({ keys: [], fallback: false });
      }
      return Promise.reject(new Error("unexpected request"));
    }));

    await renderControlPlane();

    expect(container.textContent).toContain("Local Go Daemon Connected (127.0.0.1:8080)");
    expect(container.textContent).toContain("Requests 23");
    expect(container.textContent).toContain("Checkpoints Recorded");
    expect(container.textContent).toContain("7");
    expect(container.textContent).toContain("Active Agent Sessions");
    expect(container.textContent).toContain("Not reported by the Go daemon");
    expect(fetch).toHaveBeenCalledWith("/api/runtime/status", expect.objectContaining({
      cache: "no-store",
      credentials: "same-origin",
      signal: expect.any(AbortSignal),
    }));
    expect(intervalSpy).toHaveBeenCalledWith(expect.any(Function), 3000);
    intervalSpy.mockRestore();
  });

  it("creates a scoped runtime key and uses it in the copyable SDK snippet", async () => {
    await renderControlPlane();
    clickButton("Generate Runtime Key");
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });

    const key = container.querySelector<HTMLElement>(".fp-new-key-reveal code")?.textContent;
    expect(key).toMatch(/^fp_live_[0-9a-f]{24}$/);
    expect(key).toBe(generatedKey);
    expect(container.textContent).toContain(`api_key="${key}"`);

    clickButton("Copy key");
    await act(async () => Promise.resolve());
    expect(writeText).toHaveBeenCalledWith(key);
    expect(container.textContent).toContain("Copied");
  });

  it("offers copyable Python, TypeScript, vLLM, and cURL snippets", async () => {
    await renderControlPlane();

    expect(container.querySelectorAll('[role="tab"]')).toHaveLength(4);
    for (const language of ["TypeScript", "vLLM", "cURL"]) {
      clickButton(language);
      expect(container.textContent).toContain("http://localhost:8080/v1");
    }
    expect(container.textContent).toContain("Authorization: Bearer");
  });

  it("copies the exact daemon setup command and shows feedback", async () => {
    await renderControlPlane();
    clickButton("Copy command");
    await act(async () => Promise.resolve());

    expect(writeText).toHaveBeenCalledWith(
      "git clone https://github.com/devloperdevesh/FaultPlane.git && cd FaultPlane && go run ./cmd/daemon",
    );
    expect(container.textContent).toContain("Copied");
  });

  it("labels the manual check as a local status probe and does not claim failover", async () => {
    await renderControlPlane();
    clickButton("Run Manual Fault Test (Local Run)");
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });

    expect(container.textContent).toContain("Local status probe only");
    expect(container.textContent).toContain("Manual Fault Test (Local Run): daemon offline in");
    expect(container.textContent).not.toContain("tokens lost");
    expect(container.textContent).not.toContain("9.4ms");
  });

  it("opens a local daemon setup dialog from the cluster action", async () => {
    await renderControlPlane();
    clickButton("Connect Local Daemon");

    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain(
      "go run ./cmd/daemon",
    );
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain(
      'base_url="http://localhost:8080/v1"',
    );
  });

  it("opens the contextual Shield Pro modal and calculates node pricing live", async () => {
    await renderControlPlane();
    const kernelSwitch = container.querySelector<HTMLButtonElement>('[role="switch"]');
    act(() => kernelSwitch?.click());

    expect(container.querySelector('[role="dialog"]')?.textContent).toContain(
      "Production safeguards for your runtime",
    );
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain("eBPF/XDP Kernel Guard");
    const slider = container.querySelector<HTMLInputElement>("#fp-upgrade-nodes");
    const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    act(() => {
      valueSetter?.call(slider, "5");
      slider?.dispatchEvent(new Event("input", { bubbles: true }));
      slider?.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain("$444/mo");
    expect(container.querySelector("output")?.textContent).toBe("5");
    expect(container.querySelector<HTMLAnchorElement>(".fp-upgrade-cta")?.getAttribute("href")).toBe("/checkout?plan=shield-pro&nodes=5");

    clickButton("Continue with Free Core");
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });

  it("gates the spend cap and multi-node controls for Free Core users", async () => {
    await renderControlPlane();
    clickButton("Set spend cap");
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain("$/hr Runaway-Token Spend Cap");

    clickButton("Continue with Free Core");
    clickButton("Add Standby GPU Node");
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain("Standby GPU Node");
  });

  it("reports clipboard failures instead of claiming a copy succeeded", async () => {
    writeText.mockRejectedValueOnce(new Error("Clipboard denied"));
    await renderControlPlane();
    clickButton("Copy command");
    await act(async () => Promise.resolve());

    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Clipboard denied");
    expect(container.textContent).not.toContain("Copied");
  });
});
