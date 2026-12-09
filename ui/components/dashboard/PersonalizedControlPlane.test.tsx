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

async function renderControlPlane(name = "Example Engineer", workspaceName?: string) {
  await act(async () => {
    root.render(
      <PersonalizedControlPlane
        initialUser={{ id: "user-123", email: "engineer@example.com", name, workspaceName }}
      />,
    );
    await new Promise((resolve) => window.setTimeout(resolve, 0));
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
        return Response.json({ key: generatedKey, keyRecord: runtimeKeyRecord() }, { status: 201 });
      }
      return Response.json({ keys: [] });
    }
    if (String(input) === "/api/runtime/status") return Response.json({ connected: false, metrics: null });
    if (String(input) === "/api/runtime/simulate") {
      return Response.json({ status: "recovered", simulation: true, latency_ms: 12.5, session_id: "test-session" });
    }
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
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("personalized Control Plane dashboard", () => {
  it("greets the authenticated user and shows unavailable metrics as unknown", async () => {
    await renderControlPlane();

    expect(container.querySelector("h1")?.textContent).toMatch(
      /^Good (morning|afternoon|evening), Example Engineer — your runtime is offline\.$/,
    );
    expect(container.textContent).toContain("Example Engineer's Workspace");
    expect(container.textContent).toContain("No local Go daemon detected.");
    expect(container.textContent).toContain("60-Second Connect");
    expect(container.textContent).toContain("Active Sessions");
    expect(container.textContent).toContain("Active Sessions—");
    expect(container.textContent).toContain("Measured Failover Latency—");
    expect(container.textContent).toContain("Checkpoints Recorded—");
    expect(container.textContent).toContain("Checkpointed Agent-Minutes—");
    expect(container.textContent).toContain("Stream Byte Offset—");
    expect(container.textContent).toContain("Go DaemonOffline");
    expect(container.querySelectorAll(".fp-bento-tile")).toHaveLength(4);
    const commandStrip = container.querySelector(".fp-command-strip");
    expect(commandStrip?.classList.contains("grid-cols-1")).toBe(true);
    expect(commandStrip?.classList.contains("md:grid-cols-2")).toBe(true);
    expect(commandStrip?.children).toHaveLength(2);
    expect(commandStrip?.querySelectorAll(".p-3\\.5")).toHaveLength(2);
    const metricsGrid = container.querySelector(".fp-bento-metrics");
    expect(metricsGrid?.classList.contains("grid-cols-2")).toBe(true);
    expect(metricsGrid?.classList.contains("lg:grid-cols-4")).toBe(true);
    expect(metricsGrid?.classList.contains("gap-3")).toBe(true);
    expect(metricsGrid?.querySelectorAll(".p-4")).toHaveLength(4);
    expect(container.querySelector(".fp-connect-segments")?.classList.contains("grid-cols-3")).toBe(true);
    expect(container.querySelector(".fp-connect-segments")?.classList.contains("gap-1")).toBe(true);
    expect(container.querySelector(".fp-connect-segments")?.children).toHaveLength(3);
    expect(container.querySelector('[role="tabpanel"]')?.textContent).toContain("Generate API Key");
    expect(container.querySelector(".fp-connect-step pre code")?.textContent).toContain("Authorization: Bearer");
    expect(container.querySelector(".fp-connect-key-action .fp-control-primary")?.textContent?.trim()).toBe("Generate Free Key");
    expect(container.querySelector('[role="tabpanel"]')?.textContent).not.toContain("Start Go Daemon");
    expect(container.querySelectorAll(".fp-simulate-crash")).toHaveLength(1);
    expect(container.querySelector(".fp-failover-card header")?.textContent).toContain("Simulate Crash");
    expect(container.querySelector(".fp-simulate-crash")?.getAttribute("title")).toContain("no real worker is terminated");
    expect(container.querySelector(".fp-simulation-label")?.textContent).toBe("SIMULATION");
    expect(container.querySelector(".fp-failover-actions button")).toBeNull();
    expect(container.querySelector(".fp-failover-flow")?.textContent).toContain("Agent");
    expect(container.querySelector(".fp-failover-flow")?.textContent).toContain("Ring Buffer");
    expect(container.querySelector(".fp-failover-flow")?.textContent).toContain("GPU Worker");
  });

  it("cleans up short auth names and shows the active workspace", async () => {
    await renderControlPlane("  xyz  ", "Studio 7");

    expect(container.querySelector("h1")?.textContent).toMatch(
      /^Good (morning|afternoon|evening), Xyz — your runtime is offline\.$/,
    );
    expect(container.textContent).toContain("Studio 7");
  });

  it("keeps the active setup snippet above one free-key action on each connect step", async () => {
    await renderControlPlane();

    const steps = [
      ["1. API Key", "Authorization: Bearer"],
      ["2. Go Daemon", "go run ./cmd/daemon"],
      ["3. SDK Line", "base_url="],
    ];

    for (const [label, snippet] of steps) {
      clickButton(label);
      const panel = container.querySelector('[role="tabpanel"]');
      const snippetText = panel?.querySelector(".fp-connect-step pre code")?.textContent ?? "";
      const snippetElement = panel?.querySelector(".fp-connect-step pre");
      const keyAction = panel?.querySelector(".fp-connect-key-action");
      expect(snippetText).toContain(snippet);
      expect(panel?.querySelectorAll(".fp-connect-key-action .fp-control-primary")).toHaveLength(1);
      expect(panel?.textContent).toContain("Generate Free Key");
      expect(
        snippetElement && keyAction
          ? Boolean(snippetElement.compareDocumentPosition(keyAction) & Node.DOCUMENT_POSITION_FOLLOWING)
          : false,
      ).toBe(true);
    }
  });

  it("uses live Go daemon metrics and polls the same-origin bridge every 1.5 seconds", async () => {
    const metrics = {
      status: "healthy",
      service: "faultplane",
      uptime_seconds: 45,
      active_sessions: 3,
      checkpoints_total: 7,
      failovers_total: 1,
      last_failover_ms: 9.4,
      failover_ms: 9.4,
      stream_byte_offset: 4096,
      tokens_preserved: 100,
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
    const events = [
      {
        type: "checkpoint_recorded",
        timestamp: "2026-12-04T12:00:00.000Z",
        value: 7,
        metadata: { workflow_id: "agent-1", step: "7", source: "agent_sim" },
      },
      {
        type: "recovery_completed",
        timestamp: "2026-12-04T12:00:01.000Z",
        value: 9.4,
        metadata: { workflow_id: "agent-1", source: "agent_sim" },
      },
    ];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === "/api/runtime/status") {
        return Response.json({ connected: true, metrics, events, workers: [] });
      }
      if (String(input).includes("/api/runtime-api-keys")) {
        return Response.json({ keys: [] });
      }
      return Promise.reject(new Error("unexpected request"));
    }));

    await renderControlPlane();

    expect(container.querySelector("h1")?.textContent).toMatch(
      /^Good (morning|afternoon|evening), Example Engineer — your runtime is connected\.$/,
    );
    expect(container.textContent).toContain("Connected");
    expect(container.textContent).toContain("Active Sessions3");
    expect(container.textContent).toContain("Measured Failover Latency9.4ms");
    expect(container.textContent).toContain("Checkpoints Recorded7");
    expect(container.textContent).toContain("Checkpointed Agent-Minutes0.01667 min");
    expect(container.textContent).toContain("Stream Byte Offset4,096 B");
    expect(container.textContent).toContain("Checkpoint recorded");
    expect(container.textContent).toContain("Recovery completed");
    expect(container.textContent).toContain("Agent simulator");
    expect(fetch).toHaveBeenCalledWith("/api/runtime/status", expect.objectContaining({
      cache: "no-store",
      credentials: "same-origin",
      signal: expect.any(AbortSignal),
    }));
    expect(intervalSpy).toHaveBeenCalledWith(expect.any(Function), 1500);
    intervalSpy.mockRestore();
  });

  it("surfaces status request errors without inventing metric values", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === "/api/runtime/status") throw new Error("Runtime status request failed: 503");
      if (String(input).includes("/api/runtime-api-keys")) return Response.json({ keys: [] });
      return Response.json({});
    }));

    await renderControlPlane();

    expect(container.textContent).toContain("Unable to refresh runtime telemetry: Runtime status request failed: 503");
    expect(container.textContent).toContain("Active Sessions—");
    expect(container.textContent).toContain("Checkpoints Recorded—");
  });

  it("creates a scoped runtime key and uses it in the copyable SDK snippet", async () => {
    await renderControlPlane();
    clickButton("Generate Free Key");
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });

    const key = container.querySelector<HTMLElement>(".fp-new-key-reveal code")?.textContent;
    expect(key).toMatch(/^fp_live_[0-9a-f]{24}$/);
    expect(key).toBe(generatedKey);

    clickButton("Copy key");
    await act(async () => Promise.resolve());
    expect(writeText).toHaveBeenCalledWith(key);
    expect(container.textContent).toContain("Copied");

    clickButton("3. SDK Line");
    expect(container.textContent).toContain(`api_key="${key}"`);
    clickButton("OpenAI Python");
    const integrationSnippet = container.querySelector(".fp-stack-example pre code")?.textContent ?? "";
    expect(integrationSnippet).toContain(`api_key="${key}"`);
    clickButton("Copy example");
    await act(async () => Promise.resolve());
    expect(writeText).toHaveBeenLastCalledWith(integrationSnippet);
  });

  it("offers copyable Python, TypeScript, vLLM, and cURL snippets", async () => {
    await renderControlPlane();

    clickButton("3. SDK Line");
    expect(container.querySelectorAll(".fp-sdk-tabs [role='tab']")).toHaveLength(4);
    for (const language of ["TypeScript", "vLLM", "cURL"]) {
      clickButton(language);
      expect(container.textContent).toContain("http://localhost:9090/v1");
    }
    expect(container.textContent).toContain("Authorization: Bearer");
  });

  it("provides complete framework-specific install and request examples", async () => {
    await renderControlPlane();

    const expectedSnippets: Record<string, string[]> = {
      "OpenAI Python": ["from openai import OpenAI", "chat.completions.create"],
      LangGraph: ["from langgraph.graph import", "graph.invoke"],
      CrewAI: ["from crewai import", "kickoff()"],
      vLLM: ["meta-llama/Llama-3.1-8B-Instruct", "chat.completions.create"],
      Anthropic: ["from anthropic import Anthropic", "messages.create"],
      cURL: ["curl.exe", "/v1/chat/completions", "Authorization: Bearer"],
    };

    for (const [framework, requiredParts] of Object.entries(expectedSnippets)) {
      clickButton(framework);
      const snippet = container.querySelector(".fp-stack-example pre code")?.textContent ?? "";
      expect(snippet).toContain("fp_live_<generate-a-key>");
      expect(container.querySelector(".fp-stack-example>header code")?.textContent).toBeTruthy();
      for (const part of requiredParts) expect(snippet).toContain(part);
      expect(container.textContent).toContain("compatible inference API");
    }
  });

  it("copies the exact daemon setup command and shows feedback", async () => {
    await renderControlPlane();
    clickButton("2. Go Daemon");
    clickButton("Copy command");
    await act(async () => Promise.resolve());

    expect(writeText).toHaveBeenCalledWith(
      "go run ./cmd/daemon",
    );
    expect(container.textContent).toContain("Copied");
  });

  it("offers one-click daemon and simulator command copies", async () => {
    await renderControlPlane();

    clickButton("Copy daemon command");
    await act(async () => Promise.resolve());
    clickButton("Copy simulator command");
    await act(async () => Promise.resolve());

    expect(writeText).toHaveBeenNthCalledWith(1, "go run ./cmd/daemon");
    expect(writeText).toHaveBeenNthCalledWith(2, "go run ./data-plane/agent_sim");
    expect(container.textContent).toContain("Copied");
  });

  it("triggers a live daemon failover and displays its measured latency", async () => {
    await renderControlPlane();
    clickButton("Simulate Crash");
    expect(container.textContent).toContain("Simulating…");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(container.textContent).toContain("Simulated worker transition recorded");
    expect(container.textContent).toContain("12.5 ms");
    expect(container.textContent).toContain("Recovery, in motion.");
  });

  it("reports clipboard failures instead of claiming a copy succeeded", async () => {
    writeText.mockRejectedValueOnce(new Error("Clipboard denied"));
    await renderControlPlane();
    clickButton("2. Go Daemon");
    clickButton("Copy command");
    await act(async () => Promise.resolve());

    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Clipboard denied");
    expect(container.textContent).not.toContain("Copied");
  });
});
