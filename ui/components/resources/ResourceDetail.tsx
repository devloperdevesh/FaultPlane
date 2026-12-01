"use client";

import { useState } from "react";
import Link from "next/link";
import type { ResourceKind, ResourceRecord } from "@/lib/resources/types";

const RESOURCE_PATHS: Record<ResourceKind, string> = {
  cluster: "clusters",
  workload: "workloads",
  event: "events",
  report: "reports",
};

export default function ResourceDetail({ resource }: { resource: ResourceRecord }) {
  const [message, setMessage] = useState("");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage("Link copied.");
    } catch {
      setMessage("Clipboard access failed. Copy the address from your browser.");
    }
  }

  return (
    <article className="fp-resource-detail">
      <header>
        <div>
          <span>{resource.kind}</span>
          <h2>{resource.name}</h2>
        </div>
        <button type="button" onClick={copyLink}>Copy link</button>
      </header>
      <dl>
        <div>
          <dt>Resource ID</dt>
          <dd>{resource.id}</dd>
        </div>
        <div>
          <dt>Created</dt>
          <dd>{new Date(resource.created_at).toLocaleString()}</dd>
        </div>
        <div>
          <dt>Description</dt>
          <dd>{resource.description || "No description provided."}</dd>
        </div>
      </dl>
      {message && <p role="status">{message}</p>}
      <Link href={`/${RESOURCE_PATHS[resource.kind]}`}>Back to {RESOURCE_PATHS[resource.kind]}</Link>
    </article>
  );
}
