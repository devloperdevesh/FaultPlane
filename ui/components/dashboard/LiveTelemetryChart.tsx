"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import ManualFaultTestButton, {
  type LiveRecoveryObservation,
} from "@/components/runtime/ManualFaultTestButton";
import type { RuntimeEvent, RuntimeStatus } from "@/lib/runtimeStatus";

type TelemetrySample = {
  id: number;
  timestamp: string;
  kind: "daemon" | "probe";
  checkpoints: number | null;
  checkpointSample: boolean;
  latencyMs: number | null;
  latencySample: boolean;
  status: "Online" | "Offline";
  verifiedRecovery: boolean;
  byteOffset: string | null;
};

type Point = {
  sample: TelemetrySample;
  x: number;
  y: number;
};

const SAMPLE_LIMIT = 20;
const PLOT = { left: 58, right: 700, top: 22, bottom: 190 };
const TELEMETRY_EVENT_TYPES = new Set([
  "checkpoint_recorded",
  "recovery_completed",
  "failover_simulation_completed",
]);

function isValidMetric(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function byteOffsetFromEvent(event: RuntimeEvent): string | null {
  const metadata = event.metadata;
  if (!metadata) return null;

  for (const key of ["stream_byte_offset", "byte_offset", "offset_bytes"]) {
    const value = metadata[key]?.trim();
    if (value && /^(?:0x[0-9a-f]+|\d+)$/i.test(value)) {
      try {
        return BigInt(value).toString();
      } catch {
        return null;
      }
    }
  }
  return null;
}

function formatByteOffset(offset: string | null): string {
  if (offset === null) return "Not reported";
  try {
    return `${BigInt(offset).toLocaleString("en-US")} B`;
  } catch {
    return "Not reported";
  }
}

function formatTime(timestamp: string): string {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime())
    ? "Unknown time"
    : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function buildPoints(
  samples: TelemetrySample[],
  sampleType: "checkpoints" | "latency",
  scaleMax: number,
): Point[] {
  const plotWidth = PLOT.right - PLOT.left;
  const plotHeight = PLOT.bottom - PLOT.top;
  const sampleDenominator = Math.max(samples.length - 1, 1);

  return samples.flatMap((sample, index) => {
    const value = sampleType === "checkpoints"
      ? sample.checkpointSample ? sample.checkpoints : null
      : sample.latencySample ? sample.latencyMs : null;
    if (value === null || value === undefined) return [];
    return [{
      sample,
      x: PLOT.left + (index / sampleDenominator) * plotWidth,
      y: PLOT.bottom - (value / scaleMax) * plotHeight,
    }];
  });
}

function smoothPath(points: Point[]): string {
  if (points.length === 0) return "";
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 0; index < points.length - 1; index++) {
    const previous = points[index - 1] ?? points[index];
    const current = points[index];
    const next = points[index + 1];
    const afterNext = points[index + 2] ?? next;
    const control1X = current.x + (next.x - previous.x) / 6;
    const control1Y = current.y + (next.y - previous.y) / 6;
    const control2X = next.x - (afterNext.x - current.x) / 6;
    const control2Y = next.y - (afterNext.y - current.y) / 6;
    path += ` C ${control1X} ${control1Y}, ${control2X} ${control2Y}, ${next.x} ${next.y}`;
  }
  return path;
}

export default function LiveTelemetryChart({
  status,
  checking,
}: {
  status: RuntimeStatus;
  checking: boolean;
}) {
  const [samples, setSamples] = useState<TelemetrySample[]>([]);
  const [hoveredSampleId, setHoveredSampleId] = useState<number | null>(null);
  const sampleSequence = useRef(0);
  const lastStatus = useRef<RuntimeStatus | null>(null);
  const lastConnection = useRef<boolean | null>(null);
  const lastDaemonUptime = useRef<number | null>(null);
  const seenEvents = useRef(new Set<string>());
  const gradientId = `fp-telemetry-gradient-${useId().replace(/:/g, "")}`;

  useEffect(() => {
    if (checking || lastStatus.current === status) return;
    lastStatus.current = status;
    if (!status.connected && lastConnection.current === false) return;
    lastConnection.current = status.connected;

    const daemonUptime = status.connected ? status.metrics.uptime_seconds : null;
    if (
      daemonUptime !== null
      && lastDaemonUptime.current !== null
      && daemonUptime < lastDaemonUptime.current
    ) {
      seenEvents.current.clear();
      sampleSequence.current = 0;
      setSamples([]);
      setHoveredSampleId(null);
    }
    if (daemonUptime !== null) lastDaemonUptime.current = daemonUptime;

    const currentEvents = status.connected
      ? (status.events ?? []).filter((event) => TELEMETRY_EVENT_TYPES.has(event.type))
      : [];
    const newEvents = currentEvents.filter((event) => {
      const signature = `${event.type}:${event.timestamp}:${event.value ?? ""}:${JSON.stringify(event.metadata ?? {})}`;
      if (seenEvents.current.has(signature)) return false;
      seenEvents.current.add(signature);
      return true;
    });
    const daemonMetrics = status.connected ? status.metrics : null;
    if (seenEvents.current.size > 100) {
      const oldest = seenEvents.current.values().next().value as string | undefined;
      if (oldest) seenEvents.current.delete(oldest);
    }

    const nextSamples = newEvents.map((event): TelemetrySample => {
      const isCheckpoint = event.type === "checkpoint_recorded";
      const isRecovery = event.type === "recovery_completed"
        || event.type === "failover_simulation_completed";
      const step = event.metadata?.step;
      const eventCheckpoints = isValidMetric(event.value)
        ? event.value
        : step && /^\d+$/.test(step)
          ? Number(step)
          : null;
      return {
        id: sampleSequence.current++,
        timestamp: event.timestamp,
        kind: "daemon",
        checkpoints: isCheckpoint
          ? eventCheckpoints
          : daemonMetrics?.checkpoints_total ?? null,
        checkpointSample: isCheckpoint,
        latencyMs: isRecovery && isValidMetric(event.value)
          ? event.value
          : isRecovery && isValidMetric(daemonMetrics?.last_failover_ms)
            ? daemonMetrics.last_failover_ms
            : null,
        latencySample: isRecovery,
        status: "Online",
        verifiedRecovery: isRecovery,
        byteOffset: byteOffsetFromEvent(event)
          ?? (event.type === "recovery_completed" && daemonMetrics?.stream_byte_offset != null
            ? String(daemonMetrics.stream_byte_offset)
            : null),
      };
    });

    if (nextSamples.length) {
      setSamples((current) => [...current, ...nextSamples].slice(-SAMPLE_LIMIT));
    }
  }, [checking, status]);

  function addProbeSample(observation: LiveRecoveryObservation) {
    const sample: TelemetrySample = {
      id: sampleSequence.current++,
      timestamp: observation.timestamp,
      kind: "probe",
      checkpoints: observation.checkpointTotal,
      checkpointSample: false,
      latencyMs: observation.latencyMs,
      latencySample: false,
      status: observation.status,
      verifiedRecovery: false,
      byteOffset: null,
    };
    setSamples((current) => [...current, sample].slice(-SAMPLE_LIMIT));
  }

  const hoveredSample = samples.find((sample) => sample.id === hoveredSampleId);
  const activeSample = hoveredSample ?? samples[samples.length - 1] ?? null;
  const maxCheckpoints = Math.max(0, ...samples
    .filter((sample) => sample.checkpointSample)
    .map((sample) => sample.checkpoints ?? 0));
  const maxLatency = Math.max(0, ...samples
    .filter((sample) => sample.latencySample)
    .map((sample) => sample.latencyMs ?? 0));
  const checkpointScaleMax = Math.max(1, Math.ceil(maxCheckpoints / 4) * 4);
  const latencyScaleMax = Math.max(1, Math.ceil(maxLatency * 1.1 * 10) / 10);
  const checkpointPoints = useMemo(
    () => buildPoints(samples, "checkpoints", checkpointScaleMax),
    [samples, checkpointScaleMax],
  );
  const latencyPoints = useMemo(
    () => buildPoints(samples, "latency", latencyScaleMax),
    [samples, latencyScaleMax],
  );
  const checkpointPath = smoothPath(checkpointPoints);
  const latencyPath = smoothPath(latencyPoints);
  const plottedPoints = [
    ...checkpointPoints.map((point) => ({ ...point, series: "checkpoints" as const })),
    ...latencyPoints.map((point) => ({ ...point, series: "latency" as const })),
  ];
  const areaPath = checkpointPoints.length > 1
    ? `${checkpointPath} L ${checkpointPoints[checkpointPoints.length - 1].x} ${PLOT.bottom} L ${checkpointPoints[0].x} ${PLOT.bottom} Z`
    : "";

  return (
    <article className="fp-bento-card fp-live-telemetry-card">
      <header className="fp-bento-card-heading fp-live-telemetry-heading">
        <div>
          <span className="fp-bento-eyebrow">STREAM CONTINUITY</span>
          <h2>Live telemetry</h2>
          <p>Last 20 daemon samples and timed health probes.</p>
        </div>
        <div className="fp-live-telemetry-actions">
          <span className={`fp-live-telemetry-status${status.connected ? " is-online" : ""}`}>
            <i aria-hidden="true" />
            {checking ? "Checking" : status.connected ? "Live feed" : "No live feed"}
          </span>
          <ManualFaultTestButton
            buttonLabel="Test Live Recovery"
            onProbe={addProbeSample}
          />
        </div>
      </header>

      <p className="fp-live-telemetry-note">
        This timed probe checks the local daemon; verified recovery markers come only from daemon events.
      </p>

      <div className="fp-live-telemetry-chart">
        <svg
          viewBox="0 0 760 232"
          role="img"
          aria-label="Live checkpoint and failover latency samples"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#1A73E8" stopOpacity=".28" />
              <stop offset="100%" stopColor="#1A73E8" stopOpacity=".015" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((tick) => {
            const y = PLOT.top + (tick / 4) * (PLOT.bottom - PLOT.top);
            const checkpointValue = Math.round(checkpointScaleMax * (1 - tick / 4));
            const latencyValue = latencyScaleMax * (1 - tick / 4);
            const hasCheckpointSamples = checkpointPoints.length > 0;
            const hasLatencySamples = latencyPoints.length > 0;
            return (
              <g key={tick}>
                <line className="fp-live-telemetry-gridline" x1={PLOT.left} x2={PLOT.right} y1={y} y2={y} />
                <text className="fp-live-telemetry-axis-label" x={PLOT.left - 10} y={y + 3} textAnchor="end">
                  {hasCheckpointSamples ? checkpointValue : "—"}
                </text>
                <text className="fp-live-telemetry-axis-label" x={PLOT.right + 8} y={y + 3}>
                  {hasLatencySamples ? `${latencyValue.toFixed(1)} ms` : "—"}
                </text>
              </g>
            );
          })}
          {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
          {checkpointPoints.length > 1 && (
            <path className="fp-live-telemetry-line" d={checkpointPath} />
          )}
          {latencyPoints.length > 1 && (
            <path className="fp-live-telemetry-line is-latency" d={latencyPath} />
          )}
          {plottedPoints.map(({ sample, x, y, series }) => (
            <circle
              key={`${series}-${sample.id}`}
              className={`fp-live-telemetry-point is-${series}${sample.verifiedRecovery ? " is-recovery" : ""}`}
              cx={x}
              cy={y}
              r={sample.verifiedRecovery ? 5 : 3.5}
              tabIndex={series === "latency" ? 0 : -1}
              aria-label={series === "latency"
                ? `${sample.latencyMs?.toFixed(2)} ms failover latency at ${formatTime(sample.timestamp)}`
                : `${sample.checkpoints} checkpoints at ${formatTime(sample.timestamp)}`}
              onMouseEnter={() => setHoveredSampleId(sample.id)}
              onMouseLeave={() => setHoveredSampleId(null)}
              onFocus={() => setHoveredSampleId(sample.id)}
              onBlur={() => setHoveredSampleId(null)}
            />
          ))}
          <text className="fp-live-telemetry-time-label" x={PLOT.left} y="218">
            {samples.length ? formatTime(samples[0].timestamp) : "Waiting for samples"}
          </text>
          {samples.length > 1 && (
            <text className="fp-live-telemetry-time-label" x={PLOT.right} y="218" textAnchor="end">
              {formatTime(samples[samples.length - 1].timestamp)}
            </text>
          )}
        </svg>
        {!plottedPoints.length && (
          <div className="fp-live-telemetry-empty">
            <div className="fp-live-telemetry-empty-title">
              {checking
                ? "Connecting to the local runtime…"
                : status.connected
                  ? "Waiting for checkpoint events"
                  : "No live runtime data yet"}
            </div>
            <div className="fp-live-telemetry-empty-help">
              Confirm the daemon is reachable at 127.0.0.1:8080, then refresh the dashboard.
            </div>
          </div>
        )}
      </div>

      <div className="fp-live-telemetry-legend" aria-label="Chart legend">
        <div className="fp-live-telemetry-legend-item">
          <i className="is-checkpoints" />
          <span>Checkpoints</span>
        </div>
        <div className="fp-live-telemetry-legend-item">
          <i className="is-recovery" />
          <span>Failover latency</span>
        </div>
      </div>

      {activeSample && (
        <div className="fp-live-telemetry-detail" role="status">
          <div className="fp-live-telemetry-stat">
            <div className="fp-live-telemetry-label">Status</div>
            <div className="fp-live-telemetry-value">
              <strong className={activeSample.status === "Online" ? "is-online" : "is-offline"}>
                {activeSample.status}
              </strong>
            </div>
            <div className="fp-live-telemetry-help">
              {activeSample.kind === "probe" ? "Timed runtime probe" : "Local Go daemon"}
            </div>
          </div>
          <div className="fp-live-telemetry-stat">
            <div className="fp-live-telemetry-label">Checkpoints</div>
            <div className="fp-live-telemetry-value"><strong>{activeSample.checkpoints ?? "—"}</strong></div>
            <div className="fp-live-telemetry-help">Total reported by runtime</div>
          </div>
          <div className="fp-live-telemetry-stat">
            <div className="fp-live-telemetry-label">
              {activeSample.kind === "probe" ? "Probe latency" : "Failover latency"}
            </div>
            <div className="fp-live-telemetry-value">
              <strong>{activeSample.latencyMs === null ? "—" : `${activeSample.latencyMs.toFixed(2)} ms`}</strong>
            </div>
            <div className="fp-live-telemetry-help">
              {activeSample.verifiedRecovery ? "Verified recovery event" : "Most recent measured value"}
            </div>
          </div>
          <div className="fp-live-telemetry-stat">
            <div className="fp-live-telemetry-label">Stream byte offset</div>
            <div className="fp-live-telemetry-value">
              <strong>{formatByteOffset(activeSample.byteOffset)}</strong>
            </div>
            <div className="fp-live-telemetry-help">Provided only when runtime reports it</div>
          </div>
          <time dateTime={activeSample.timestamp}>
            Sample captured {new Date(activeSample.timestamp).toLocaleString()}
          </time>
        </div>
      )}
    </article>
  );
}
