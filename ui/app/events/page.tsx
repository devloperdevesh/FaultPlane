import ResourceList from "@/components/resources/ResourceList";

export default function EventsPage() {
  return (
    <ResourceList
      kind="event"
      description="Record and revisit recovery events using private, directly shareable workspace URLs."
    />
  );
}
