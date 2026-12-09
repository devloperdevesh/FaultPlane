"use client";

import { useState } from "react";
import { Zap } from "lucide-react";
import { announceLiveActivity } from "@/components/LiveActivityIsland";
import { fetchRuntimeStatus } from "@/lib/runtimeStatus";

type TestResult = {
  connected: boolean;
  elapsedMs: number;
};

export type LiveRecoveryObservation = {
  id: string;
  timestamp: string;
  probeId: string;
  checkpointTotal: number | null;
  status: "Online" | "Offline";
  latencyMs: number;
};

const observationsStorageKey = "faultplane:runtime-probes:v1";

function isProbeObservation(value: unknown): value is LiveRecoveryObservation {
  if (!value || typeof value !== "object") return false;
  const observation = value as Partial<LiveRecoveryObservation>;
  return typeof observation.id === "string"
    && typeof observation.probeId === "string"
    && typeof observation.timestamp === "string"
    && (observation.status === "Online" || observation.status === "Offline")
    && (observation.checkpointTotal === null
      || (typeof observation.checkpointTotal === "number"
        && Number.isSafeInteger(observation.checkpointTotal)
        && observation.checkpointTotal >= 0))
    && typeof observation.latencyMs === "number"
    && Number.isFinite(observation.latencyMs)
    && observation.latencyMs >= 0;
}

function saveObservation(observation: LiveRecoveryObservation) {
  const parsed: unknown = JSON.parse(window.localStorage.getItem(observationsStorageKey) ?? "[]");
  if (!Array.isArray(parsed) || !parsed.every(isProbeObservation)) {
    throw new Error("Saved probe history has an invalid format.");
  }
  window.localStorage.setItem(
    observationsStorageKey,
    JSON.stringify([observation, ...parsed].slice(0, 100)),
  );
}

export default function ManualFaultTestButton({
  onProbe,
  buttonLabel = "⚡ Run Live Runtime Check",
}: {
  onProbe?: (observation: LiveRecoveryObservation) => void;
  buttonLabel?: string;
} = {}) {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState("");

  async function runTest() {
    setRunning(true);
    setError("");
    const startedAt = performance.now();
    try {
      let status: Awaited<ReturnType<typeof fetchRuntimeStatus>> | null = null;
      let statusError = "";
      try {
        status = await fetchRuntimeStatus();
      } catch (caught) {
        statusError = caught instanceof Error
          ? caught.message
          : "The runtime status endpoint could not be reached.";
      }

      const elapsedMs = performance.now() - startedAt;
      const connected = Boolean(status?.connected);
      const probeId = crypto.randomUUID();
      const observation: LiveRecoveryObservation = {
        id: probeId,
        timestamp: new Date().toISOString(),
        probeId: probeId.slice(0, 12),
        checkpointTotal: status?.connected ? status.metrics.checkpoints_total : null,
        status: connected ? "Online" : "Offline",
        latencyMs: elapsedMs,
      };
      setResult({ connected, elapsedMs });
      onProbe?.(observation);
      const errors = statusError ? [statusError] : [];
      if (!statusError && !connected) errors.push("No local Go daemon is connected.");
      try {
        saveObservation(observation);
      } catch (caught) {
        errors.push(caught instanceof Error ? caught.message : "Could not save the runtime probe result.");
      }
      setError(errors.join(" "));
      announceLiveActivity(
        connected ? `✓ Runtime probe completed in ${elapsedMs.toFixed(1)} ms` : "Runtime probe: daemon offline",
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="fp-manual-test">
      <button type="button" className="fp-control-primary" onClick={() => void runTest()} disabled={running}>
        <Zap size={15} />
        {running ? "Running live check…" : buttonLabel}
      </button>
      {result && (
        <p className="fp-runtime-test-result" role="status">
            {result.connected ? "Probe succeeded" : "Daemon offline"} · {result.elapsedMs.toFixed(1)} ms
        </p>
      )}
      {error && <p className="fp-control-error" role="alert">{error}</p>}
    </div>
  );
}
