import { notFound } from "next/navigation";
import SharedReport from "@/components/resources/SharedReport";
import { hashShareToken } from "@/lib/resources/share";
import { parseShareAccessResult } from "@/lib/resources/shareTypes";
import { isShareToken } from "@/lib/resources/types";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function SharedReportPage({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  const { shareId } = await params;
  if (!isShareToken(shareId)) notFound();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("access_report_share", {
    p_token_hash: hashShareToken(shareId),
    p_password: null,
  });
  if (error) {
    console.error("Could not load shared report.", error);
    throw new Error("Could not load this shared report.");
  }

  const result = parseShareAccessResult(data);
  if (!result) {
    console.error("Shared report access returned an invalid response.");
    throw new Error("Could not load this shared report.");
  }
  if (result.status === "not_found") notFound();

  return <SharedReport shareId={shareId} initialResult={result} />;
}
