"use client";

import { useState } from "react";
import { Zap } from "lucide-react";
import { announceLiveActivity } from "@/components/LiveActivityIsland";
import { fetchRuntimeStatus } from "@/lib/runtimeStatus";

type TestResult = {
  connected: boolean;
  elapsedMs: number;
};

export default function ManualFaultTestButton() {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState("");

  async function runTest() {
    setRunning(true);
    setError("");
    const startedAt = performance.now();
    try {
      const status = await fetchRuntimeStatus();
      const elapsedMs = performance.now() - startedAt;
      setResult({ connected: status.connected, elapsedMs });
      announceLiveActivity(
        status.connected
          ? "Manual local daemon status check completed"
          : "Manual local daemon status check found the daemon offline",
      );
    } catch (caught) {
      setResult(null);
      setError(caught instanceof Error ? caught.message : "The local daemon check failed.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="fp-manual-test">
      <button type="button" className="fp-control-primary" onClick={() => void runTest()} disabled={running}>
        <Zap size={15} />
        {running ? "Checking local runtime…" : "Run Manual Fault Test (Local Run)"}
      </button>
      <p className="fp-runtime-note">
        Local status probe only; it does not inject a worker fault or claim a failover.
      </p>
      {result && (
        <p className="fp-runtime-test-result" role="status">
          Manual Fault Test (Local Run): daemon {result.connected ? "connected" : "offline"} in {result.elapsedMs.toFixed(1)} ms.
        </p>
      )}
      {error && <p className="fp-control-error" role="alert">{error}</p>}
    </div>
  );
}
