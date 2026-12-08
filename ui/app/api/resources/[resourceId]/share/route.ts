import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/requireAuth";
import { createShareToken } from "@/lib/resources/share";
import { isUuid } from "@/lib/resources/types";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const VALID_EXPIRY_DAYS = new Set([1, 7, 30]);

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ resourceId: string }> },
) {
  const authorization = await requireApiUser();
  if (!authorization.authenticated) return authorization.response;

  const { resourceId } = await params;
  if (!isUuid(resourceId)) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  const supabase = await createClient();
  const { data: report, error: reportError } = await supabase
    .from("resource_records")
    .select("id")
    .eq("id", resourceId)
    .eq("kind", "report")
    .maybeSingle();
  if (reportError) {
    console.error("Could not verify report ownership.", reportError);
    return NextResponse.json({ error: "Could not load report shares." }, { status: 500 });
  }
  if (!report) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  const { data, error } = await supabase
    .from("report_shares")
    .select("id,created_at,expires_at,revoked_at")
    .eq("report_id", resourceId)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Could not load report shares.", error);
    return NextResponse.json({ error: "Could not load report shares." }, { status: 500 });
  }

  return NextResponse.json({ shares: data ?? [] });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ resourceId: string }> },
) {
  const authorization = await requireApiUser();
  if (!authorization.authenticated) return authorization.response;

  const { resourceId } = await params;
  if (!isUuid(resourceId)) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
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

  const payload = body as Record<string, unknown>;
  const expiryDays = payload.expiryDays ?? 7;
  const password = payload.password;
  if (typeof expiryDays !== "number" || !VALID_EXPIRY_DAYS.has(expiryDays)) {
    return NextResponse.json({ error: "Choose an expiry of 1, 7, or 30 days." }, { status: 400 });
  }
  if (
    password !== undefined &&
    password !== null &&
    password !== "" &&
    (typeof password !== "string" || password.length < 8 || password.length > 128)
  ) {
    return NextResponse.json({ error: "Share passwords must be 8 to 128 characters." }, { status: 400 });
  }

  const { token, tokenHash } = createShareToken();
  const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString();
  const supabase = await createClient();
  const { data: shareId, error } = await supabase.rpc("create_report_share", {
    p_report_id: resourceId,
    p_token_hash: tokenHash,
    p_expires_at: expiresAt,
    p_password: typeof password === "string" && password ? password : null,
  });

  if (error) {
    if (error.code === "P0002") {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }
    console.error("Could not create report share.", error);
    return NextResponse.json({ error: "Could not create report share." }, { status: 500 });
  }
  if (typeof shareId !== "string" || !isUuid(shareId)) {
    console.error("Report share creation returned an invalid share identifier.");
    return NextResponse.json({ error: "Could not create report share." }, { status: 500 });
  }

  return NextResponse.json({
    shareUrl: new URL(`/share/${token}`, new URL(request.url).origin).toString(),
    shareId,
    expiresAt,
  }, { status: 201 });
}
