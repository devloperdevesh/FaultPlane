import ResourceDetailPage from "@/components/resources/ResourceDetailPage";

export const dynamic = "force-dynamic";

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <ResourceDetailPage id={eventId} kind="event" />;
}
