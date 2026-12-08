"use client";

import { useState } from "react";
import Image from "next/image";
import { parseShareAccessResult, type ShareAccessResult } from "@/lib/resources/shareTypes";

function statusMessage(status: ShareAccessResult["status"]): string {
  switch (status) {
    case "not_found":
      return "This share link is invalid or no longer available.";
    case "revoked":
      return "The owner revoked this share link.";
    case "expired":
      return "This share link has expired.";
    case "password_required":
      return "This report is password-protected. Enter the password to continue.";
    case "invalid_password":
      return "That password is incorrect. Try again.";
    case "too_many_attempts":
      return "Too many incorrect attempts. Please wait 15 minutes before trying again.";
    case "ok":
      return "";
  }
}

export default function SharedReport({
  shareId,
  initialResult,
}: {
  shareId: string;
  initialResult: ShareAccessResult;
}) {
  const [result, setResult] = useState(initialResult);
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submitPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    try {
      const response = await fetch(`/api/share/${shareId}/access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload: unknown = await response.json();
      const nextResult = parseShareAccessResult(payload);
      if (!response.ok || !nextResult) {
        setError("Could not verify this share link. Please try again.");
        return;
      }
      setResult(nextResult);
      setPassword("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not verify this share link.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="fp-share-page">
      <div className="fp-share-spectrum" aria-hidden="true" />
      <article className="fp-share-card">
        <div className="fp-share-logo"><Image src="/icon.png" alt="FaultPlane logo" width={36} height={36} /></div>
        {result.status === "ok" ? (
          <>
            <p className="fp-share-eyebrow">Shared report</p>
            <h1>{result.report.name}</h1>
            <p className="fp-share-description">{result.report.description || "No description provided."}</p>
            <p className="fp-share-created">Created {new Date(result.report.created_at).toLocaleString()}</p>
          </>
        ) : (
          <>
            <h1>{result.status === "password_required" || result.status === "invalid_password" ? "Password required" : "Report unavailable"}</h1>
            <p className={result.status === "invalid_password" || result.status === "too_many_attempts" ? "fp-share-error" : "fp-share-description"} role={result.status === "invalid_password" || result.status === "too_many_attempts" ? "alert" : undefined}>
              {statusMessage(result.status)}
            </p>
            {(result.status === "password_required" || result.status === "invalid_password") && (
              <form onSubmit={submitPassword}>
                <label htmlFor="share-password">Password</label>
                <input
                  id="share-password"
                  type="password"
                  autoComplete="current-password"
                  maxLength={128}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Checking..." : "Open report"}
                </button>
              </form>
            )}
            {error && <p className="fp-share-error" role="alert">{error}</p>}
          </>
        )}
        <p className="fp-share-footer">This link provides access only to the report shared by its owner.</p>
      </article>
    </main>
  );
}
