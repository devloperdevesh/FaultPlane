import { NextResponse } from "next/server";
import { isUuid } from "@/lib/resources/types";
import { requireApiUser } from "@/lib/auth/requireAuth";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ shareId: string }> },
) {
  const authorization = await requireApiUser();
  if (!authorization.authenticated) return authorization.response;

  const { shareId } = await params;
  if (!isUuid(shareId)) {
    return NextResponse.json({ error: "Share not found." }, { status: 404 });
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_report_share", {
    p_share_id: shareId,
  });
  if (error) {
    if (error.code === "P0002") {
      return NextResponse.json({ error: "Share not found." }, { status: 404 });
    }
    console.error("Could not revoke report share.", error);
    return NextResponse.json({ error: "Could not revoke report share." }, { status: 500 });
  }

  return new NextResponse(null, { status: 204 });
}
