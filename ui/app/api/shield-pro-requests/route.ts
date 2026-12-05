import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/requireAuth";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const authorization = await requireApiUser();
  if (!authorization.authenticated) return authorization.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  }

  const nodes = (payload as Record<string, unknown>).nodes;
  if (!Number.isInteger(nodes) || typeof nodes !== "number" || nodes < 1 || nodes > 50) {
    return NextResponse.json({ error: "GPU node count must be an integer from 1 to 50." }, { status: 400 });
  }

  const monthlyPrice = 299 + nodes * 29;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shield_pro_requests")
    .insert({
      user_id: authorization.user.id,
      node_count: nodes,
      quoted_monthly_usd: monthlyPrice,
    })
    .select("id,created_at")
    .single();

  if (error) {
    console.error("Could not save Shield Pro request.", error.code, error.message);
    return NextResponse.json({ error: "Could not save your Shield Pro request." }, { status: 500 });
  }

  return NextResponse.json({
    request: {
      id: data.id,
      created_at: data.created_at,
      nodes,
      monthly_price_usd: monthlyPrice,
    },
  }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
