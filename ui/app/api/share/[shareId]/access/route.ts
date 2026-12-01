import { NextResponse } from "next/server";
import { hashShareToken } from "@/lib/resources/share";
import { isShareToken } from "@/lib/resources/types";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const SHARE_STATUSES = new Set([
  "ok",
  "not_found",
  "revoked",
  "expired",
  "password_required",
  "invalid_password",
  "too_many_attempts",
]);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ shareId: string }> },
) {
  const { shareId } = await params;
  if (!isShareToken(shareId)) {
    return NextResponse.json({ status: "not_found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  }

  const password = (body as Record<string, unknown>).password;
  if (password !== undefined && password !== null && typeof password !== "string") {
    return NextResponse.json({ error: "Password must be text." }, { status: 400 });
  }
  if (typeof password === "string" && password.length > 128) {
    return NextResponse.json({ error: "Password is too long." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("access_report_share", {
    p_token_hash: hashShareToken(shareId),
    p_password: typeof password === "string" ? password : null,
  });
  if (error) {
    console.error("Could not access shared report.", error);
    return NextResponse.json({ error: "Could not access shared report." }, { status: 500 });
  }

  if (!data || typeof data !== "object" || !("status" in data)) {
    console.error("Shared report access returned an invalid response.");
    return NextResponse.json({ error: "Could not access shared report." }, { status: 500 });
  }
  const result = data as { status: unknown };
  if (typeof result.status !== "string" || !SHARE_STATUSES.has(result.status)) {
    console.error("Shared report access returned an unknown status.");
    return NextResponse.json({ error: "Could not access shared report." }, { status: 500 });
  }

  return NextResponse.json(data);
}
