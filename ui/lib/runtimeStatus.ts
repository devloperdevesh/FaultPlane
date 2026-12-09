export type DaemonMetrics = {
  status: string;
  service: string;
  uptime_seconds: number | null;
  active_sessions: number | null;
  checkpoints_total: number;
  failovers_total: number;
  last_failover_ms: number | null;
  failover_ms: number | null;
  stream_byte_offset: number | null;
  tokens_preserved: number | null;
  worker_status: string | null;
  requests: number;
  workers: number;
  recoveries: number;
  latency: number;
  cpu: number;
  memory: number;
  updated_at: string;
};

export type DaemonHardware = {
  has_avx512f: boolean;
  has_avx512bw: boolean;
  has_avx512cd: boolean;
  has_avx512dq: boolean;
  has_avx512vl: boolean;
  cgo_available: boolean;
  active_track: string;
  vector_bits: number;
  parallel_lanes: number;
};

export type RuntimeEvent = {
  type: string;
  timestamp: string;
  value?: number;
  metadata?: Record<string, string>;
};

export type RuntimeWorker = {
  id: string;
  status: string;
  region?: string;
  cpu: number;
  memory: number;
};

export type RuntimeStatus =
  | { connected: false; metrics: null; error?: string }
  | {
      connected: true;
      metrics: DaemonMetrics;
      events: RuntimeEvent[] | null;
      workers: RuntimeWorker[] | null;
      hardware?: DaemonHardware;
    };

export async function fetchRuntimeStatus(signal?: AbortSignal): Promise<RuntimeStatus> {
  const response = await fetch("/api/runtime/status", {
    cache: "no-store",
    credentials: "same-origin",
    signal,
  });
  if (!response.ok) {
    throw new Error(`Runtime status request failed: ${response.status}`);
  }
  return response.json() as Promise<RuntimeStatus>;
}
