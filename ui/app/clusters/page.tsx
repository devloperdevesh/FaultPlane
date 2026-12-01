import ResourceList from "@/components/resources/ResourceList";

export default function ClustersPage() {
  return (
    <ResourceList
      kind="cluster"
      description="Register clusters in your workspace and open a stable, private link to each record."
    />
  );
}
