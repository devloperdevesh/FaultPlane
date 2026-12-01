import ResourceList from "@/components/resources/ResourceList";

export default function ReportsPage() {
  return (
    <ResourceList
      kind="report"
      description="Create private reports and optionally share them using expiring, revocable links."
    />
  );
}
