import { randomBytes, randomUUID, webcrypto } from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/requireAuth";
import { createClient } from "@/lib/supabase/server";
import { isLocalDevelopmentHost, LOCAL_DEVELOPMENT_USER_ID } from "@/lib/auth/localDevelopment";

const KEY_COLUMNS = "id,user_id,name,key_prefix,created_at,revoked_at";
type RuntimeKeyAuthorization =
  | { userId: string; localFallback: boolean }
  | { response: NextResponse };

function isRuntimeKeyTableMissing(error: { code?: string; message?: string }) {
  return error.code === "42P01"
    || error.code === "PGRST205"
    || (error.message?.includes("runtime_api_keys") === true
      && (error.message.includes("does not exist") || error.message.includes("not found")));
}

async function authorizeRuntimeKeyRequest(request: Request): Promise<RuntimeKeyAuthorization> {
  const requestHost = request.headers.get("host") ?? new URL(request.url).host;
  const isLocalDevelopment = isLocalDevelopmentHost(requestHost);
  if (!isLocalDevelopment) {
    const authorization = await requireApiUser();
    return authorization.authenticated
      ? { userId: authorization.user.id, localFallback: false }
      : { response: authorization.response };
  }

  try {
    const authorization = await requireApiUser();
    if (authorization.authenticated) {
      return { userId: authorization.user.id, localFallback: false };
    }
  } catch (error) {
    console.info("Using local API key storage because Supabase auth is unavailable in localhost development.", error);
  }
  return { userId: LOCAL_DEVELOPMENT_USER_ID, localFallback: true };
}

export async function GET(request: Request) {
  const authorization = await authorizeRuntimeKeyRequest(request);
  if ("response" in authorization) return authorization.response;
  if (authorization.localFallback) {
    return NextResponse.json({ keys: [], fallback: true }, { headers: { "Cache-Control": "no-store" } });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("runtime_api_keys")
    .select(KEY_COLUMNS)
    .eq("user_id", authorization.userId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    if (isRuntimeKeyTableMissing(error)) {
      return NextResponse.json({ keys: [], fallback: true }, { headers: { "Cache-Control": "no-store" } });
    }
    console.error("Could not load runtime API keys.", error);
    return NextResponse.json({ error: "Could not load runtime API keys." }, { status: 500 });
  }

  return NextResponse.json({ keys: data ?? [], fallback: false }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const authorization = await authorizeRuntimeKeyRequest(request);
  if ("response" in authorization) return authorization.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  }

  const requestedName = (payload as Record<string, unknown>).name;
  const name = typeof requestedName === "string" ? requestedName.trim() : "Runtime API Key";
  if (!name || name.length > 100) {
    return NextResponse.json({ error: "Key name is required and must be at most 100 characters." }, { status: 400 });
  }

  const key = `fp_live_${randomBytes(12).toString("hex")}`;
  const keyDigest = await webcrypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  const metadata = {
    id: randomUUID(),
    user_id: authorization.userId,
    name,
    key_prefix: `${key.slice(0, 14)}...`,
    key_hash: Buffer.from(keyDigest).toString("hex"),
    created_at: new Date().toISOString(),
    revoked_at: null,
  };
  if (authorization.localFallback) {
    return NextResponse.json({ key, keyRecord: metadata, fallback: true }, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("runtime_api_keys")
    .insert(metadata)
    .select(KEY_COLUMNS)
    .single();

  if (error) {
    if (isRuntimeKeyTableMissing(error)) {
      return NextResponse.json({
        key,
        keyRecord: metadata,
        fallback: true,
      }, { status: 201, headers: { "Cache-Control": "no-store" } });
    }
    console.error("Could not create runtime API key.", error);
    return NextResponse.json({ error: "Could not create runtime API key." }, { status: 500 });
  }

  return NextResponse.json({ key, keyRecord: data, fallback: false }, {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function DELETE(request: Request) {
  const authorization = await authorizeRuntimeKeyRequest(request);
  if ("response" in authorization) return authorization.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  }

  const id = (payload as Record<string, unknown>).id;
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "A valid runtime key ID is required." }, { status: 400 });
  }

  const revokedAt = new Date().toISOString();
  if (authorization.localFallback) {
    return NextResponse.json({ ok: true, fallback: true, revoked_at: revokedAt }, {
      headers: { "Cache-Control": "no-store" },
    });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("runtime_api_keys")
    .update({ revoked_at: revokedAt })
    .eq("id", id)
    .eq("user_id", authorization.userId)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();

  if (error) {
    if (isRuntimeKeyTableMissing(error)) {
      return NextResponse.json({ ok: true, fallback: true, revoked_at: revokedAt }, {
        headers: { "Cache-Control": "no-store" },
      });
    }
    console.error("Could not revoke runtime API key.", error);
    return NextResponse.json({ error: "Could not revoke runtime API key." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Runtime API key was not found or is already revoked." }, { status: 404 });

  return NextResponse.json({ ok: true, fallback: false, revoked_at: revokedAt }, {
    headers: { "Cache-Control": "no-store" },
  });
}
