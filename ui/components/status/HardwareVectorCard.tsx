"use client";

import { useEffect, useState } from "react";
import { Zap } from "lucide-react";
import { getHardwareStatus, getMetrics } from "@/lib/api";
import { fetchRuntimeStatus } from "@/lib/runtimeStatus";
import type { HardwareProfileResponse } from "@/lib/types";

export default function HardwareVectorCard() {
  const [hardware, setHardware] = useState<HardwareProfileResponse | null>(null);
  const [latency, setLatency] = useState<number | null>(null);
  const [connected, setConnected] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let mounted = true;
    const loadStatus = async () => {
      try {
        if (process.env.NODE_ENV === "development") {
          const status = await fetchRuntimeStatus();
          if (!mounted) return;
          setConnected(status.connected);
          setHardware(status.connected ? status.hardware ?? null : null);
          setLatency(status.connected ? status.metrics.latency : null);
        } else {
          const [hardwareData, metrics] = await Promise.all([getHardwareStatus(), getMetrics()]);
          if (!mounted) return;
          setConnected(true);
          setHardware(hardwareData);
          setLatency(metrics.latency);
        }
      } catch {
        if (mounted) {
          setConnected(false);
          setHardware(null);
          setLatency(null);
        }
      } finally {
        if (mounted) setChecking(false);
      }
    };
    void loadStatus();
    const interval = window.setInterval(loadStatus, 3000);
    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, []);

  const isPlanetScale = hardware?.active_track?.includes("Planet-Scale") ?? false;

  return (
    <section className="rounded-2xl border border-[var(--fp-border)] bg-[var(--fp-panel)] p-4 shadow-[var(--fp-shadow)] sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#E8F0FE] text-[#1A73E8]">
            <Zap size={17} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold leading-5 text-[var(--fp-text)]">
              Architecture Engine
            </h3>
            <p className="mt-1 text-xs leading-5 text-[var(--fp-muted)]">
              Hardware vector and fallback profile reported by the local daemon.
            </p>
          </div>
        </div>
        <span className={`inline-flex w-fit max-w-full items-center rounded-full border px-2.5 py-1 text-xs font-medium ${
          connected
            ? isPlanetScale
              ? "border-[#B7E4C7] bg-[#E6F4EA] text-[#137333]"
              : "border-[#C6DAFC] bg-[#E8F0FE] text-[#1A73E8]"
            : "border-[var(--fp-border)] bg-[var(--fp-bg)] text-[var(--fp-muted)]"
        }`}>
          <span className="truncate">
            {checking ? "Checking daemon…" : hardware?.active_track ?? "Hardware profile unavailable"}
          </span>
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="min-w-0 rounded-xl border border-[var(--fp-border)] bg-[var(--fp-bg)] p-3.5">
          <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--fp-muted)]">Vector Registers</span>
          <p className="mt-1 break-words text-base font-semibold tabular-nums text-[var(--fp-text)]">
            {hardware ? `${hardware.vector_bits}-bit` : "—"}
          </p>
          <span className="text-xs leading-5 text-[var(--fp-muted)]">
            {hardware ? hardware.vector_bits === 512 ? "Intel ZMM vector array" : "Scalar standard registers" : "Waiting for hardware data"}
          </span>
        </div>

        <div className="min-w-0 rounded-xl border border-[var(--fp-border)] bg-[var(--fp-bg)] p-3.5">
          <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--fp-muted)]">Parallel Lanes</span>
          <p className="mt-1 break-words text-base font-semibold tabular-nums text-[var(--fp-text)]">
            {hardware ? `${hardware.parallel_lanes}x` : "—"}
          </p>
          <span className="text-xs leading-5 text-[var(--fp-muted)]">
            {hardware ? isPlanetScale ? "Parallel address matching" : "Sequential memory traversal" : "Waiting for hardware data"}
          </span>
        </div>

        <div className="min-w-0 rounded-xl border border-[var(--fp-border)] bg-[var(--fp-bg)] p-3.5">
          <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--fp-muted)]">Cgo Boundary</span>
          <p className="mt-1 break-words text-base font-semibold text-[var(--fp-text)]">
            {hardware ? hardware.cgo_available ? "Enabled" : "Isolated" : "—"}
          </p>
          <span className="text-xs leading-5 text-[var(--fp-muted)]">
            {hardware ? hardware.cgo_available ? "Native path available" : "Safe Go path" : "Waiting for hardware data"}
          </span>
        </div>

        <div className="min-w-0 rounded-xl border border-[var(--fp-border)] bg-[var(--fp-bg)] p-3.5">
          <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--fp-muted)]">Average Request Latency</span>
          <p className="mt-1 break-words text-base font-semibold tabular-nums text-[#137333]">
            {latency === null ? "—" : `${latency.toFixed(1)} ms`}
          </p>
          <span className="text-xs leading-5 text-[var(--fp-muted)]">
            {connected ? "Request average reported by the local daemon; not failover latency" : "Waiting for daemon telemetry"}
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--fp-border)] pt-3">
        <span className="text-xs text-[var(--fp-muted)]">Hardware flags</span>
        <span
          className={`rounded px-1.5 py-0.5 text-[11px] font-mono ${
            hardware?.has_avx512f ? "bg-[#E6F4EA] text-[#137333]" : "bg-[var(--fp-bg)] text-[var(--fp-muted)]"
          }`}
        >
          AVX-512F: {hardware ? hardware.has_avx512f ? "ON" : "OFF" : "—"}
        </span>
        <span
          className={`rounded px-1.5 py-0.5 text-[11px] font-mono ${
            hardware?.has_avx512vl ? "bg-[#E6F4EA] text-[#137333]" : "bg-[var(--fp-bg)] text-[var(--fp-muted)]"
          }`}
        >
          AVX-512VL: {hardware ? hardware.has_avx512vl ? "ON" : "OFF" : "—"}
        </span>
        <span
          className={`rounded px-1.5 py-0.5 text-[11px] font-mono ${
            hardware?.has_avx512bw ? "bg-[#E6F4EA] text-[#137333]" : "bg-[var(--fp-bg)] text-[var(--fp-muted)]"
          }`}
        >
          AVX-512BW: {hardware ? hardware.has_avx512bw ? "ON" : "OFF" : "—"}
        </span>
      </div>
    </section>
  );
}
