"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { announceLiveActivity } from "@/components/LiveActivityIsland";

type RuntimeApiKey = {
  id: string;
  user_id: string;
  name: string;
  key_prefix: string;
  key_hash?: string;
  created_at: string;
  revoked_at: string | null;
};

type RuntimeApiKeyResponse = {
  keys?: RuntimeApiKey[];
  key?: string;
  keyRecord?: RuntimeApiKey;
  localDevelopment?: boolean;
  error?: string;
};

const pendingActionKey = "faultplane:pending-command";
const localKeysStorageKey = "faultplane:local-runtime-keys:v1";
const localDeveloperUserId = "local-dev-user";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isRuntimeApiKey(value: unknown): value is RuntimeApiKey {
  if (!isRecord(value)) return false;
  const key = value;
  return typeof key.id === "string"
    && typeof key.user_id === "string"
    && typeof key.name === "string"
    && typeof key.key_prefix === "string"
    && typeof key.created_at === "string"
    && (typeof key.revoked_at === "string" || key.revoked_at === null);
}

function readLocalRuntimeKeys(): RuntimeApiKey[] {
  const stored = window.localStorage.getItem(localKeysStorageKey);
  if (stored === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(stored);
  } catch {
    throw new Error("Saved local runtime keys are invalid JSON; remove the local key cache and retry.");
  }
  if (!Array.isArray(parsed) || !parsed.every(isRuntimeApiKey)) {
    throw new Error("Saved local runtime keys have an invalid format.");
  }
  return parsed;
}

function writeLocalRuntimeKeys(keys: RuntimeApiKey[]) {
  window.localStorage.setItem(localKeysStorageKey, JSON.stringify(keys));
}

export default function RuntimeApiKeyManager({
  onKeyCreated,
  showList = false,
  generateLabel = "Generate Runtime Key",
}: {
  onKeyCreated?: (key: string) => void;
  showList?: boolean;
  generateLabel?: string;
}) {
  const [keys, setKeys] = useState<RuntimeApiKey[]>([]);
  const [newKey, setNewKey] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [error, setError] = useState("");
  const [revokingKeyId, setRevokingKeyId] = useState("");
  const [keyName, setKeyName] = useState("Runtime API Key");

  const createKey = useCallback(async () => {
    setIsGenerating(true);
    setError("");
    setIsCopied(false);
    try {
      const response = await fetch("/api/runtime-api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ name: keyName.trim() || "Runtime API Key" }),
      });
      const result = await response.json() as RuntimeApiKeyResponse;
      const keyRecord = result.keyRecord;
      if (!response.ok || !result.key || !keyRecord) {
        throw new Error(result.error || "Could not create a runtime API key.");
      }

      setNewKey(result.key);
      onKeyCreated?.(result.key);
      if (result.localDevelopment) {
        const nextKeys = [keyRecord, ...readLocalRuntimeKeys().filter((key) => key.id !== keyRecord.id)];
        try {
          writeLocalRuntimeKeys(nextKeys);
        } catch (caught) {
          const reason = caught instanceof Error ? caught.message : "browser storage is unavailable";
          setError(`Key generated, but local metadata could not be saved: ${reason}`);
          return;
        }
        setKeys(nextKeys);
      } else {
        setKeys((current) => [keyRecord, ...current.filter((key) => key.id !== keyRecord.id)]);
      }
      announceLiveActivity("✓ Runtime Key Created");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create a runtime API key.");
    } finally {
      setIsGenerating(false);
    }
  }, [keyName, onKeyCreated]);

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
        if (!Array.isArray(result.keys)) throw new Error("Runtime API key service returned an invalid response.");
        setKeys(result.localDevelopment ? readLocalRuntimeKeys() : result.keys);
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
  }, []);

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
      announceLiveActivity("✓ Key Copied");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not copy the API key.");
    }
  }

  async function revokeKey(key: RuntimeApiKey) {
    setError("");
    setRevokingKeyId(key.id);
    try {
      if (key.user_id === localDeveloperUserId) {
        const revokedAt = new Date().toISOString();
        const storedKeys = readLocalRuntimeKeys();
        const nextKeys = storedKeys.map((savedKey) => savedKey.id === key.id
          ? { ...savedKey, revoked_at: revokedAt }
          : savedKey);
        if (!storedKeys.some((savedKey) => savedKey.id === key.id)) {
          throw new Error("Local runtime key was not found in browser storage.");
        }
        writeLocalRuntimeKeys(nextKeys);
        setKeys(nextKeys);
        announceLiveActivity("✓ Runtime Key Revoked");
        return;
      }

      const response = await fetch("/api/runtime-api-keys", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ id: key.id }),
      });
      const result = await response.json() as { ok?: boolean; revoked_at?: string; error?: string };
      if (!response.ok || !result.ok || !result.revoked_at) {
        throw new Error(result.error || "Could not revoke the runtime API key.");
      }

      const nextKeys = keys.map((savedKey) => savedKey.id === key.id
        ? { ...savedKey, revoked_at: result.revoked_at! }
        : savedKey);
      setKeys(nextKeys);
      announceLiveActivity("✓ Runtime Key Revoked");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not revoke the runtime API key.");
    } finally {
      setRevokingKeyId("");
    }
  }

  return (
    <div className={`fp-runtime-key-manager${showList ? " is-full" : ""}`}>
      <div className="fp-runtime-key-actions">
        {showList && (
          <label className="fp-runtime-key-name">
            <span>Key name</span>
            <input
              value={keyName}
              onChange={(event) => setKeyName(event.target.value)}
              placeholder="Production agent"
              maxLength={100}
            />
          </label>
        )}
        <button type="button" className="fp-control-primary" onClick={() => void createKey()} disabled={isGenerating}>
          <Plus size={14} /> {isGenerating ? "Generating..." : showList ? "+ Generate Free Key" : generateLabel}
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
      {error && <p className="fp-control-error" role="alert">{error}</p>}

      {showList && !isLoading && (
        <div className="fp-runtime-key-list">
          {keys.length ? keys.map((key) => (
            <article className="fp-runtime-key-row" key={key.id}>
              <span className="fp-runtime-key-row-icon"><KeyRound size={16} /></span>
              <div><strong>{key.name}</strong><code>{key.key_prefix}</code></div>
              <time dateTime={key.created_at}>{new Date(key.created_at).toLocaleDateString()}</time>
              <span className={`fp-key-storage-status${key.revoked_at ? " is-revoked" : ""}`}>
                {key.revoked_at ? "Revoked" : "Active"}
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
