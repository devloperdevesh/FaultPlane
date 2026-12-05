"use client";

import { useState } from "react";
import { Check, Copy, LoaderCircle } from "lucide-react";
import { announceLiveActivity } from "@/components/LiveActivityIsland";

const DAEMON_COMMAND = "go run ./cmd/daemon";

export default function LocalDaemonStatus({
  connected,
  checking,
}: {
  connected: boolean;
  checking: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");

  async function copyCommand() {
    setCopyError("");
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable in this browser.");
      await navigator.clipboard.writeText(DAEMON_COMMAND);
      setCopied(true);
      announceLiveActivity("✓ Go Daemon quickstart command copied");
      window.setTimeout(() => setCopied(false), 1800);
    } catch (caught) {
      setCopyError(caught instanceof Error ? caught.message : "Could not copy the daemon command.");
    }
  }

  const status = checking ? "checking" : connected ? "connected" : "offline";

  return (
    <div className={`fp-daemon-status is-${status}`}>
      {status === "checking" ? <LoaderCircle size={12} className="fp-daemon-spinner" /> : <i aria-hidden="true" />}
      <span>
        {status === "checking"
          ? "Checking local Go daemon..."
          : status === "connected"
            ? "Local Go Daemon Connected (127.0.0.1:8080)"
            : "Local Daemon Offline"}
      </span>
      {status === "offline" && (
        <button type="button" onClick={() => void copyCommand()} aria-label="Copy Go daemon command">
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? "Copied" : "Copy CLI"}
        </button>
      )}
      {copyError && <span className="fp-daemon-copy-error" role="alert">{copyError}</span>}
    </div>
  );
}
