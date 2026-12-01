import ResourceList from "@/components/resources/ResourceList";

export default function WorkloadsPage() {
  return (
    <ResourceList
      kind="workload"
      description="Keep private workload records and open them directly from a stable workspace URL."
    />
  );
}
