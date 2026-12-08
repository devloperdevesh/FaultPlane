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
import { useRuntimeStatus } from "@/lib/useRuntimeStatus";

type AuthenticatedProfile = { id: string; email: string; name: string; workspaceName?: string };
type SdkTab = "Python · OpenAI" | "TypeScript" | "vLLM" | "cURL";
type ConnectStep = 0 | 1 | 2;
type SimulationState = "idle" | "running" | "complete";

const SDK_TABS: SdkTab[] = ["Python · OpenAI", "TypeScript", "vLLM", "cURL"];
const CONNECT_STEPS = ["1. API Key", "2. Go Daemon", "3. SDK Line"] as const;
const DAEMON_COMMAND = "go run ./cmd/daemon";
const SIMULATOR_COMMAND = "go run ./data-plane/agent_sim";
const DAEMON_BASE_URL = 'base_url="http://localhost:8080/v1"';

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
  const workspaceName = initialUser.workspaceName?.trim() || "FaultPlane workspace";
  const [timeGreeting, setTimeGreeting] = useState("Good day");
  const { status, checking } = useRuntimeStatus();
  const [runtimeKey, setRuntimeKey] = useState("");
  const [copyError, setCopyError] = useState("");
  const [activeConnectStep, setActiveConnectStep] = useState<ConnectStep>(0);
  const [activeSdkTab, setActiveSdkTab] = useState<SdkTab>("Python · OpenAI");
  const [simulationState, setSimulationState] = useState<SimulationState>("idle");
  const simulationTimer = useRef<number | null>(null);
  const metrics = status.connected ? status.metrics : null;
  const apiKeyForSnippets = runtimeKey || "fp_live_<generate-a-key>";

  const sdkSnippets: Record<SdkTab, string> = {
    "Python · OpenAI": `client = OpenAI(base_url="http://localhost:8080/v1", api_key="${apiKeyForSnippets}")`,
    TypeScript: `const client = new OpenAI({ baseURL: "http://localhost:8080/v1", apiKey: "${apiKeyForSnippets}" });`,
    vLLM: `client = OpenAI(base_url="http://localhost:8080/v1", api_key="${apiKeyForSnippets}")`,
    "cURL": `curl http://localhost:8080/v1/chat/completions -H "Authorization: Bearer ${apiKeyForSnippets}" -H "Content-Type: application/json" -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"Hello"}]}'`,
  };
  const activeSdkSnippet = sdkSnippets[activeSdkTab];
  const activeSessions = metrics?.active_sessions ?? 0;
  const measuredFailoverLatency = metrics?.last_failover_ms == null
    ? "—"
    : `${metrics.last_failover_ms.toFixed(1)}ms`;
  const checkpoints = metrics?.checkpoints_total.toLocaleString() ?? "0";
  const daemonStatus = checking ? "Checking" : status.connected ? "● Connected" : "0 / Offline";
  const runtimeEvents = (status.connected ? status.events ?? [] : [])
    .filter((event) => event.type === "checkpoint_recorded" || event.type === "recovery_completed")
    .slice(-5)
    .reverse();

  useEffect(() => {
    const greetingTimer = window.setTimeout(
      () => setTimeGreeting(getTimeGreeting(new Date().getHours())),
      0,
    );
    return () => {
      window.clearTimeout(greetingTimer);
      if (simulationTimer.current !== null) window.clearTimeout(simulationTimer.current);
    };
  }, []);

  function runFailoverSimulation() {
    if (simulationState === "running") return;
    setSimulationState("running");
    simulationTimer.current = window.setTimeout(() => {
      simulationTimer.current = null;
      setSimulationState("complete");
      announceLiveActivity("✓ Failover flow simulation complete");
    }, 900);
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
    <section className="fp-control-plane fp-bento-dashboard" aria-labelledby="fp-control-plane-title">
      <header className="fp-bento-greeting">
        <div>
          <h1 id="fp-control-plane-title">{timeGreeting}, {displayName} — your runtime is ready.</h1>
          <p>{workspaceName} · Free Core</p>
        </div>
      </header>

      <aside className="fp-bento-value-banner">
        <strong>Live daemon telemetry for long-running AI workflows</strong>
        <span>Active sessions, checkpoints, and measured recovery—refreshed every 3 seconds, with no mock metrics.</span>
      </aside>

      <section className="fp-command-strip" aria-label="Local runtime commands">
        <div className="fp-command-item">
          <div>
            <span>START DAEMON</span>
            <code>{DAEMON_COMMAND}</code>
          </div>
          <CopyButton value={DAEMON_COMMAND} onCopy={copyText} label="Copy daemon command" />
        </div>
        <div className="fp-command-item">
          <div>
            <span>RUN AGENT SIMULATOR</span>
            <code>{SIMULATOR_COMMAND}</code>
          </div>
          <CopyButton value={SIMULATOR_COMMAND} onCopy={copyText} label="Copy simulator command" />
        </div>
      </section>

      <section className="fp-bento-metrics" aria-label="Live runtime metrics">
        <article className="fp-bento-tile">
          <span className="fp-bento-tile-icon blue"><Activity size={18} /></span>
          <span className="fp-bento-tile-label">Active Sessions</span>
          <strong className="tabular-nums">{activeSessions}</strong>
        </article>
        <article className="fp-bento-tile">
          <span className="fp-bento-tile-icon green"><Clock3 size={18} /></span>
          <span className="fp-bento-tile-label">Measured Failover Latency</span>
          <strong className="tabular-nums">{measuredFailoverLatency}</strong>
        </article>
        <article className="fp-bento-tile">
          <span className="fp-bento-tile-icon purple"><Database size={18} /></span>
          <span className="fp-bento-tile-label">Checkpoints Recorded</span>
          <strong className="tabular-nums">{checkpoints}</strong>
        </article>
        <article className="fp-bento-tile fp-bento-daemon-tile">
          <span className={`fp-magsafe-ring${status.connected ? " is-connected" : ""}`}>
            <Server size={18} />
          </span>
          <span className="fp-bento-tile-label">Go Daemon</span>
          <strong className={status.connected ? "is-connected" : ""}>{daemonStatus}</strong>
        </article>
      </section>

      {copyError && <p className="fp-control-error" role="alert">{copyError}</p>}

      <section className="fp-bento-grid">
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
                      <strong>{isCheckpoint ? "Checkpoint recorded" : "Recovery completed"}</strong>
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
              <span className="fp-bento-eyebrow">LIVE FAILOVER STREAM</span>
              <h2>Recovery, in motion.</h2>
            </div>
            <span className="fp-simulation-label">SIMULATION</span>
          </header>
          <div className={`fp-failover-flow is-${simulationState}`} aria-label="Agent to ring buffer to GPU worker flow">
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
            <button
              type="button"
              className="fp-control-primary"
              onClick={runFailoverSimulation}
              disabled={simulationState === "running"}
            >
              <Zap size={15} />
              {simulationState === "running" ? "Simulating…" : "Simulate Crash"}
            </button>
            {simulationState === "complete" && (
              <span className="fp-simulation-result" role="status">
                <Check size={14} /> Simulation complete
              </span>
            )}
          </div>
        </article>

        <article className="fp-bento-card fp-connect-card">
          <header className="fp-bento-card-heading">
            <div>
              <span className="fp-bento-eyebrow">QUICKSTART</span>
              <h2>60-Second Connect</h2>
            </div>
          </header>
          <div className="fp-connect-segments" role="tablist" aria-label="Connect steps" data-active-step={activeConnectStep}>
            <span className="fp-connect-segment-pill" aria-hidden="true" />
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
                <RuntimeApiKeyManager userId={initialUser.id} onKeyCreated={setRuntimeKey} />
                <Link href="/api-keys" className="fp-control-link">Manage keys <ArrowUpRight size={13} /></Link>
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
          </div>
          <p className="fp-connect-base-url"><code>{DAEMON_BASE_URL}</code></p>
        </article>
      </section>
    </section>
  );
}
