"use client";

import RoutePage from "@/components/layout/RoutePage";
import ManualFaultTestButton from "@/components/runtime/ManualFaultTestButton";
import OperationalEventFeed from "@/components/runtime/OperationalEventFeed";
import { useRuntimeStatus } from "@/lib/useRuntimeStatus";

export default function CheckpointsWorkspace() {
  const { status, checking } = useRuntimeStatus();
  const metrics = status.connected ? status.metrics : null;

  return (
    <RoutePage
      eyebrow="Runtime"
      title="Checkpoints & Events"
      description="View daemon-reported checkpoint and recovery counters plus observed operational events."
    >
      <section className="fp-runtime-metric-grid" aria-label="Checkpoint and recovery metrics">
        <article className="fp-runtime-card fp-runtime-stat">
          <span>Checkpoints recorded</span>
          <strong className="tabular-nums">{metrics ? metrics.checkpoints_total.toLocaleString() : "0"}</strong>
          <small>{metrics ? "Counter reported by the Go daemon" : "Ring buffer idle"}</small>
        </article>
        <article className="fp-runtime-card fp-runtime-stat">
          <span>Recoveries reported</span>
          <strong className="tabular-nums">{metrics ? metrics.recoveries.toLocaleString() : "0"}</strong>
          <small>{metrics ? "Counter reported by the Go daemon" : "Waiting for Go Daemon"}</small>
        </article>
        <article className="fp-runtime-card fp-runtime-stat">
          <span>Daemon connection</span>
          <strong>{metrics ? metrics.status : checking ? "Checking" : "Offline"}</strong>
          <small>{metrics ? metrics.service : "Run: go run ./cmd/daemon"}</small>
        </article>
      </section>

      <div className="fp-runtime-actions">
        <ManualFaultTestButton />
      </div>

      <OperationalEventFeed
        events={status.connected ? status.events : null}
        connected={status.connected}
      />
    </RoutePage>
  );
}
