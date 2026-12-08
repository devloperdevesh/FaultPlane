"use client";

import { useEffect, useState } from "react";

type ReportShare = {
  id: string;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
};

type ShareListResponse = { shares: ReportShare[] };
type CreateShareResponse = { shareId: string; shareUrl: string; expiresAt: string };

export default function ShareReportControls({ reportId }: { reportId: string }) {
  const [shares, setShares] = useState<ReportShare[]>([]);
  const [now, setNow] = useState<number | null>(null);
  const [expiryDays, setExpiryDays] = useState(7);
  const [password, setPassword] = useState("");
  const [newShare, setNewShare] = useState<CreateShareResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadShares() {
      try {
        const response = await fetch(`/api/resources/${reportId}/share`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Could not load report links.");
        }
        setNow(Date.now());
        setShares((payload as ShareListResponse).shares);
      } catch (error) {
        if (!controller.signal.aborted) {
          setMessage({
            type: "error",
            text: error instanceof Error ? error.message : "Could not load report links.",
          });
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    void loadShares();
    return () => controller.abort();
  }, [reportId]);

  async function createShare(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsCreating(true);
    setMessage(null);
    setNewShare(null);
    try {
      const response = await fetch(`/api/resources/${reportId}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expiryDays, password: password || null }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error ?? "Could not create a report link.");
      }
      const result = payload as CreateShareResponse;
      if (!result.shareId || !result.shareUrl || !result.expiresAt) {
        throw new Error("The server returned an invalid report link.");
      }
      setNewShare(result);
      setNow(Date.now());
      setShares((current) => [
        {
          id: result.shareId,
          created_at: new Date().toISOString(),
          expires_at: result.expiresAt,
          revoked_at: null,
        },
        ...current,
      ]);
      setPassword("");
      setMessage({ type: "success", text: "Share link created. Copy it now; the token is not stored in readable form." });
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Could not create a report link.",
      });
    } finally {
      setIsCreating(false);
    }
  }

  async function revokeShare(shareId: string) {
    setRevokingId(shareId);
    setMessage(null);
    try {
      const response = await fetch(`/api/shares/${shareId}`, { method: "DELETE" });
      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error ?? "Could not revoke the report link.");
      }
      const revokedAt = new Date().toISOString();
      setShares((current) => current.map((share) =>
        share.id === shareId ? { ...share, revoked_at: revokedAt } : share,
      ));
      setMessage({ type: "success", text: "Share link revoked." });
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Could not revoke the report link.",
      });
    } finally {
      setRevokingId(null);
    }
  }

  async function copyShareLink() {
    if (!newShare) return;
    try {
      await navigator.clipboard.writeText(newShare.shareUrl);
      setMessage({ type: "success", text: "Share link copied." });
    } catch {
      setMessage({ type: "error", text: "Clipboard access failed. Select and copy the link manually." });
    }
  }

  return (
    <section className="fp-resource-share">
      <div>
        <h2>Share this report</h2>
        <p>Links use a separate random token and can be expired or revoked at any time.</p>
      </div>
      <form onSubmit={createShare}>
        <label>
          Link expires
          <select value={expiryDays} onChange={(event) => setExpiryDays(Number(event.target.value))}>
            <option value={1}>In 1 day</option>
            <option value={7}>In 7 days</option>
            <option value={30}>In 30 days</option>
          </select>
        </label>
        <label>
          Password protection (optional)
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="At least 8 characters"
          />
        </label>
        <button type="submit" disabled={isCreating}>
          {isCreating ? "Creating link..." : "Create share link"}
        </button>
      </form>

      {newShare && (
        <div className="fp-resource-share-created">
          <label>
            New share link
            <input readOnly value={newShare.shareUrl} onFocus={(event) => event.currentTarget.select()} />
          </label>
          <button type="button" onClick={copyShareLink}>Copy link</button>
        </div>
      )}

      {message && (
        <p className={`fp-resource-message ${message.type}`} role={message.type === "error" ? "alert" : "status"}>
          {message.text}
        </p>
      )}

      <div className="fp-resource-share-list">
        <h3>Existing links</h3>
        {isLoading ? (
          <p>Loading report links…</p>
        ) : shares.length === 0 ? (
          <p>No links have been created for this report.</p>
        ) : (
          <ul>
            {shares.map((share) => {
              const isExpired = now !== null && Date.parse(share.expires_at) <= now;
              const status = share.revoked_at
                ? "Revoked"
                : now === null
                  ? "Checking"
                  : isExpired
                    ? "Expired"
                    : "Active";
              return (
                <li key={share.id}>
                  <span>
                    <strong>{status}</strong>
                    <small>Expires {new Date(share.expires_at).toLocaleString()}</small>
                  </span>
                  {!share.revoked_at && now !== null && !isExpired && (
                    <button
                      type="button"
                      onClick={() => void revokeShare(share.id)}
                      disabled={revokingId !== null}
                    >
                      {revokingId === share.id ? "Revoking..." : "Revoke"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
