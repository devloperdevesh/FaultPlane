import ResourceDetailPage from "@/components/resources/ResourceDetailPage";

export const dynamic = "force-dynamic";

export default async function ClusterDetailPage({
  params,
}: {
  params: Promise<{ clusterId: string }>;
}) {
  const { clusterId } = await params;
  return <ResourceDetailPage id={clusterId} kind="cluster" />;
}
