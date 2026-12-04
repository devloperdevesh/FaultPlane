"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, Boxes, FileText, Workflow } from "lucide-react";
import {
  parseResourceList,
  parseResourceResponse,
  type ResourceKind,
  type ResourceRecord,
} from "@/lib/resources/types";

const RESOURCE_LABELS: Record<ResourceKind, { singular: string; plural: string; path: string }> = {
  cluster: { singular: "Cluster", plural: "Clusters", path: "clusters" },
  workload: { singular: "Workload", plural: "Workloads", path: "workloads" },
  event: { singular: "Event", plural: "Events", path: "events" },
  report: { singular: "Report", plural: "Reports", path: "reports" },
};
const RESOURCE_ICONS = {
  cluster: Boxes,
  workload: Workflow,
  event: Activity,
  report: FileText,
} as const;

type Props = {
  kind: ResourceKind;
  description: string;
};

function responseError(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string") {
    return payload.error;
  }
  return fallback;
}

export default function ResourceList({ kind, description }: Props) {
  const resourceLabels = RESOURCE_LABELS[kind];
  const ResourceIcon = RESOURCE_ICONS[kind];
  const [resources, setResources] = useState<ResourceRecord[]>([]);
  const [name, setName] = useState("");
  const [resourceDescription, setResourceDescription] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function loadResources() {
      try {
        const response = await fetch(`/api/resources?type=${kind}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload: unknown = await response.json();
        if (!response.ok) {
          throw new Error(responseError(payload, `Could not load ${resourceLabels.plural.toLowerCase()}.`));
        }
        const records = parseResourceList(payload);
        if (!records) throw new Error("The server returned an invalid resource list.");
        setResources(records);
      } catch (caught) {
        if (!controller.signal.aborted) {
          setError(caught instanceof Error ? caught.message : "Could not load resources.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    void loadResources();
    return () => controller.abort();
  }, [kind, resourceLabels.plural]);

  async function createResource(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsCreating(true);
    setError("");
    try {
      const response = await fetch("/api/resources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, name, description: resourceDescription }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        throw new Error(responseError(payload, `Could not create ${resourceLabels.singular.toLowerCase()}.`));
      }
      const resource = parseResourceResponse(payload);
      if (!resource || resource.kind !== kind) {
        throw new Error("The server returned an invalid resource.");
      }
      setResources((current) => [resource, ...current]);
      setName("");
      setResourceDescription("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create resource.");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <section className="fp-page fp-resource-list-page">
      <header className="fp-page-heading">
        <div>
          <div className="fp-eyebrow">Workspace resources</div>
          <h1>{resourceLabels.plural}</h1>
          <p>{description}</p>
        </div>
      </header>

      <form className="fp-resource-create" onSubmit={createResource}>
        <h2>Create a {resourceLabels.singular.toLowerCase()}</h2>
        <label>
          Name
          <input
            id="resource-name"
            required
            maxLength={160}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={`${resourceLabels.singular} name`}
          />
        </label>
        <label>
          Description
          <textarea
            maxLength={4000}
            rows={3}
            value={resourceDescription}
            onChange={(event) => setResourceDescription(event.target.value)}
            placeholder="Optional notes for your workspace"
          />
        </label>
        <button className="fp-primary-button" type="submit" disabled={isCreating}>
          {isCreating ? "Saving..." : `Create ${resourceLabels.singular.toLowerCase()}`}
        </button>
      </form>

      {error && <p className="fp-resource-message error" role="alert">{error}</p>}

      <section className="fp-resource-list">
        <header>
          <div>
            <h2>Your {resourceLabels.plural.toLowerCase()}</h2>
            <p>These records are stored in your authenticated workspace.</p>
          </div>
          {!isLoading && <span>{resources.length} total</span>}
        </header>
        {isLoading ? (
          <p className="fp-resource-empty" role="status">Loading {resourceLabels.plural.toLowerCase()}…</p>
        ) : resources.length === 0 ? (
          <div className="fp-resource-empty-state">
            <span className="fp-empty-icon blue"><ResourceIcon size={20} /></span>
            <div>
              <h3>{kind === "cluster" ? "Your GPU workspace starts here" : `No ${resourceLabels.plural.toLowerCase()} yet`}</h3>
              <p>{kind === "cluster" ? "Create your first cluster record to organize runtime setup in this workspace." : `Create your first ${resourceLabels.singular.toLowerCase()} to add it to this workspace.`}</p>
            </div>
            <button type="button" className="fp-primary-button" onClick={() => document.getElementById("resource-name")?.focus()}>
              {kind === "cluster" ? "Create your first GPU cluster" : `Create your first ${resourceLabels.singular.toLowerCase()}`} <ArrowRight size={15} />
            </button>
          </div>
        ) : (
          <ul>
            {resources.map((resource) => (
              <li key={resource.id}>
                <Link href={`/${resourceLabels.path}/${resource.id}`}>
                  <strong>{resource.name}</strong>
                  {resource.description && <span>{resource.description}</span>}
                  <small>Created {new Date(resource.created_at).toLocaleString()}</small>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
