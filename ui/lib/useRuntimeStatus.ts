"use client";

import { useEffect, useState } from "react";
import { fetchRuntimeStatus, type RuntimeStatus } from "@/lib/runtimeStatus";

const OFFLINE_STATUS: RuntimeStatus = { connected: false, metrics: null };

export function useRuntimeStatus() {
  const [status, setStatus] = useState<RuntimeStatus>(OFFLINE_STATUS);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;
    let requestInFlight = false;

    async function poll() {
      if (!active || requestInFlight) return;
      requestInFlight = true;
      controller = new AbortController();
      try {
        const next = await fetchRuntimeStatus(controller.signal);
        if (active) {
          setStatus(next);
          setError(next.connected ? "" : next.error ?? "");
        }
      } catch (caught) {
        if (active) {
          setStatus(OFFLINE_STATUS);
          setError(caught instanceof Error ? caught.message : "Could not load runtime status.");
        }
      } finally {
        requestInFlight = false;
        if (active) setChecking(false);
      }
    }

    void poll();
    const interval = window.setInterval(() => void poll(), 1500);
    return () => {
      active = false;
      controller?.abort();
      window.clearInterval(interval);
    };
  }, []);

  return { status, checking, error };
}
