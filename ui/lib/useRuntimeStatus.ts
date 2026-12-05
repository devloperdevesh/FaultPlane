"use client";

import { useEffect, useState } from "react";
import { fetchRuntimeStatus, type RuntimeStatus } from "@/lib/runtimeStatus";

const OFFLINE_STATUS: RuntimeStatus = { connected: false, metrics: null };

export function useRuntimeStatus() {
  const [status, setStatus] = useState<RuntimeStatus>(OFFLINE_STATUS);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;

    async function poll() {
      controller?.abort();
      controller = new AbortController();
      try {
        const next = await fetchRuntimeStatus(controller.signal);
        if (active) setStatus(next);
      } catch {
        if (active) setStatus(OFFLINE_STATUS);
      } finally {
        if (active) setChecking(false);
      }
    }

    void poll();
    const interval = window.setInterval(() => void poll(), 3000);
    return () => {
      active = false;
      controller?.abort();
      window.clearInterval(interval);
    };
  }, []);

  return { status, checking };
}
