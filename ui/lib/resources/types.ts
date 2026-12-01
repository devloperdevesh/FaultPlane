export const RESOURCE_KINDS = ["cluster", "workload", "event", "report"] as const;

export type ResourceKind = (typeof RESOURCE_KINDS)[number];

export type ResourceRecord = {
  id: string;
  kind: ResourceKind;
  name: string;
  description: string;
  created_at: string;
};

export function isResourceKind(value: unknown): value is ResourceKind {
  return typeof value === "string" && RESOURCE_KINDS.some((kind) => kind === value);
}

export function parseResourceRecord(value: unknown): ResourceRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.id !== "string" ||
    !isUuid(record.id) ||
    !isResourceKind(record.kind) ||
    typeof record.name !== "string" ||
    typeof record.description !== "string" ||
    typeof record.created_at !== "string"
  ) {
    return null;
  }
  return {
    id: record.id,
    kind: record.kind,
    name: record.name,
    description: record.description,
    created_at: record.created_at,
  };
}

export function parseResourceList(value: unknown): ResourceRecord[] | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const resources = (value as Record<string, unknown>).resources;
  if (!Array.isArray(resources)) return null;
  const parsed = resources.map(parseResourceRecord);
  return parsed.some((resource) => resource === null)
    ? null
    : parsed.filter((resource): resource is ResourceRecord => resource !== null);
}

export function parseResourceResponse(value: unknown): ResourceRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return parseResourceRecord((value as Record<string, unknown>).resource);
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function isShareToken(value: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(value);
}
