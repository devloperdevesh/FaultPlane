"use client";

import OperationalEventFeed from "@/components/runtime/OperationalEventFeed";
import RoutePage from "@/components/layout/RoutePage";
import { useRuntimeStatus } from "@/lib/useRuntimeStatus";

export default function DashboardOverview() {
  const { status, checking } = useRuntimeStatus();
  const metrics = status.connected ? status.metrics : null;

  return (
    <RoutePage
      eyebrow="Runtime"
      title="Dashboard"
      description="Live measurements are shown only when reported by the local Go daemon."
    >
      <section className="fp-runtime-metric-grid" aria-label="Live daemon metrics">
        <article className="fp-runtime-card fp-runtime-stat">
          <span>Active Agent Sessions</span>
          <strong className="tabular-nums">{metrics?.active_sessions ?? (metrics ? "—" : "0")}</strong>
          <small>{metrics ? "Reported by daemon, or unavailable" : "Start Go daemon to stream live sessions"}</small>
        </article>
        <article className="fp-runtime-card fp-runtime-stat">
          <span>Measured Failover Latency</span>
          <strong className="tabular-nums">{metrics?.failover_ms == null ? "—" : `${metrics.failover_ms.toFixed(2)} ms`}</strong>
          <small>{metrics?.failover_ms == null ? "Awaiting a reported worker handoff" : "Reported by daemon"}</small>
        </article>
        <article className="fp-runtime-card fp-runtime-stat">
          <span>Checkpoints Recorded</span>
          <strong className="tabular-nums">{metrics ? metrics.checkpoints_total.toLocaleString() : "0"}</strong>
          <small>{metrics ? "Counter reported by daemon" : "Ring buffer idle"}</small>
        </article>
        <article className="fp-runtime-card fp-runtime-stat">
          <span>Daemon Status</span>
          <strong>{metrics?.status ?? (checking ? "Checking" : "Offline")}</strong>
          <small>{metrics?.service ?? "Run: go run ./cmd/daemon"}</small>
        </article>
      </section>
      <OperationalEventFeed
        events={status.connected ? status.events : null}
        connected={status.connected}
        title="Runtime event stream"
      />
    </RoutePage>
  );
}
