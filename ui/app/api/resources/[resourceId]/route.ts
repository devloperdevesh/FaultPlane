import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/requireAuth";
import { isUuid } from "@/lib/resources/types";
import { createClient } from "@/lib/supabase/server";

const RESOURCE_COLUMNS = "id,kind,name,description,created_at";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ resourceId: string }> },
) {
  const authorization = await requireApiUser();
  if (!authorization.authenticated) return authorization.response;

  const { resourceId } = await params;
  if (!isUuid(resourceId)) {
    return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resource_records")
    .select(RESOURCE_COLUMNS)
    .eq("owner_id", authorization.user.id)
    .eq("id", resourceId)
    .maybeSingle();

  if (error) {
    console.error("Could not load owned resource.", error);
    return NextResponse.json({ error: "Could not load resource." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  }

  return NextResponse.json({ resource: data });
}
