import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { requireApiUser } from "@/lib/auth/requireAuth";
import { createClient } from "@/lib/supabase/server";
import { isLocalDevelopmentHost, LOCAL_DEVELOPMENT_USER_ID } from "@/lib/auth/localDevelopment";
import { isResourceKind } from "@/lib/resources/types";

const RESOURCE_COLUMNS = "id,kind,name,description,created_at";

type ResourceAuthorization =
  | { userId: string; localFallback: boolean }
  | { response: NextResponse };

async function authorizeResourceRequest(request: NextRequest): Promise<ResourceAuthorization> {
  const requestHost = request.headers.get("host") ?? request.nextUrl.host;
  const isLocalDevelopment = isLocalDevelopmentHost(requestHost);
  try {
    const authorization = await requireApiUser();
    if (authorization.authenticated) {
      return { userId: authorization.user.id, localFallback: false };
    }
    if (!isLocalDevelopment) return { response: authorization.response };
  } catch (error) {
    if (!isLocalDevelopment) throw error;
    console.info("Using browser-local resource storage because Supabase auth is unavailable in localhost development.", error);
  }
  return { userId: LOCAL_DEVELOPMENT_USER_ID, localFallback: true };
}

export async function GET(request: NextRequest) {
  const authorization = await authorizeResourceRequest(request);
  if ("response" in authorization) return authorization.response;

  const requestedKind = request.nextUrl.searchParams.get("type");
  if (requestedKind && !isResourceKind(requestedKind)) {
    return NextResponse.json({ error: "Unsupported resource type." }, { status: 400 });
  }
  if (authorization.localFallback) {
    return NextResponse.json({ resources: [], fallback: true }, { headers: { "Cache-Control": "no-store" } });
  }

  const supabase = await createClient();
  let query = supabase
    .from("resource_records")
    .select(RESOURCE_COLUMNS)
    .eq("owner_id", authorization.userId)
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
  const authorization = await authorizeResourceRequest(request);
  if ("response" in authorization) return authorization.response;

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

  if (authorization.localFallback) {
    return NextResponse.json({
      resource: {
        id: randomUUID(),
        kind,
        name,
        description,
        created_at: new Date().toISOString(),
      },
      fallback: true,
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resource_records")
    .insert({
      owner_id: authorization.userId,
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
