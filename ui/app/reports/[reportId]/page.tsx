import ResourceDetailPage from "@/components/resources/ResourceDetailPage";

export const dynamic = "force-dynamic";

export default async function ReportDetailPage({
  params,
}: {
  params: Promise<{ reportId: string }>;
}) {
  const { reportId } = await params;
  return <ResourceDetailPage id={reportId} kind="report" />;
}
