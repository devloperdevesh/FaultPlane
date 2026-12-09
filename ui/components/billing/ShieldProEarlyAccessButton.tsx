"use client";

import { useState } from "react";

export default function ShieldProEarlyAccessButton({
  className = "fp-early-access-button",
}: {
  className?: string;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [requestRecorded, setRequestRecorded] = useState(false);
  const [error, setError] = useState("");

  async function requestEarlyAccess() {
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/shield-pro-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ nodes: 1 }),
      });
      const result: unknown = await response.json();
      const hasRequestId =
        typeof result === "object" &&
        result !== null &&
        "request" in result &&
        typeof result.request === "object" &&
        result.request !== null &&
        "id" in result.request &&
        typeof result.request.id === "string" &&
        result.request.id.length > 0;
      const errorMessage =
        typeof result === "object" &&
        result !== null &&
        "error" in result &&
        typeof result.error === "string"
          ? result.error
          : "";

      if (!response.ok || !hasRequestId) {
        throw new Error(
          response.status === 401
            ? "Sign in to request Shield™ Pro early access."
            : errorMessage || "Could not record your early access request.",
        );
      }
      setRequestRecorded(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not record your early access request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fp-early-access-action">
      <button
        className={className}
        type="button"
        disabled={submitting || requestRecorded}
        onClick={() => void requestEarlyAccess()}
      >
        {requestRecorded ? "Request received" : submitting ? "Submitting request…" : "Request Early Access"}
      </button>
      {requestRecorded && (
        <p role="status">Your request is recorded. Shield™ Pro is free during the YC Winter 2027 beta.</p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
