import { NextResponse } from "next/server";
import { isLocalDevelopmentHost } from "@/lib/auth/localDevelopment";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const requestHost = request.headers.get("host") ?? new URL(request.url).host;
  if (!isLocalDevelopmentHost(requestHost)) {
    return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1500);
  try {
    const response = await fetch("http://127.0.0.1:8080/api/v1/simulate-fault", {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: crypto.randomUUID() }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      return NextResponse.json(
        { simulated: false, error: "The local Go daemon could not execute the failover." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (
      !payload
      || typeof payload !== "object"
      || payload.status !== "recovered"
      || payload.simulation !== true
      || typeof payload.latency_ms !== "number"
      || !Number.isFinite(payload.latency_ms)
      || payload.latency_ms < 0
    ) {
      return NextResponse.json(
        { simulated: false, error: "The daemon did not confirm a valid simulated worker transition." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { simulated: false, error: "The local Go daemon is offline." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  } finally {
    clearTimeout(timeout);
  }
}
