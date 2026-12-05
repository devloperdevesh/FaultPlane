"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, KeyRound, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { announceLiveActivity } from "@/components/LiveActivityIsland";

type RuntimeApiKey = {
  id: string;
  user_id: string;
  name: string;
  key_prefix: string;
  key_hash?: string;
  created_at: string;
  revoked_at: string | null;
  localOnly?: boolean;
};

type RuntimeApiKeyResponse = {
  keys?: RuntimeApiKey[];
  key?: string;
  keyRecord?: RuntimeApiKey;
  fallback?: boolean;
  error?: string;
};

const pendingActionKey = "faultplane:pending-command";
const localKeyStorage = (userId: string) => `faultplane:runtime-keys:v1:${userId}`;

function readLocalKeys(userId: string): RuntimeApiKey[] {
  const raw = window.localStorage.getItem(localKeyStorage(userId));
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error("Saved local API key metadata has an invalid format.");
  }
  return parsed.filter((record): record is RuntimeApiKey =>
    Boolean(
      record
      && typeof record === "object"
      && "user_id" in record
      && record.user_id === userId
      && "id" in record
      && typeof record.id === "string"
      && "name" in record
      && typeof record.name === "string"
      && "key_prefix" in record
      && typeof record.key_prefix === "string"
      && "created_at" in record
      && typeof record.created_at === "string"
      && "revoked_at" in record
      && (record.revoked_at === null || typeof record.revoked_at === "string"),
    ),
  ).map((record) => ({ ...record, localOnly: true }));
}

function saveLocalKeys(userId: string, records: RuntimeApiKey[]) {
  window.localStorage.setItem(localKeyStorage(userId), JSON.stringify(records));
}

export default function RuntimeApiKeyManager({
  userId,
  onKeyCreated,
  showList = false,
}: {
  userId: string;
  onKeyCreated?: (key: string) => void;
  showList?: boolean;
}) {
  const [keys, setKeys] = useState<RuntimeApiKey[]>([]);
  const [newKey, setNewKey] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [localFallback, setLocalFallback] = useState(false);
  const [error, setError] = useState("");
  const [revokingKeyId, setRevokingKeyId] = useState("");

  const createKey = useCallback(async () => {
    setIsGenerating(true);
    setError("");
    setIsCopied(false);
    try {
      const response = await fetch("/api/runtime-api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ name: "FaultPlane Runtime Key" }),
      });
      const result = await response.json() as RuntimeApiKeyResponse;
      if (!response.ok || !result.key || !result.keyRecord) {
        throw new Error(result.error || "Could not create a runtime API key.");
      }

      setNewKey(result.key);
      onKeyCreated?.(result.key);
      if (result.fallback) {
        const record = { ...result.keyRecord, localOnly: true };
        const localKeys = readLocalKeys(userId).filter((key) => key.id !== record.id);
        const nextKeys = [record, ...localKeys];
        saveLocalKeys(userId, nextKeys);
        setKeys(nextKeys);
        setLocalFallback(true);
      } else {
        setKeys((current) => [result.keyRecord!, ...current.filter((key) => key.id !== result.keyRecord!.id)]);
        setLocalFallback(false);
      }
      announceLiveActivity("Runtime API key created. Copy the full key now; it is shown once.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create a runtime API key.");
    } finally {
      setIsGenerating(false);
    }
  }, [onKeyCreated, userId]);

  useEffect(() => {
    const controller = new AbortController();
    const loadKeys = async () => {
      try {
        const response = await fetch("/api/runtime-api-keys", {
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        });
        const result = await response.json() as RuntimeApiKeyResponse;
        if (!response.ok) throw new Error(result.error || "Could not load runtime API keys.");
        const localKeys = readLocalKeys(userId);
        if (result.fallback) {
          setKeys(localKeys);
          setLocalFallback(true);
        } else {
          const remoteKeys = result.keys ?? [];
          const remoteIds = new Set(remoteKeys.map((key) => key.id));
          setKeys([...remoteKeys, ...localKeys.filter((key) => !remoteIds.has(key.id))]);
          setLocalFallback(localKeys.length > 0);
        }
      } catch (caught) {
        if (!controller.signal.aborted) {
          setError(caught instanceof Error ? caught.message : "Could not load runtime API keys.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };
    void loadKeys();
    return () => controller.abort();
  }, [userId]);

  useEffect(() => {
    let errorTimer: number | null = null;
    const executeCommand = (command: string) => {
      if (command === "generate-runtime-key") void createKey();
    };
    const handleCommand = (event: Event) => {
      executeCommand((event as CustomEvent<string>).detail);
    };
    window.addEventListener("faultplane:command", handleCommand);

    try {
      if (window.sessionStorage.getItem(pendingActionKey) === "generate-runtime-key") {
        window.sessionStorage.removeItem(pendingActionKey);
        executeCommand("generate-runtime-key");
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Could not restore the pending command.";
      errorTimer = window.setTimeout(() => setError(message), 0);
    }

    return () => {
      window.removeEventListener("faultplane:command", handleCommand);
      if (errorTimer !== null) window.clearTimeout(errorTimer);
    };
  }, [createKey]);

  async function copyNewKey() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable in this browser.");
      await navigator.clipboard.writeText(newKey);
      setIsCopied(true);
      announceLiveActivity("✓ API Key Copied to Clipboard");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not copy the API key.");
    }
  }

  async function revokeKey(key: RuntimeApiKey) {
    setError("");
    setRevokingKeyId(key.id);
    try {
      const response = await fetch("/api/runtime-api-keys", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ id: key.id }),
      });
      const result = await response.json() as { ok?: boolean; fallback?: boolean; revoked_at?: string; error?: string };
      if (!response.ok || !result.ok || !result.revoked_at) {
        throw new Error(result.error || "Could not revoke the runtime API key.");
      }

      const nextKeys = keys.map((savedKey) => savedKey.id === key.id
        ? { ...savedKey, revoked_at: result.revoked_at! }
        : savedKey);
      if (result.fallback) {
        saveLocalKeys(userId, nextKeys.map((savedKey) => ({ ...savedKey, localOnly: true })));
        setLocalFallback(true);
      }
      setKeys(nextKeys);
      announceLiveActivity(`Runtime API key ${key.key_prefix} revoked`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not revoke the runtime API key.");
    } finally {
      setRevokingKeyId("");
    }
  }

  return (
    <div className={`fp-runtime-key-manager${showList ? " is-full" : ""}`}>
      <div className="fp-runtime-key-actions">
        <button type="button" className="fp-control-primary" onClick={() => void createKey()} disabled={isGenerating}>
          <Plus size={14} /> {isGenerating ? "Generating..." : "Generate Runtime Key"}
        </button>
        {keys.length > 0 && <span className="fp-runtime-key-count">{keys.length} saved key{keys.length === 1 ? "" : "s"}</span>}
      </div>

      {isLoading && (
        <div className="fp-key-loading" aria-label="Loading saved API keys">
          <span /><span /><span />
        </div>
      )}
      {newKey && (
        <div className="fp-new-key-reveal" role="status">
          <code>{newKey}</code>
          <button type="button" className="fp-control-copy" onClick={() => void copyNewKey()}>
            {isCopied ? <Check size={14} /> : <Copy size={14} />}
            {isCopied ? "Copied" : "Copy key"}
          </button>
          <small>Full key is shown once. Store it securely before leaving this page.</small>
        </div>
      )}
      {localFallback && (
        <p className="fp-key-storage-note"><ShieldCheck size={13} /> Local fallback: metadata is saved in this browser until the Supabase table is available.</p>
      )}
      {error && <p className="fp-control-error" role="alert">{error}</p>}

      {showList && !isLoading && (
        <div className="fp-runtime-key-list">
          {keys.length ? keys.map((key) => (
            <article className="fp-runtime-key-row" key={key.id}>
              <span className="fp-runtime-key-row-icon"><KeyRound size={16} /></span>
              <div><strong>{key.name}</strong><code>{key.key_prefix}</code></div>
              <time dateTime={key.created_at}>{new Date(key.created_at).toLocaleDateString()}</time>
              <span className={`fp-key-storage-status${key.localOnly ? " is-local" : ""}${key.revoked_at ? " is-revoked" : ""}`}>
                {key.revoked_at ? "Revoked" : key.localOnly ? "Local only" : "Active"}
              </span>
              {!key.revoked_at && (
                <button
                  type="button"
                  className="fp-key-revoke"
                  aria-label={`Revoke ${key.name}`}
                  disabled={revokingKeyId === key.id}
                  onClick={() => void revokeKey(key)}
                >
                  <Trash2 size={13} /> {revokingKeyId === key.id ? "Revoking..." : "Revoke"}
                </button>
              )}
            </article>
          )) : (
            <div className="fp-runtime-key-empty"><KeyRound size={20} /><h2>No runtime keys yet</h2><p>Generate a scoped key to connect your local agent.</p></div>
          )}
        </div>
      )}
    </div>
  );
}
