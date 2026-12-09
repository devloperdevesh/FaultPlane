"use client";

import { useState } from "react";
import { Plus, Server } from "lucide-react";
import LocalDaemonStatus from "@/components/dashboard/LocalDaemonStatus";
import RoutePage from "@/components/layout/RoutePage";
import ShieldProUpgradeModal from "@/components/billing/ShieldProUpgradeModal";
import ManualFaultTestButton from "@/components/runtime/ManualFaultTestButton";
import { useRuntimeStatus } from "@/lib/useRuntimeStatus";

export default function ClustersWorkspace() {
  const { status, checking } = useRuntimeStatus();
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const workers = status.connected ? status.workers : null;

  return (
    <RoutePage
      eyebrow="Runtime"
      title="Clusters & Workers"
      description="Check local daemon health, worker registrations, and recovery actions from one place."
    >
      <section className="fp-runtime-card">
        <header className="fp-runtime-card-heading">
          <div>
            <span className="fp-runtime-eyebrow">FREE CORE · SINGLE-NODE PLAN</span>
            <h2>Local runtime</h2>
          </div>
          <LocalDaemonStatus connected={status.connected} checking={checking} />
        </header>

        <article className="fp-local-node-card">
          <span className={`fp-local-node-health${status.connected ? " is-live" : ""}`} aria-hidden="true" />
          <div>
            <strong>Go runtime daemon</strong>
            <small>Health endpoint · http://127.0.0.1:8080/health</small>
          </div>
          <span className={`fp-local-node-status${status.connected ? " is-live" : ""}`}>
            {checking ? "Checking" : status.connected ? "Healthy" : "Offline"}
          </span>
        </article>

        <div className="fp-runtime-worker-summary">
          <span><Server size={17} /> Reported workers</span>
          <strong className="tabular-nums">
            {status.connected ? workers === null ? "—" : workers.length.toLocaleString() : "0"}
          </strong>
          <small>
            {status.connected
              ? workers === null ? "Worker list unavailable" : "Current worker records from the daemon."
              : "Waiting for Go Daemon"}
          </small>
        </div>

        <div className="fp-runtime-workers" aria-live="polite">
          {!status.connected ? (
            <div className="fp-runtime-waiting">
              {checking ? "Checking local runtime…" : "Waiting for Go Daemon. Run: go run ./cmd/daemon"}
            </div>
          ) : workers === null ? (
            <div className="fp-runtime-waiting">Worker details are unavailable from this daemon endpoint.</div>
          ) : workers.length === 0 ? (
            <div className="fp-runtime-waiting">Daemon connected; no workers are currently reported.</div>
          ) : workers.map((worker) => (
            <article className="fp-runtime-worker" key={worker.id}>
              <span className="fp-runtime-worker-dot" aria-hidden="true" />
              <div>
                <strong>{worker.id}</strong>
                <small>{worker.status}{worker.region ? ` · ${worker.region}` : ""}</small>
              </div>
            </article>
          ))}
        </div>

        <div className="fp-runtime-actions">
          <button type="button" className="fp-worker-pro-add" onClick={() => setUpgradeOpen(true)}>
            <Plus size={14} /> Add 2nd Standby GPU Node (Pro)
          </button>
          <ManualFaultTestButton />
        </div>
      </section>
      {upgradeOpen && (
        <ShieldProUpgradeModal
          feature="Standby GPU Node"
          onClose={() => setUpgradeOpen(false)}
        />
      )}
    </RoutePage>
  );
}
