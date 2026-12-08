import { describe, expect, it } from "vitest";
import { createShareToken, hashShareToken } from "./share";
import { parseShareAccessResult } from "./shareTypes";
import { isShareToken } from "./types";

describe("shared report capabilities", () => {
  it("generates unique 256-bit URL-safe tokens and stores only their stable hash", () => {
    const first = createShareToken();
    const second = createShareToken();

    expect(isShareToken(first.token)).toBe(true);
    expect(first.token).not.toBe(second.token);
    expect(first.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashShareToken(first.token)).toBe(first.tokenHash);
    expect(first.tokenHash).not.toContain(first.token);
  });

  it("accepts known share states and rejects malformed database responses", () => {
    expect(parseShareAccessResult({ status: "expired" })).toEqual({ status: "expired" });
    expect(parseShareAccessResult({ status: "too_many_attempts" })).toEqual({
      status: "too_many_attempts",
    });
    expect(parseShareAccessResult({
      status: "ok",
      report: { name: "Report", description: "", created_at: "2026-01-01T00:00:00Z" },
    })).not.toBeNull();
    expect(parseShareAccessResult({ status: "ok", report: { name: "missing fields" } })).toBeNull();
    expect(parseShareAccessResult({ status: "unknown" })).toBeNull();
  });
});
