"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Check,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  Copy,
  KeyRound,
  Plus,
  Server,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import RuntimeApiKeyManager from "@/components/api-keys/RuntimeApiKeyManager";
import LocalDaemonStatus from "@/components/dashboard/LocalDaemonStatus";
import ShieldProUpgradeModal from "@/components/billing/ShieldProUpgradeModal";
import ManualFaultTestButton from "@/components/runtime/ManualFaultTestButton";
import OperationalEventFeed from "@/components/runtime/OperationalEventFeed";
import { useRuntimeStatus } from "@/lib/useRuntimeStatus";
import type { RuntimeEvent } from "@/lib/runtimeStatus";

type AuthenticatedProfile = { id: string; email: string; name: string };
type SdkTab = "Python · OpenAI" | "TypeScript" | "vLLM" | "cURL";

const SDK_TABS: SdkTab[] = ["Python · OpenAI", "TypeScript", "vLLM", "cURL"];
const daemonCommand = "git clone https://github.com/devloperdevesh/FaultPlane.git && cd FaultPlane && go run ./cmd/daemon";
const daemonBaseUrl = 'base_url="http://localhost:8080/v1"';

function getUserName(user: AuthenticatedProfile) {
  return user.name.trim() || user.email.split("@")[0] || "Builder";
}

function CopyButton({
  value,
  label = "Copy",
  onCopy,
}: {
  value: string;
  label?: string;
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

function ProBadge() {
  return <span className="fp-pro-badge">PRO</span>;
}

export default function PersonalizedControlPlane({
  initialUser,
}: {
  initialUser: AuthenticatedProfile;
}) {
  const user = initialUser;
  const userName = getUserName(user);
  const { status: runtimeStatus, checking: runtimeChecking } = useRuntimeStatus();
  const [runtimeKey, setRuntimeKey] = useState("");
  const [copyError, setCopyError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [upgradeFeature, setUpgradeFeature] = useState("");
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const [activeSdkTab, setActiveSdkTab] = useState<SdkTab>("Python · OpenAI");
  const metrics = runtimeStatus.connected ? runtimeStatus.metrics : null;
  const workerList = runtimeStatus.connected ? runtimeStatus.workers : null;
  const apiKeyForSnippets = runtimeKey || "fp_live_<generate-a-key>";

  const sdkSnippets: Record<SdkTab, string> = {
    "Python · OpenAI": `client = OpenAI(base_url="http://localhost:8080/v1", api_key="${apiKeyForSnippets}")\nresponse = client.chat.completions.create(model="gpt-4o-mini", messages=[{"role": "user", "content": "Hello"}])`,
    TypeScript: `const client = new OpenAI({ baseURL: "http://localhost:8080/v1", apiKey: "${apiKeyForSnippets}" });\nconst response = await client.chat.completions.create({ model: "gpt-4o-mini", messages: [{ role: "user", content: "Hello" }] });`,
    vLLM: `client = OpenAI(base_url="http://localhost:8080/v1", api_key="${apiKeyForSnippets}")\nresponse = client.chat.completions.create(model="your-vllm-model", messages=[{"role": "user", "content": "Hello"}])`,
    "cURL": `curl http://localhost:8080/v1/chat/completions -H "Authorization: Bearer ${apiKeyForSnippets}" -H "Content-Type: application/json" -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"Hello"}]}'`,
  };
  const activeSdkSnippet = sdkSnippets[activeSdkTab];

  function openUpgrade(feature: string) {
    setUpgradeFeature(feature);
  }

  async function copyText(value: string) {
    if (!navigator.clipboard?.writeText) {
      const error = "Clipboard access is unavailable in this browser.";
      setCopyError(error);
      throw new Error(error);
    }
    await navigator.clipboard.writeText(value);
    setCopyError("");
  }

  async function signOut() {
    setIsSigningOut(true);
    setSignOutError("");
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        credentials: "same-origin",
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setSignOutError(result.error || "Unable to sign out. Please try again.");
        return;
      }
      window.location.replace("/login");
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Unable to sign out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  }

  const sessionValue = metrics?.active_sessions ?? (runtimeStatus.connected ? "—" : "0");
  const sessionHint = metrics
    ? metrics.active_sessions === null ? "Not reported by the Go daemon" : "Live count reported by the Go daemon"
    : runtimeChecking ? "Checking local daemon…" : "Start Go daemon to stream live sessions";
  const failoverValue = metrics?.failover_ms === null || !metrics ? "—" : `${metrics.failover_ms.toFixed(2)} ms`;
  const failoverHint = metrics
    ? metrics.failover_ms === null ? "Awaiting a reported worker handoff measurement" : "Failover measurement reported by the Go daemon"
    : "Awaiting first live worker handoff";
  const checkpointValue = metrics ? metrics.checkpoints_total.toLocaleString() : "0";
  const checkpointHint = metrics ? "Checkpoint counter reported by the Go daemon" : "Ring buffer idle";
  const daemonValue = metrics ? metrics.status : runtimeChecking ? "Checking" : "Offline";

  const liveWorkerRows = (workerList ?? []).map((worker) => (
    <article className="fp-runtime-worker" key={worker.id}>
      <span className="fp-runtime-worker-dot" aria-hidden="true" />
      <div>
        <strong>{worker.id}</strong>
        <small>{worker.status}{worker.region ? ` · ${worker.region}` : ""}</small>
      </div>
    </article>
  ));

  return (
    <section className="fp-control-plane" aria-labelledby="fp-control-plane-title">
      <header className="fp-welcome-card">
        <div className="fp-welcome-copy">
          <div className="fp-welcome-status-row">
            <span className="fp-control-eyebrow">
              <i aria-hidden="true" />
              LOCAL RUNTIME CONTROL PLANE
            </span>
            <span className="fp-free-tier">FREE TIER · APACHE-2.0</span>
            <LocalDaemonStatus connected={runtimeStatus.connected} checking={runtimeChecking} />
          </div>
          <h1 id="fp-control-plane-title">Hey {userName}, welcome to your FaultPlane Control Plane.</h1>
          <p>Inspect authentic local daemon telemetry, manage runtime keys, and connect your agent SDK.</p>
        </div>
        <div className="fp-welcome-actions">
          <Link href="/clusters" className="fp-control-primary">
            <Plus size={16} /> View Clusters
          </Link>
          <button type="button" className="fp-control-secondary" onClick={() => setDialogOpen(true)}>
            <Server size={15} /> Connect Local Daemon
          </button>
        </div>
      </header>

      {signOutError && <p className="fp-control-error" role="alert">{signOutError}</p>}
      {copyError && <p className="fp-control-error" role="alert">{copyError}</p>}

      <section className="fp-control-metrics" aria-label="Live runtime metrics">
        <article className="fp-control-metric">
          <span className="fp-control-metric-icon blue"><Activity size={19} /></span>
          <div>
            <span>Active Agent Sessions</span>
            <strong className="tabular-nums">{sessionValue}</strong>
            <small>{sessionHint}</small>
          </div>
        </article>
        <article className="fp-control-metric">
          <span className="fp-control-metric-icon green"><Clock3 size={19} /></span>
          <div>
            <span>Measured Failover Latency</span>
            <strong className="tabular-nums">{failoverValue}</strong>
            <small>{failoverHint}</small>
          </div>
        </article>
        <article className="fp-control-metric">
          <span className="fp-control-metric-icon yellow"><ShieldCheck size={19} /></span>
          <div>
            <span>Checkpoints Recorded</span>
            <strong className="tabular-nums">{checkpointValue}</strong>
            <small>{checkpointHint}</small>
          </div>
        </article>
        <article className="fp-control-metric">
          <span className="fp-control-metric-icon red"><Server size={19} /></span>
          <div>
            <span>Daemon Status</span>
            <strong>{daemonValue}</strong>
            <small>{metrics ? metrics.service : "Run: go run ./cmd/daemon"}</small>
          </div>
        </article>
      </section>

      <section className="fp-quickstart" aria-labelledby="fp-quickstart-title">
        <div className="fp-control-section-heading">
          <div>
            <span>YOUR FIRST RUNTIME</span>
            <h2 id="fp-quickstart-title">Quickstart: Connect Your First Agent</h2>
          </div>
          <span className="fp-free-tier">FREE TIER</span>
        </div>
        <div className="fp-quickstart-grid">
          <article className="fp-quickstart-card">
            <span className="fp-step-number">01</span>
            <div className="fp-quickstart-title"><KeyRound size={17} /><h3>Generate Free Runtime Key</h3></div>
            <p>Create a scoped key for your local SDK setup.</p>
            <RuntimeApiKeyManager userId={user.id} onKeyCreated={setRuntimeKey} />
            <Link href="/api-keys" className="fp-control-link fp-key-manage-link">Manage API keys <ArrowUpRight size={13} /></Link>
          </article>

          <article className="fp-quickstart-card">
            <span className="fp-step-number">02</span>
            <div className="fp-quickstart-title"><Server size={17} /><h3>Start FaultPlane Go Daemon</h3></div>
            <p>Run the local daemon and let this page detect its live status.</p>
            <pre><code>{daemonCommand}</code></pre>
            <div className="fp-quickstart-actions"><CopyButton value={daemonCommand} onCopy={copyText} label="Copy command" /></div>
          </article>

          <article className="fp-quickstart-card">
            <span className="fp-step-number">03</span>
            <div className="fp-quickstart-title"><Zap size={17} /><h3>1-Line SDK Drop-In</h3></div>
            <p>Choose your client and copy a local connection example.</p>
            <div className="fp-sdk-tabs" role="tablist" aria-label="SDK snippet language">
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
            <div className="fp-quickstart-actions"><CopyButton value={activeSdkSnippet} onCopy={copyText} label="Copy snippet" /></div>
          </article>
        </div>
        <p className="fp-setup-command-note"><code>{daemonBaseUrl}</code> · Use this base URL in your existing client configuration.</p>
      </section>

      <section className="fp-pro-controls" aria-label="Shield Pro features">
        <div className="fp-pro-control-card">
          <div className="fp-pro-control-copy">
            <span className="fp-pro-control-icon"><ShieldCheck size={17} /></span>
            <div><h2>Enable eBPF/XDP Kernel Guard</h2><p>Available with Shield™ Pro.</p></div>
          </div>
          <button
            type="button"
            className="fp-pro-switch"
            role="switch"
            aria-checked="false"
            aria-label="Enable eBPF/XDP Kernel Guard, Shield Pro feature"
            onClick={() => openUpgrade("eBPF/XDP Kernel Guard")}
          ><span /></button>
          <ProBadge />
        </div>
        <div className="fp-pro-control-card">
          <div className="fp-pro-control-copy">
            <span className="fp-pro-control-icon spend"><CircleDollarSign size={17} /></span>
            <div><h2>Set $/hr Runaway-Token Spend Cap</h2><p>Configure a hard spend cap with Shield™ Pro.</p></div>
          </div>
          <button type="button" className="fp-pro-set-cap" onClick={() => openUpgrade("$/hr Runaway-Token Spend Cap")}>
            Set spend cap
          </button>
          <ProBadge />
        </div>
      </section>

      <div className="fp-control-lower-grid">
        <section className="fp-control-panel fp-cluster-panel" aria-labelledby="fp-cluster-title">
          <div className="fp-control-section-heading">
            <div><span>LOCAL RUNTIME</span><h2 id="fp-cluster-title">Workers reported by daemon</h2></div>
            <span className={`fp-cluster-live${runtimeStatus.connected ? "" : " is-offline"}`}>
              <i /> {runtimeStatus.connected ? "DAEMON CONNECTED" : runtimeChecking ? "CHECKING DAEMON" : "DAEMON OFFLINE"}
            </span>
          </div>
          {liveWorkerRows.length ? (
            <div className="fp-runtime-workers">{liveWorkerRows}</div>
          ) : (
            <div className="fp-runtime-waiting">
              {runtimeStatus.connected
                ? workerList === null ? "Worker details are not reported by this daemon endpoint." : "Daemon connected; no workers are currently reported."
                : runtimeChecking ? "Checking for live Go daemon workers…" : "No live worker data. Start the Go daemon to report local runtime state."}
            </div>
          )}
          {metrics && (
            <div className="fp-runtime-facts">
              <span>Requests <strong className="tabular-nums">{metrics.requests.toLocaleString()}</strong></span>
              <span>Recoveries <strong className="tabular-nums">{metrics.recoveries.toLocaleString()}</strong></span>
              <span>Average request latency <strong className="tabular-nums">{metrics.latency.toFixed(2)} ms</strong></span>
            </div>
          )}
          <div className="fp-failover-footer">
            <span><ShieldCheck size={15} /> Free Core · single-node plan</span>
            <button type="button" className="fp-worker-pro-add" onClick={() => openUpgrade("Standby GPU Node")}>
              <Plus size={14} /> Add Standby GPU Node <ProBadge />
            </button>
          </div>
          <ManualFaultTestButton />
        </section>

        <OperationalEventFeed
          events={runtimeStatus.connected ? runtimeStatus.events : null}
          connected={runtimeStatus.connected}
          title="Runtime event stream"
        />
      </div>

      <section className="fp-control-panel fp-shield-panel">
        <span className="fp-shield-icon"><Sparkles size={18} /></span>
        <div>
          <span>FAULTPLANE SHIELD™ PRO</span>
          <h2>$299/mo + $29/node</h2>
          <p>Kernel guard, hard spend caps, multi-node GPU failover, and priority support.</p>
        </div>
        <Link href="/pro" className="fp-control-secondary">Compare plans <ArrowUpRight size={14} /></Link>
      </section>

      {dialogOpen && (
        <div className="fp-control-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDialogOpen(false);
        }}>
          <section className="fp-control-modal" role="dialog" aria-modal="true" aria-labelledby="fp-connect-title">
            <div className="fp-control-modal-heading">
              <span className="fp-control-metric-icon blue"><Server size={18} /></span>
              <button type="button" aria-label="Close dialog" onClick={() => setDialogOpen(false)}>×</button>
            </div>
            <span className="fp-step-number">LOCAL SETUP</span>
            <h2 id="fp-connect-title">Connect your local daemon</h2>
            <p>Start FaultPlane from your terminal, then point your SDK to the local endpoint.</p>
            <pre><code>{daemonCommand}</code></pre>
            <div className="fp-modal-base-url"><code>{daemonBaseUrl}</code></div>
            <div className="fp-control-modal-actions">
              <CopyButton value={daemonCommand} onCopy={copyText} label="Copy setup command" />
              <button type="button" className="fp-control-primary" onClick={() => setDialogOpen(false)}>Done</button>
            </div>
          </section>
        </div>
      )}
      {upgradeFeature && (
        <ShieldProUpgradeModal feature={upgradeFeature} onClose={() => setUpgradeFeature("")} />
      )}

      <div className="fp-control-account">
        <span>{user.email}</span>
        <button type="button" onClick={() => void signOut()} disabled={isSigningOut}>
          {isSigningOut ? "Signing out..." : "Sign Out"}
        </button>
      </div>
    </section>
  );
}
