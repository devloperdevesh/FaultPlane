export type SharedReportData = {
  name: string;
  description: string;
  created_at: string;
};

export type ShareAccessResult =
  | { status: "ok"; report: SharedReportData }
  | {
      status:
        | "not_found"
        | "revoked"
        | "expired"
        | "password_required"
        | "invalid_password"
        | "too_many_attempts";
    };

const SHARE_STATUSES = [
  "not_found",
  "revoked",
  "expired",
  "password_required",
  "invalid_password",
  "too_many_attempts",
] as const;

export function parseShareAccessResult(value: unknown): ShareAccessResult | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const result = value as Record<string, unknown>;
  if (result.status === "ok") {
    if (!result.report || typeof result.report !== "object" || Array.isArray(result.report)) return null;
    const report = result.report as Record<string, unknown>;
    if (
      typeof report.name !== "string" ||
      typeof report.description !== "string" ||
      typeof report.created_at !== "string"
    ) {
      return null;
    }
    return {
      status: "ok",
      report: {
        name: report.name,
        description: report.description,
        created_at: report.created_at,
      },
    };
  }
  const status = SHARE_STATUSES.find((candidate) => candidate === result.status);
  if (status) return { status };
  return null;
}
