"use client";

import { useEffect, useState } from "react";
import { getMetrics } from "@/lib/api";
import { fetchRuntimeStatus } from "@/lib/runtimeStatus";
import type { DashboardMetrics } from "@/lib/types";

export default function RuntimeHealth() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    const loadMetrics = async () => {
      try {
        if (process.env.NODE_ENV === "development") {
          const status = await fetchRuntimeStatus();
          if (!active) return;
          if (!status.connected) {
            setMetrics(null);
            return;
          }
          setMetrics({
            requests: status.metrics.requests,
            workers: status.metrics.workers,
            recoveries: status.metrics.recoveries,
            checkpoints: status.metrics.checkpoints_total,
            latency: status.metrics.latency,
            cpu: status.metrics.cpu,
            memory: status.metrics.memory,
            updatedAt: status.metrics.updated_at,
          });
        } else {
          const data = await getMetrics();
          if (active) setMetrics(data);
        }
      } catch {
        if (active) setMetrics(null);
      } finally {
        if (active) setChecking(false);
      }
    };

    void loadMetrics();
    const interval = window.setInterval(loadMetrics, 3000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const data = metrics ? [
    ["CPU", `${metrics.cpu.toFixed(2)}%`],
    ["Memory", `${metrics.memory.toFixed(1)} MB`],
    ["Workers", metrics.workers.toLocaleString()],
    ["Requests", metrics.requests.toLocaleString()],
  ] : [];

  return (
    <section className="rounded-2xl border border-[var(--fp-border)] bg-[var(--fp-panel)] p-5 shadow-[var(--fp-shadow)] sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[var(--fp-text)]">Runtime Health</h3>
          <p className="mt-1 text-xs text-[var(--fp-muted)]">Live daemon resource telemetry</p>
        </div>
        <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
          metrics
            ? "border-[#B7E4C7] bg-[#E6F4EA] text-[#137333]"
            : "border-[var(--fp-border)] bg-[var(--fp-bg)] text-[var(--fp-muted)]"
        }`}>
          {metrics ? "Connected" : checking ? "Connecting" : "Daemon offline"}
        </span>
      </div>

      {metrics ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {data.map(([label, value]) => (
            <div key={label} className="rounded-xl border border-[var(--fp-border)] bg-[var(--fp-bg)] p-4">
              <p className="text-xs font-medium text-[var(--fp-muted)]">{label}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--fp-text)]">{value}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-[var(--fp-border)] bg-[var(--fp-bg)] px-4 py-3 text-sm leading-6 text-[var(--fp-muted)]">
          {checking ? "Checking the local Go daemon…" : "Start the Go daemon to see live runtime health metrics."}
        </p>
      )}
    </section>
  );
}
