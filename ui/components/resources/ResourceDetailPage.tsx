import { notFound } from "next/navigation";
import RoutePage from "@/components/layout/RoutePage";
import { createClient } from "@/lib/supabase/server";
import type { ResourceKind } from "@/lib/resources/types";
import { isUuid, parseResourceRecord } from "@/lib/resources/types";
import ResourceDetail from "./ResourceDetail";
import ShareReportControls from "./ShareReportControls";

const RESOURCE_LABELS: Record<ResourceKind, string> = {
  cluster: "Cluster",
  workload: "Workload",
  event: "Event",
  report: "Report",
};

export default async function ResourceDetailPage({
  id,
  kind,
}: {
  id: string;
  kind: ResourceKind;
}) {
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resource_records")
    .select("id,kind,name,description,created_at")
    .eq("id", id)
    .eq("kind", kind)
    .maybeSingle();

  if (error) {
    console.error("Could not load owned resource detail.", error);
    throw new Error("Could not load this resource.");
  }
  const resource = parseResourceRecord(data);
  if (!resource || resource.kind !== kind) notFound();

  const label = RESOURCE_LABELS[kind];
  return (
    <RoutePage
      eyebrow={`${label} detail`}
      title={resource.name}
      description={`Private ${label.toLowerCase()} record in your workspace.`}
    >
      <ResourceDetail resource={resource} />
      {kind === "report" && <ShareReportControls reportId={resource.id} />}
    </RoutePage>
  );
}
