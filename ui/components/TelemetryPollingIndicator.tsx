'use client';

import React, { useEffect, useState } from 'react';

export interface TelemetryPollingIndicatorProps {
  /** Polling interval in milliseconds (default: 1000ms) */
  intervalMs?: number;
  /** Optional label to display next to the indicator */
  label?: string;
}

export function TelemetryPollingIndicator({
  intervalMs = 1000,
  label = 'Kernel Telemetry',
}: TelemetryPollingIndicatorProps) {
  const [pulse, setPulse] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string>('');

  useEffect(() => {
    setLastUpdated(new Date().toLocaleTimeString());
    const timer = setInterval(() => {
      setPulse((prev) => !prev);
      setLastUpdated(new Date().toLocaleTimeString());
    }, intervalMs);

    return () => clearInterval(timer);
  }, [intervalMs]);

  return (
    <div
      className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-950/40 px-3 py-1 text-xs font-medium text-emerald-300"
      role="status"
      aria-live="polite"
    >
      <span
        className={`h-2 w-2 rounded-full bg-emerald-400 transition-opacity duration-300 ${
          pulse ? 'opacity-100' : 'opacity-40'
        }`}
      />
      <span>{label}: LIVE</span>
      {lastUpdated && (
        <span className="text-[10px] text-emerald-400/70">({lastUpdated})</span>
      )}
    </div>
  );
}
