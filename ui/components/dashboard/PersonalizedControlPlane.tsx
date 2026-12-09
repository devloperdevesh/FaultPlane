"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Check,
  Clock3,
  Copy,
  Database,
  Server,
  Zap,
} from "lucide-react";
import RuntimeApiKeyManager from "@/components/api-keys/RuntimeApiKeyManager";
import { announceLiveActivity } from "@/components/LiveActivityIsland";
import LiveTelemetryChart from "@/components/dashboard/LiveTelemetryChart";
import { useRuntimeStatus } from "@/lib/useRuntimeStatus";
import type { RuntimeEvent } from "@/lib/runtimeStatus";
import OnboardingFlow from "@/components/OnboardingFlow";
import {
  workspaceChangeEvent,
  workspaceStorageKey,
  type WorkspaceChange,
} from "@/lib/workspacePreference";

type AuthenticatedProfile = { id: string; email: string; name: string; workspaceName?: string };
type SdkTab = "Python · OpenAI" | "TypeScript" | "vLLM" | "cURL";
type ConnectStep = 0 | 1 | 2;
type SimulationState = "idle" | "running" | "complete";

const SDK_TABS: SdkTab[] = ["Python · OpenAI", "TypeScript", "vLLM", "cURL"];
const CONNECT_STEPS = ["1. API Key", "2. Go Daemon", "3. SDK Line"] as const;
const DAEMON_COMMAND = "go run ./cmd/daemon";
const SIMULATOR_COMMAND = "go run ./data-plane/agent_sim";
const DAEMON_BASE_URL = 'base_url="http://localhost:9090/v1"';
const STACK_FRAMEWORKS = ["OpenAI Python", "LangGraph", "CrewAI", "vLLM", "Anthropic", "cURL"] as const;
type StackFramework = typeof STACK_FRAMEWORKS[number];
type StackIntegration = {
  summary: string;
  install: string;
  endpoint: string;
  snippet: (apiKey: string) => string;
};

const STACK_INTEGRATIONS: Record<StackFramework, StackIntegration> = {
  "OpenAI Python": {
    summary: "Send a chat completion through the OpenAI Python SDK.",
    install: "python -m pip install openai",
    endpoint: "OpenAI-compatible · /v1/chat/completions",
    snippet: (apiKey) => `from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:9090/v1",
    api_key="${apiKey}",
)
response = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "Hello from FaultPlane"}],
)
print(response.choices[0].message.content)`,
  },
  LangGraph: {
    summary: "Run a LangGraph state machine with an OpenAI-compatible chat model.",
    install: "python -m pip install langgraph langchain-openai",
    endpoint: "OpenAI-compatible · /v1/chat/completions",
    snippet: (apiKey) => `from langchain_openai import ChatOpenAI
from langgraph.graph import END, START, MessagesState, StateGraph

model = ChatOpenAI(
    model="gpt-4o-mini",
    base_url="http://localhost:9090/v1",
    api_key="${apiKey}",
)

def respond(state: MessagesState):
    return {"messages": [model.invoke(state["messages"])]}

builder = StateGraph(MessagesState)
builder.add_node("model", respond)
builder.add_edge(START, "model")
builder.add_edge("model", END)
graph = builder.compile()
result = graph.invoke({"messages": [{"role": "user", "content": "Hello from FaultPlane"}]})
print(result["messages"][-1].content)`,
  },
  CrewAI: {
    summary: "Run a CrewAI agent using its OpenAI-compatible provider adapter.",
    install: "python -m pip install crewai",
    endpoint: "OpenAI-compatible · /v1/chat/completions",
    snippet: (apiKey) => `from crewai import Agent, Crew, LLM, Process, Task

model = LLM(
    model="openai/gpt-4o-mini",
    base_url="http://localhost:9090/v1",
    api_key="${apiKey}",
)
agent = Agent(
    role="Assistant",
    goal="Answer the user's question clearly",
    backstory="A concise AI assistant.",
    llm=model,
    verbose=False,
)
task = Task(
    description="Say hello and explain that you are connected through FaultPlane.",
    expected_output="A short greeting.",
    agent=agent,
)
result = Crew(agents=[agent], tasks=[task], process=Process.sequential).kickoff()
print(result)`,
  },
  vLLM: {
    summary: "Call a vLLM server through its OpenAI-compatible API endpoint.",
    install: "python -m pip install openai",
    endpoint: "OpenAI-compatible · /v1/chat/completions",
    snippet: (apiKey) => `from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:9090/v1",
    api_key="${apiKey}",
)
response = client.chat.completions.create(
    model="meta-llama/Llama-3.1-8B-Instruct",
    messages=[{"role": "user", "content": "Hello from FaultPlane"}],
)
print(response.choices[0].message.content)`,
  },
  Anthropic: {
    summary: "Send a Messages API request with the official Anthropic Python SDK.",
    install: "python -m pip install anthropic",
    endpoint: "Anthropic-compatible · /v1/messages",
    snippet: (apiKey) => `from anthropic import Anthropic

client = Anthropic(
    base_url="http://localhost:9090",
    api_key="${apiKey}",
)
message = client.messages.create(
    model="claude-3-5-haiku-latest",
    max_tokens=128,
    messages=[{"role": "user", "content": "Hello from FaultPlane"}],
)
print(message.content[0].text)`,
  },
  cURL: {
    summary: "Send a raw chat-completions request from Windows PowerShell.",
    install: "Built into Windows",
    endpoint: "OpenAI-compatible · /v1/chat/completions",
    snippet: (apiKey) => `curl.exe --request POST http://localhost:9090/v1/chat/completions --header "Authorization: Bearer ${apiKey}" --header "Content-Type: application/json" --data-raw '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"Hello from FaultPlane"}]}'`,
  },
};

function getDisplayName(user: AuthenticatedProfile) {
  const rawName = user.name || user.email.split("@")[0] || "Builder";
  const cleanName = rawName.replace(/\s+/g, " ").trim() || "Builder";
  return `${cleanName[0].toLocaleUpperCase()}${cleanName.slice(1)}`;
}

function getTimeGreeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatRuntimeEventTime(timestamp: string) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
}

function getCheckpointedAgentMinutes(events: RuntimeEvent[] | null): number | null {
  if (events === null) return null;

  const activeRuns = new Map<string, { startedAt: number; lastCheckpointAt: number }>();
  let elapsedMilliseconds = 0;
  const addRunDuration = (run: { startedAt: number; lastCheckpointAt: number }, endedAt: number) => {
    elapsedMilliseconds += Math.max(0, endedAt - run.startedAt);
  };

  for (const event of events) {
    if (
      (event.type !== "checkpoint_recorded" && event.type !== "recovery_completed")
      || event.metadata?.source !== "agent_sim"
    ) continue;
    const workflowId = event.metadata.workflow_id;
    const timestamp = new Date(event.timestamp).getTime();
    if (!workflowId || !Number.isFinite(timestamp)) continue;

    if (event.type === "checkpoint_recorded") {
      const step = Number(event.metadata.step);
      const previous = activeRuns.get(workflowId);
      if (step === 1 && previous) {
        addRunDuration(previous, previous.lastCheckpointAt);
        activeRuns.delete(workflowId);
      }
      const run = activeRuns.get(workflowId) ?? { startedAt: timestamp, lastCheckpointAt: timestamp };
      run.lastCheckpointAt = Math.max(run.lastCheckpointAt, timestamp);
      activeRuns.set(workflowId, run);
    } else {
      const run = activeRuns.get(workflowId);
      if (run) {
        addRunDuration(run, timestamp);
        activeRuns.delete(workflowId);
      }
    }
  }

  for (const run of activeRuns.values()) addRunDuration(run, run.lastCheckpointAt);
  return elapsedMilliseconds / 60_000;
}

function formatAgentMinutes(minutes: number | null): string {
  return minutes === null ? "—" : `${minutes.toFixed(5)} min`;
}

function CopyButton({
  value,
  label,
  onCopy,
}: {
  value: string;
  label: string;
  onCopy: (value: string) => Promise<void>;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");

  async function copy() {
    try {
      await onCopy(value);
      setCopied(true);
      setCopyError("");
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      setCopied(false);
      setCopyError(error instanceof Error ? error.message : "Unable to copy to clipboard.");
    }
  }

  return (
    <>
      <button className="fp-control-copy" type="button" onClick={() => void copy()}>
        {copied ? <Check size={14} /> : <Copy size={14} />}
        {copied ? "Copied" : label}
      </button>
      {copyError && <span className="fp-control-error" role="alert">{copyError}</span>}
    </>
  );
}

export default function PersonalizedControlPlane({
  initialUser,
}: {
  initialUser: AuthenticatedProfile;
}) {
  const displayName = getDisplayName(initialUser);
  const [workspaceName, setWorkspaceName] = useState(
    initialUser.workspaceName?.trim() || `${displayName}'s Workspace`,
  );
  const [workspaceError, setWorkspaceError] = useState("");
  const [timeGreeting, setTimeGreeting] = useState("Good day");
  const { status, checking, error: statusError } = useRuntimeStatus();
  const [runtimeKey, setRuntimeKey] = useState("");
  const [copyError, setCopyError] = useState("");
  const [activeConnectStep, setActiveConnectStep] = useState<ConnectStep>(0);
  const [activeSdkTab, setActiveSdkTab] = useState<SdkTab>("Python · OpenAI");
  const [activeFramework, setActiveFramework] = useState<StackFramework>("OpenAI Python");
  const [simulationState, setSimulationState] = useState<SimulationState>("idle");
  const [simulationLatencyMs, setSimulationLatencyMs] = useState<number | null>(null);
  const [simulationError, setSimulationError] = useState("");
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const simulationTimer = useRef<number | null>(null);
  const metrics = status.connected ? status.metrics : null;
  const apiKeyForSnippets = runtimeKey || "fp_live_<generate-a-key>";
  const activeIntegration = STACK_INTEGRATIONS[activeFramework];

  const sdkSnippets: Record<SdkTab, string> = {
    "Python · OpenAI": `client = OpenAI(base_url="http://localhost:9090/v1", api_key="${apiKeyForSnippets}")`,
    TypeScript: `const client = new OpenAI({ baseURL: "http://localhost:9090/v1", apiKey: "${apiKeyForSnippets}" });`,
    vLLM: `client = OpenAI(base_url="http://localhost:9090/v1", api_key="${apiKeyForSnippets}")`,
    "cURL": `curl http://localhost:9090/v1/chat/completions -H "Authorization: Bearer ${apiKeyForSnippets}" -H "Content-Type: application/json" -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"Hello"}]}'`,
  };
  const activeSdkSnippet = sdkSnippets[activeSdkTab];
  const activeStackSnippet = activeIntegration.snippet(apiKeyForSnippets);
  const activeSessions = metrics ? metrics.active_sessions?.toLocaleString() ?? "—" : "—";
  const measuredFailoverLatency = metrics?.last_failover_ms == null
    ? "—"
    : `${metrics.last_failover_ms.toFixed(1)}ms`;
  const checkpoints = metrics ? metrics.checkpoints_total.toLocaleString() : "—";
  const checkpointedAgentMinutes = status.connected
    ? formatAgentMinutes(getCheckpointedAgentMinutes(status.events))
    : "—";
  const streamByteOffset = metrics?.stream_byte_offset == null
    ? "—"
    : `${metrics.stream_byte_offset.toLocaleString("en-US")} B`;
  const daemonStatus = checking ? "Checking…" : status.connected ? "Connected" : "Offline";
  const runtimeEvents = (status.connected ? status.events ?? [] : [])
    .filter((event) => event.type === "checkpoint_recorded"
      || event.type === "recovery_completed"
      || event.type === "failover_simulation_completed")
    .slice(-5)
    .reverse();

  useEffect(() => {
    const greetingTimer = window.setTimeout(
      () => setTimeGreeting(getTimeGreeting(new Date().getHours())),
      0,
    );
    const onboardingTimer = window.setTimeout(() => {
      if (!window.localStorage.getItem(`faultplane:onboarding-complete:${initialUser.id}`)) {
        setOnboardingOpen(true);
      }
    }, 350);
    return () => {
      window.clearTimeout(greetingTimer);
      window.clearTimeout(onboardingTimer);
      if (simulationTimer.current !== null) window.clearTimeout(simulationTimer.current);
    };
  }, [initialUser.id]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(workspaceStorageKey(initialUser.id));
      if (saved !== null) {
        const parsed: unknown = JSON.parse(saved);
        if (!parsed || typeof parsed !== "object" || !("workspaces" in parsed) || !("activeWorkspaceId" in parsed)) {
          throw new Error("Saved workspace data is invalid.");
        }
        const state = parsed as { workspaces: unknown; activeWorkspaceId: unknown };
        if (!Array.isArray(state.workspaces) || typeof state.activeWorkspaceId !== "string") {
          throw new Error("Saved workspace data is invalid.");
        }
        const active = state.workspaces.find((workspace) =>
          workspace !== null
          && typeof workspace === "object"
          && "id" in workspace
          && workspace.id === state.activeWorkspaceId
          && "name" in workspace
          && typeof workspace.name === "string",
        );
        if (active && typeof active.name === "string") setWorkspaceName(active.name);
      }
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : "Could not load the active workspace.");
    }

    const onWorkspaceChange = (event: Event) => {
      const { userId, workspace } = (event as CustomEvent<WorkspaceChange>).detail;
      if (userId === initialUser.id) {
        setWorkspaceName(workspace.name);
        setWorkspaceError("");
      }
    };
    window.addEventListener(workspaceChangeEvent, onWorkspaceChange);
    return () => window.removeEventListener(workspaceChangeEvent, onWorkspaceChange);
  }, [initialUser.id]);

  async function runFailoverSimulation() {
    if (simulationState === "running") return;
    setSimulationState("running");
    setSimulationError("");
    try {
      const response = await fetch("/api/runtime/simulate", {
        method: "POST",
        cache: "no-store",
        credentials: "same-origin",
      });
      const result = await response.json() as {
        status?: string;
        simulation?: boolean;
        latency_ms?: number;
        error?: string;
      };
      if (!response.ok) throw new Error(result.error || "The live failover could not be executed.");
      if (result.status !== "recovered" || result.simulation !== true) {
        throw new Error("The daemon did not confirm a simulated worker state transition.");
      }
      setSimulationState("complete");
      setSimulationLatencyMs(typeof result.latency_ms === "number" ? result.latency_ms : null);
      announceLiveActivity(
        typeof result.latency_ms === "number"
          ? `✓ Worker transition recorded in ${result.latency_ms.toFixed(1)} ms`
          : "✓ Worker transition recorded",
      );
    } catch (error) {
      setSimulationState("idle");
      setSimulationLatencyMs(null);
      const message = error instanceof Error ? error.message : "Live daemon failover is unavailable";
      setSimulationError(message);
      announceLiveActivity(message);
    }
  }

  async function copyText(value: string) {
    if (!navigator.clipboard?.writeText) {
      const error = "Clipboard access is unavailable in this browser.";
      setCopyError(error);
      throw new Error(error);
    }
    await navigator.clipboard.writeText(value);
    setCopyError("");
    announceLiveActivity("✓ Copied");
  }

  return (
    <>
    {onboardingOpen && (
      <OnboardingFlow
        userId={initialUser.id}
        onComplete={() => setOnboardingOpen(false)}
      />
    )}
    <section className="fp-control-plane fp-bento-dashboard" aria-labelledby="fp-control-plane-title">
      <header className="fp-bento-greeting">
        <div>
          <h1 id="fp-control-plane-title">
            {timeGreeting}, {displayName} — {checking ? "checking your runtime." : status.connected ? "your runtime is connected." : "your runtime is offline."}
          </h1>
          <p>{workspaceName}</p>
        </div>
      </header>

      <aside className="fp-bento-value-banner" aria-live="polite">
        <strong>{status.connected ? "Live daemon telemetry" : "Local daemon status"}</strong>
        <span>
          {statusError
            ? `Unable to refresh runtime telemetry: ${statusError}`
            : checking
              ? "Checking the local Go daemon for live telemetry."
              : status.connected
                ? `Connected to ${metrics?.service ?? "the local daemon"}; telemetry refreshes every 1.5 seconds.`
                : "No local Go daemon detected. Start it to view live runtime data."}
        </span>
      </aside>

      <section className="fp-command-strip grid grid-cols-1 gap-3 md:grid-cols-2" aria-label="Local runtime commands">
        <div className="fp-command-item p-3.5">
          <div>
            <span>START DAEMON</span>
            <code>{DAEMON_COMMAND}</code>
          </div>
          <CopyButton value={DAEMON_COMMAND} onCopy={copyText} label="Copy daemon command" />
        </div>
        <div className="fp-command-item p-3.5">
          <div>
            <span>RUN AGENT SIMULATOR</span>
            <code>{SIMULATOR_COMMAND}</code>
          </div>
          <CopyButton value={SIMULATOR_COMMAND} onCopy={copyText} label="Copy simulator command" />
        </div>
      </section>

      <section className="fp-bento-metrics grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Live runtime metrics">
        <article className="fp-bento-tile p-4">
          <span className="fp-bento-tile-icon blue"><Activity size={18} /></span>
          <span className="fp-bento-tile-label">Active Sessions</span>
          <strong className="tabular-nums">{activeSessions}</strong>
        </article>
        <article className="fp-bento-tile p-4">
          <span className="fp-bento-tile-icon green"><Clock3 size={18} /></span>
          <span className="fp-bento-tile-label">Measured Failover Latency</span>
          <strong className="tabular-nums">{measuredFailoverLatency}</strong>
        </article>
        <article className="fp-bento-tile p-4">
          <span className="fp-bento-tile-icon purple"><Database size={18} /></span>
          <span className="fp-bento-tile-label">Checkpoints Recorded</span>
          <strong className="tabular-nums">{checkpoints}</strong>
        </article>
        <article className="fp-bento-tile fp-bento-daemon-tile p-4">
          <span className={`fp-magsafe-ring${status.connected ? " is-connected" : ""}`}>
            <Server size={18} />
          </span>
          <span className="fp-bento-tile-label">Go Daemon</span>
          <strong className={status.connected ? "is-connected" : ""}>{daemonStatus}</strong>
        </article>
      </section>

      {copyError && <p className="fp-control-error" role="alert">{copyError}</p>}
      {workspaceError && <p className="fp-control-error" role="alert">{workspaceError}</p>}

      <aside className="fp-bento-value-banner" aria-label="Checkpointed runtime usage">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <strong>Checkpointed Agent-Minutes</strong>
            <span><b className="tabular-nums">{checkpointedAgentMinutes}</b> measured from agent simulator checkpoint/recovery event timestamps.</span>
          </div>
          <div>
            <strong>Stream Byte Offset</strong>
            <span><b className="tabular-nums">{streamByteOffset}</b> reported by the local daemon.</span>
          </div>
        </div>
      </aside>

      <section className="fp-bento-grid">
        <LiveTelemetryChart status={status} checking={checking} />
        <article className="fp-bento-card fp-bento-event-card" aria-label="Live daemon event stream">
          <header className="fp-bento-card-heading">
            <div>
              <span className="fp-bento-eyebrow">DAEMON EVENTS</span>
              <h2>Live Event Stream</h2>
            </div>
            {status.connected && <span className="fp-event-live"><i /> LIVE</span>}
          </header>
          {runtimeEvents.length > 0 ? (
            <ol className="fp-runtime-event-list">
              {runtimeEvents.map((event, index) => {
                const isCheckpoint = event.type === "checkpoint_recorded";
                const description = [
                  event.metadata?.workflow_id ? `Workflow ${event.metadata.workflow_id}` : "",
                  event.metadata?.step ? `Step ${event.metadata.step}` : "",
                  !isCheckpoint && typeof event.value === "number" ? `${event.value.toFixed(1)}ms` : "",
                  event.metadata?.source === "agent_sim" ? "Agent simulator" : "",
                ].filter(Boolean).join(" · ");
                return (
                  <li key={`${event.timestamp}-${event.type}-${index}`}>
                    <span className={`fp-runtime-event-icon${isCheckpoint ? " is-checkpoint" : " is-recovery"}`}>
                      {isCheckpoint ? <Database size={14} /> : <Zap size={14} />}
                    </span>
                    <div>
                      <strong>
                        {isCheckpoint
                          ? "Checkpoint recorded"
                          : event.type === "failover_simulation_completed"
                            ? "Failover simulation completed"
                            : "Recovery completed"}
                      </strong>
                      {description && <span>{description}</span>}
                    </div>
                    <time dateTime={event.timestamp}>{formatRuntimeEventTime(event.timestamp)}</time>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="fp-runtime-event-empty">
              {status.connected ? "Waiting for checkpoint or recovery activity." : "Start the daemon to stream runtime events."}
            </p>
          )}
        </article>

        <article className="fp-bento-card fp-failover-card">
          <header className="fp-bento-card-heading">
            <div>
              <span className="fp-bento-eyebrow">SIMULATED FAILOVER</span>
              <h2>Recovery, in motion.</h2>
            </div>
            <div className="fp-failover-header-actions">
              <span className="fp-simulation-label">SIMULATION</span>
              <button
                type="button"
                className="fp-control-primary fp-simulate-crash"
                onClick={runFailoverSimulation}
                disabled={simulationState === "running"}
                title="Runs a simulated transition; no real worker is terminated."
              >
                {simulationState === "running" ? "Simulating…" : "⚡ Simulate Crash"}
              </button>
            </div>
          </header>
          <div className={`fp-failover-flow is-${simulationState}`} aria-label="Worker failure and recovery transition">
            <div className="fp-flow-node">
              <span className="fp-flow-node-icon"><Activity size={19} /></span>
              <strong>Agent</strong>
            </div>
            <div className="fp-flow-link" aria-hidden="true"><i /></div>
            <div className="fp-flow-node">
              <span className="fp-flow-node-icon"><Database size={19} /></span>
              <strong>Ring Buffer</strong>
            </div>
            <div className="fp-flow-link" aria-hidden="true"><i /></div>
            <div className="fp-flow-node">
              <span className="fp-flow-node-icon"><Server size={19} /></span>
              <strong>GPU Worker</strong>
            </div>
          </div>
          <div className="fp-failover-actions">
            {simulationState === "complete" && (
              <span className="fp-simulation-result" role="status">
                <Check size={14} />
                {simulationLatencyMs === null
                  ? "Simulated worker transition recorded"
                  : `Simulated worker transition recorded in ${simulationLatencyMs.toFixed(1)} ms`}
              </span>
            )}
            {simulationError && <p className="fp-control-error" role="alert">{simulationError}</p>}
          </div>
        </article>

        <article className="fp-bento-card fp-connect-card">
          <header className="fp-bento-card-heading">
            <div>
              <span className="fp-bento-eyebrow">QUICKSTART</span>
              <h2>60-Second Connect</h2>
            </div>
          </header>
          <div className="fp-connect-segments grid grid-cols-3 gap-1" role="tablist" aria-label="Connect steps" data-active-step={activeConnectStep}>
            {CONNECT_STEPS.map((step, index) => (
              <button
                type="button"
                role="tab"
                id={`fp-connect-tab-${index}`}
                aria-selected={activeConnectStep === index}
                aria-controls="fp-connect-panel"
                className={activeConnectStep === index ? "is-active" : ""}
                key={step}
                onClick={() => setActiveConnectStep(index as ConnectStep)}
              >
                {step}
              </button>
            ))}
          </div>
          <div
            className="fp-connect-panel"
            id="fp-connect-panel"
            role="tabpanel"
            aria-labelledby={`fp-connect-tab-${activeConnectStep}`}
          >
            {activeConnectStep === 0 && (
              <div className="fp-connect-step">
                <h3>Generate API Key</h3>
                <pre><code>{"Authorization: Bearer fp_live_<generate-a-key>"}</code></pre>
              </div>
            )}
            {activeConnectStep === 1 && (
              <div className="fp-connect-step">
                <h3>Start Go Daemon</h3>
                <pre><code>{DAEMON_COMMAND}</code></pre>
                <div className="fp-quickstart-actions">
                  <CopyButton value={DAEMON_COMMAND} onCopy={copyText} label="Copy command" />
                </div>
              </div>
            )}
            {activeConnectStep === 2 && (
              <div className="fp-connect-step">
                <h3>Drop in one SDK line</h3>
                <div className="fp-sdk-tabs" role="tablist" aria-label="SDK language">
                  {SDK_TABS.map((tab) => (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeSdkTab === tab}
                      className={activeSdkTab === tab ? "is-active" : ""}
                      key={tab}
                      onClick={() => setActiveSdkTab(tab)}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                <pre><code>{activeSdkSnippet}</code></pre>
                <div className="fp-quickstart-actions">
                  <CopyButton value={activeSdkSnippet} onCopy={copyText} label="Copy SDK line" />
                </div>
              </div>
            )}
            <div className="fp-connect-key-action">
              <RuntimeApiKeyManager
                onKeyCreated={setRuntimeKey}
                generateLabel="Generate Free Key"
              />
              <Link href="/api-keys" className="fp-control-link">Manage keys <ArrowUpRight size={13} /></Link>
            </div>
          </div>
          <p className="fp-connect-base-url"><code>{DAEMON_BASE_URL}</code></p>
        </article>

        <article className="fp-bento-card fp-stack-card">
          <header className="fp-bento-card-heading">
            <div>
              <span className="fp-bento-eyebrow">COPY-READY SDK EXAMPLES</span>
              <h2>Connect Your Stack</h2>
            </div>
          </header>
          <div className="fp-stack-pills" role="tablist" aria-label="Framework integrations">
            {STACK_FRAMEWORKS.map((framework) => (
              <button
                type="button"
                role="tab"
                aria-selected={activeFramework === framework}
                className={activeFramework === framework ? "is-active" : ""}
                key={framework}
                onClick={() => setActiveFramework(framework)}
              >
                {framework}
              </button>
            ))}
          </div>
          <div className="fp-stack-summary">
            <p>{activeIntegration.summary}</p>
            <span>{activeIntegration.endpoint}</span>
          </div>
          <div className="fp-stack-example">
            <header>
              <div>
                <span>INSTALL</span>
                <code>{activeIntegration.install}</code>
              </div>
              <div className="fp-quickstart-actions">
                <CopyButton value={activeStackSnippet} onCopy={copyText} label="Copy example" />
              </div>
            </header>
            <pre><code>{activeStackSnippet}</code></pre>
          </div>
          <p className="fp-stack-runtime-note" role="note">
            These examples require a compatible inference API at <code>http://localhost:9090</code>.
            The Go daemon currently provides runtime telemetry; it does not serve model inference.
            Generate a runtime key in 60-Second Connect to replace the key placeholder.
          </p>
        </article>
      </section>
    </section>
    </>
  );
}
