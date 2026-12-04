import { NextResponse, type NextRequest } from "next/server";
import { requireApiUser } from "@/lib/auth/requireAuth";
import { createClient } from "@/lib/supabase/server";
import { isResourceKind } from "@/lib/resources/types";

const RESOURCE_COLUMNS = "id,kind,name,description,created_at";

export async function GET(request: NextRequest) {
  const authorization = await requireApiUser();
  if (!authorization.authenticated) return authorization.response;

  const requestedKind = request.nextUrl.searchParams.get("type");
  if (requestedKind && !isResourceKind(requestedKind)) {
    return NextResponse.json({ error: "Unsupported resource type." }, { status: 400 });
  }

  const supabase = await createClient();
  let query = supabase
    .from("resource_records")
    .select(RESOURCE_COLUMNS)
    .eq("owner_id", authorization.user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (requestedKind && isResourceKind(requestedKind)) {
    query = query.eq("kind", requestedKind);
  }

  const { data, error } = await query;
  if (error) {
    console.error("Could not load owned resources.", error);
    return NextResponse.json({ error: "Could not load resources." }, { status: 500 });
  }

  return NextResponse.json({ resources: data ?? [] });
}

export async function POST(request: NextRequest) {
  const authorization = await requireApiUser();
  if (!authorization.authenticated) return authorization.response;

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
  const kind = payload.kind;
  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  const description = typeof payload.description === "string" ? payload.description.trim() : "";
  if (!isResourceKind(kind)) {
    return NextResponse.json({ error: "Unsupported resource type." }, { status: 400 });
  }
  if (!name || name.length > 160 || description.length > 4000) {
    return NextResponse.json(
      { error: "Name is required (up to 160 characters); description must be at most 4,000 characters." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resource_records")
    .insert({
      owner_id: authorization.user.id,
      kind,
      name,
      description,
    })
    .select(RESOURCE_COLUMNS)
    .single();

  if (error) {
    console.error("Could not create owned resource.", error);
    return NextResponse.json({ error: "Could not create resource." }, { status: 500 });
  }

  return NextResponse.json({ resource: data }, { status: 201 });
}
