import ResourceDetailPage from "@/components/resources/ResourceDetailPage";

export const dynamic = "force-dynamic";

export default async function WorkloadDetailPage({
  params,
}: {
  params: Promise<{ workloadId: string }>;
}) {
  const { workloadId } = await params;
  return <ResourceDetailPage id={workloadId} kind="workload" />;
}
