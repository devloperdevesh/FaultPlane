"use client";

import { useEffect, useState } from "react";
import RoutePage from "@/components/layout/RoutePage";
import ManualFaultTestButton, { type LiveRecoveryObservation } from "@/components/runtime/ManualFaultTestButton";
import OperationalEventFeed from "@/components/runtime/OperationalEventFeed";
import { useRuntimeStatus } from "@/lib/useRuntimeStatus";

function isRecoveryObservation(value: unknown): value is LiveRecoveryObservation {
  if (!value || typeof value !== "object") return false;
  const observation = value as Partial<LiveRecoveryObservation>;
  return typeof observation.id === "string"
    && typeof observation.probeId === "string"
    && typeof observation.timestamp === "string"
    && (observation.status === "Online" || observation.status === "Offline")
    && (observation.checkpointTotal === null
      || (typeof observation.checkpointTotal === "number" && Number.isSafeInteger(observation.checkpointTotal) && observation.checkpointTotal >= 0))
    && typeof observation.latencyMs === "number"
    && Number.isFinite(observation.latencyMs)
    && observation.latencyMs >= 0;
}

export default function CheckpointsWorkspace() {
  const { status, checking } = useRuntimeStatus();
  const metrics = status.connected ? status.metrics : null;
  const [observations, setObservations] = useState<LiveRecoveryObservation[]>([]);
  const [observationError, setObservationError] = useState("");

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem("faultplane:runtime-probes:v1") ?? "[]");
      if (!Array.isArray(saved) || !saved.every(isRecoveryObservation)) {
        throw new Error("Saved probe history has an invalid format.");
      }
      setObservations(saved);
    } catch (error) {
      setObservationError(error instanceof Error ? error.message : "Could not load saved probe history.");
    }
  }, []);

  function addObservation(observation: LiveRecoveryObservation) {
    setObservations((current) => [observation, ...current].slice(0, 100));
  }

  return (
    <RoutePage
      eyebrow="Runtime"
      title="Checkpoints & Events"
      description="View daemon-reported counters and the measured results of live runtime checks."
    >
      <section className="fp-runtime-metric-grid" aria-label="Checkpoint and recovery metrics">
        <article className="fp-runtime-card fp-runtime-stat">
          <span>Checkpoints recorded</span>
          <strong className="tabular-nums">{metrics ? metrics.checkpoints_total.toLocaleString() : "—"}</strong>
          <small>{metrics ? "Go daemon counter" : status.connected ? "Counter unavailable" : "Daemon offline"}</small>
        </article>
        <article className="fp-runtime-card fp-runtime-stat">
          <span>Recoveries reported</span>
          <strong className="tabular-nums">{metrics ? metrics.recoveries.toLocaleString() : "—"}</strong>
          <small>{metrics ? "Go daemon counter" : status.connected ? "Counter unavailable" : "Daemon offline"}</small>
        </article>
        <article className="fp-runtime-card fp-runtime-stat">
          <span>Daemon connection</span>
          <strong>{metrics ? metrics.status : checking ? "Checking" : "Offline"}</strong>
          <small>{metrics ? metrics.service : "Run: go run ./cmd/daemon"}</small>
        </article>
      </section>

      <div className="fp-runtime-actions">
        <ManualFaultTestButton onProbe={addObservation} />
      </div>

      <section className="fp-runtime-card fp-observed-events" aria-labelledby="fp-observed-events-title">
        <header className="fp-runtime-card-heading">
          <div>
            <span className="fp-runtime-eyebrow">LIVE RUNTIME PROBE INSPECTOR</span>
            <h2 id="fp-observed-events-title">Observed Events</h2>
          </div>
        </header>
        {observationError && <p className="fp-control-error" role="alert">{observationError}</p>}
        <div className="fp-observed-table-wrap">
          <table className="fp-observed-table">
            <thead>
              <tr>
                <th>Probe ID</th>
                <th>Checkpoint Total</th>
                <th>Status</th>
                <th>Latency</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {observations.map((observation) => (
                <tr key={observation.id}>
                  <td><code>{observation.probeId}</code></td>
                  <td>{observation.checkpointTotal?.toLocaleString() ?? "—"}</td>
                  <td><span className={`fp-status-label${observation.status === "Offline" ? " is-offline" : ""}`}>{observation.status}</span></td>
                  <td>{observation.latencyMs.toFixed(1)} ms</td>
                  <td><time dateTime={observation.timestamp}>{new Date(observation.timestamp).toLocaleString()}</time></td>
                </tr>
              ))}
              {observations.length === 0 && (
                <tr>
                  <td colSpan={5} className="fp-observed-empty">Run a live check to record its measured result.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <OperationalEventFeed
        events={status.connected ? status.events : null}
        connected={status.connected}
      />
    </RoutePage>
  );
}
