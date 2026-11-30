import type {
  HardwareProfileResponse,
  ComplianceLedgerResponse,
  DashboardMetrics,
  RuntimeWorker,
  TelemetryResponse,
  LogsResponse,
  NetworkEventsResponse,
  TopologySnapshot,
  HealthResponse,
  EbpfStatusResponse,
  EbpfHooksResponse,
  EbpfEventsResponse,
  BufferPoolSnapshot,
  ChaosInjectionRequest,
  ChaosEventRecord,
  ChaosHistoryResponse,
} from "./types";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080").replace(/\/+$/, "");

function joinUrl(endpoint: string): string {
  return `${API_URL}/${endpoint.replace(/^\/+/, "")}`;
}

async function request<T>(endpoint: string, init?: RequestInit): Promise<T> {
  const response = await fetch(joinUrl(endpoint), {
    ...init,
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new Error(
      `FaultPlane API request failed: ${response.status} ${response.statusText}`,
    );
  }

  return response.json() as Promise<T>;
}

export function getApiUrl(): string {
  return API_URL;
}

export async function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>("/health");
}

export async function getMetrics(): Promise<DashboardMetrics> {
  return request<DashboardMetrics>("/api/metrics");
}

export async function getWorkers(signal?: AbortSignal): Promise<RuntimeWorker[]> {
  return request<RuntimeWorker[]>("/api/workers", { signal });
}

export async function getTelemetry(signal?: AbortSignal): Promise<TelemetryResponse> {
  return request<TelemetryResponse>("/api/telemetry", { signal });
}

export async function getLogs(): Promise<LogsResponse> {
  return request<LogsResponse>("/api/logs");
}

export async function getNetworkEvents(): Promise<NetworkEventsResponse> {
  return request<NetworkEventsResponse>("/api/network/events");
}

export async function getTopology(signal?: AbortSignal): Promise<TopologySnapshot> {
  return request<TopologySnapshot>("/api/topology", { signal });
}

export async function getEbpfStatus(): Promise<EbpfStatusResponse> {
  return request<EbpfStatusResponse>("/api/ebpf/status");
}

export async function getEbpfEvents(): Promise<EbpfEventsResponse> {
  return request<EbpfEventsResponse>("/api/ebpf/events");
}

export async function getEbpfHooks(): Promise<EbpfHooksResponse> {
  return request<EbpfHooksResponse>("/api/ebpf/hooks");
}


export async function getComplianceLedger(signal?: AbortSignal): Promise<ComplianceLedgerResponse> {
  return request<ComplianceLedgerResponse>("/api/compliance/ledger", { signal });
}

export async function getHardwareStatus(): Promise<HardwareProfileResponse> {
  return request<HardwareProfileResponse>("/api/hardware/status");
}
export async function getMemoryMatrix(signal?: AbortSignal): Promise<BufferPoolSnapshot> {
  return request<BufferPoolSnapshot>("/api/memory/matrix", { signal });
}

export async function injectChaos(req: ChaosInjectionRequest): Promise<ChaosEventRecord> {
  return request<ChaosEventRecord>("/api/chaos/inject", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
}

export async function getChaosHistory(): Promise<ChaosHistoryResponse> {
  return request<ChaosHistoryResponse>("/api/chaos/history");
}

export type {
  DashboardMetrics,
  RuntimeWorker,
  TelemetryEvent,
  TelemetryResponse,
  LogsResponse,
  NetworkEventsResponse,
  TopologySnapshot,
  TopologyNode,
  TopologyConnection,
  HealthResponse,
  EbpfStatusResponse,
  EbpfHook,
  EbpfHooksResponse,
  EbpfEvent,
  EbpfEventsResponse,
  BufferPoolSnapshot,
  SlotSnapshot,
  ChaosScenario,
  ChaosInjectionRequest,
  ChaosEventRecord,
  ChaosHistoryResponse,
} from './types';
