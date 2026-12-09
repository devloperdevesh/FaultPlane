import { NextResponse } from "next/server";
import { isLocalDevelopmentHost } from "@/lib/auth/localDevelopment";
import type {
  DaemonHardware,
  DaemonMetrics,
  RuntimeEvent,
  RuntimeWorker,
} from "@/lib/runtimeStatus";

export const dynamic = "force-dynamic";

const DAEMON_ORIGIN = "http://127.0.0.1:8080";
const HEALTH_TIMEOUT_MS = 1500;
const OPTIONAL_TIMEOUT_MS = 500;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function optionalNumber(value: Record<string, unknown>, key: string): number | null {
  return numberOrNull(value[key]);
}

function parseMetrics(
  health: unknown,
  value: unknown,
): DaemonMetrics | null {
  if (!isRecord(health) || health.status !== "healthy" || typeof health.service !== "string") {
    return null;
  }
  if (!isRecord(value)) return null;

  const requests = numberOrNull(value.requests);
  const workers = numberOrNull(value.workers);
  const recoveries = numberOrNull(value.recoveries);
  const checkpoints = numberOrNull(value.checkpoints_total)
    ?? numberOrNull(value.checkpoints)
    ?? optionalNumber(health, "checkpoints_total");
  const activeSessions = optionalNumber(value, "active_sessions")
    ?? optionalNumber(health, "active_sessions");
  const failovers = optionalNumber(value, "failovers_total")
    ?? optionalNumber(health, "failovers_total");
  const tokensPreserved = optionalNumber(value, "tokens_preserved");
  const lastFailoverMs = optionalNumber(value, "last_failover_ms")
    ?? optionalNumber(value, "failover_ms")
    ?? optionalNumber(health, "last_failover_ms");
  const streamByteOffset = optionalNumber(value, "stream_byte_offset")
    ?? optionalNumber(health, "stream_byte_offset");
  const latency = numberOrNull(value.latency);
  const cpu = numberOrNull(value.cpu);
  const memory = numberOrNull(value.memory);
  if (
    requests === null
    || workers === null
    || recoveries === null
    || checkpoints === null
    || failovers === null
    || latency === null
    || cpu === null
    || memory === null
  ) return null;
  if (typeof value.updated_at !== "string") return null;

  return {
    status: health.status,
    service: health.service,
    uptime_seconds: optionalNumber(health, "uptime_seconds"),
    active_sessions: activeSessions,
    checkpoints_total: checkpoints,
    failovers_total: failovers,
    last_failover_ms: lastFailoverMs,
    failover_ms: lastFailoverMs,
    stream_byte_offset: streamByteOffset,
    tokens_preserved: tokensPreserved,
    worker_status: typeof value.worker_status === "string" ? value.worker_status : null,
    requests,
    workers,
    recoveries,
    latency,
    cpu,
    memory,
    updated_at: value.updated_at,
  };
}

function parseHardware(value: unknown): DaemonHardware | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.has_avx512f !== "boolean"
    || typeof value.has_avx512bw !== "boolean"
    || typeof value.has_avx512cd !== "boolean"
    || typeof value.has_avx512dq !== "boolean"
    || typeof value.has_avx512vl !== "boolean"
    || typeof value.cgo_available !== "boolean"
  ) return null;
  const vectorBits = numberOrNull(value.vector_bits);
  const parallelLanes = numberOrNull(value.parallel_lanes);
  if (
    typeof value.active_track !== "string"
    || vectorBits === null
    || parallelLanes === null
  ) {
    return null;
  }

  return {
    has_avx512f: value.has_avx512f,
    has_avx512bw: value.has_avx512bw,
    has_avx512cd: value.has_avx512cd,
    has_avx512dq: value.has_avx512dq,
    has_avx512vl: value.has_avx512vl,
    cgo_available: value.cgo_available,
    active_track: value.active_track,
    vector_bits: vectorBits,
    parallel_lanes: parallelLanes,
  };
}

function parseEvents(value: unknown): RuntimeEvent[] | null {
  if (!isRecord(value)) return null;
  const entries = Array.isArray(value.recent_events)
    ? value.recent_events
    : Array.isArray(value.logs)
      ? value.logs
      : value.events;
  if (!Array.isArray(entries)) return null;

  const events: RuntimeEvent[] = [];
  for (const entry of entries) {
    if (!isRecord(entry) || typeof entry.type !== "string" || typeof entry.timestamp !== "string") {
      return null;
    }
    if (
      entry.value !== undefined
      && numberOrNull(entry.value) === null
    ) return null;
    if (
      entry.metadata !== undefined
      && (!isRecord(entry.metadata) || Object.values(entry.metadata).some((item) => typeof item !== "string"))
    ) return null;

    events.push({
      type: entry.type,
      timestamp: entry.timestamp,
      ...(typeof entry.value === "number" ? { value: entry.value } : {}),
      ...(isRecord(entry.metadata) ? { metadata: entry.metadata as Record<string, string> } : {}),
    });
  }
  return events;
}

function parseWorkers(value: unknown): RuntimeWorker[] | null {
  if (!Array.isArray(value)) return null;
  const workers: RuntimeWorker[] = [];
  for (const worker of value) {
    if (
      !isRecord(worker)
      || typeof worker.id !== "string"
      || typeof worker.status !== "string"
      || numberOrNull(worker.cpu) === null
      || numberOrNull(worker.memory) === null
      || (worker.region !== undefined && typeof worker.region !== "string")
    ) return null;
    const cpu = numberOrNull(worker.cpu);
    const memory = numberOrNull(worker.memory);
    if (cpu === null || memory === null) return null;
    workers.push({
      id: worker.id,
      status: worker.status,
      ...(typeof worker.region === "string" ? { region: worker.region } : {}),
      cpu,
      memory,
    });
  }
  return workers;
}

async function fetchOptionalJson(path: string, signal: AbortSignal): Promise<unknown> {
  try {
    const response = await fetch(`${DAEMON_ORIGIN}${path}`, {
      cache: "no-store",
      redirect: "error",
      signal,
    });
    return response.ok ? await response.json() as unknown : null;
  } catch {
    return null;
  }
}

function offlineResponse(error: string) {
  return NextResponse.json(
    { connected: false, metrics: null, error },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: Request) {
  const requestHost = request.headers.get("host") ?? new URL(request.url).host;
  if (!isLocalDevelopmentHost(requestHost)) {
    return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const coreController = new AbortController();
  const optionalController = new AbortController();
  const coreTimeout = setTimeout(() => coreController.abort(), HEALTH_TIMEOUT_MS);
  const optionalTimeout = setTimeout(() => optionalController.abort(), OPTIONAL_TIMEOUT_MS);
  try {
    const [healthResponse, metricsResponse, eventsPayload, workersPayload, hardwarePayload] = await Promise.all([
      fetch(`${DAEMON_ORIGIN}/health`, {
        cache: "no-store",
        redirect: "error",
        signal: coreController.signal,
      }),
      fetch(`${DAEMON_ORIGIN}/metrics`, {
        cache: "no-store",
        redirect: "error",
        signal: coreController.signal,
      }),
      fetchOptionalJson("/api/logs", optionalController.signal),
      fetchOptionalJson("/api/workers", optionalController.signal),
      fetchOptionalJson("/api/hardware/status", optionalController.signal),
    ]);

    if (!healthResponse.ok || !metricsResponse.ok) {
      return offlineResponse("The local Go daemon health or metrics endpoint is unavailable.");
    }
    const [healthPayload, metricsPayload]: [unknown, unknown] = await Promise.all([
      healthResponse.json(),
      metricsResponse.json(),
    ]);
    const metrics = parseMetrics(healthPayload, metricsPayload);
    if (!metrics) {
      return offlineResponse("The local Go daemon returned incomplete or invalid telemetry.");
    }

    const hardware = parseHardware(hardwarePayload);
    const daemonEvents = parseEvents(metricsPayload);
    const loggedEvents = parseEvents(eventsPayload);
    const loggedRuntimeEvents = loggedEvents?.filter((event) =>
      event.type === "checkpoint_recorded"
      || event.type === "recovery_completed"
      || event.type === "failover_simulation_completed"
      || event.type === "worker_failed"
      || event.type === "worker_recovered",
    );
    const events = loggedRuntimeEvents && loggedRuntimeEvents.length > 0
      ? loggedRuntimeEvents
      : daemonEvents ?? loggedEvents;
    return NextResponse.json({
      connected: true,
      metrics,
      events,
      workers: parseWorkers(workersPayload),
      ...(hardware ? { hardware } : {}),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    const timedOut = coreController.signal.aborted;
    coreController.abort();
    return offlineResponse(
      timedOut
        ? "The local Go daemon did not respond before the health check timed out."
        : "Could not reach the local Go daemon.",
    );
  } finally {
    clearTimeout(coreTimeout);
    clearTimeout(optionalTimeout);
  }
}
