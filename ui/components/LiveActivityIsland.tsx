"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Zap } from "lucide-react";

const LIVE_ACTIVITY_EVENT = "faultplane:live-activity";

export function announceLiveActivity(message: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<string>(LIVE_ACTIVITY_EVENT, { detail: message }));
  }
}

export default function LiveActivityIsland() {
  const [message, setMessage] = useState("");
  const [expanded, setExpanded] = useState(false);
  const collapseTimer = useRef<number | null>(null);
  const clearTimer = useRef<number | null>(null);

  useEffect(() => {
    const handleActivity = (event: Event) => {
      const nextMessage = (event as CustomEvent<string>).detail;
      if (!nextMessage) return;
      if (collapseTimer.current !== null) window.clearTimeout(collapseTimer.current);
      if (clearTimer.current !== null) window.clearTimeout(clearTimer.current);
      setMessage(nextMessage);
      setExpanded(true);
      collapseTimer.current = window.setTimeout(() => setExpanded(false), 3000);
      clearTimer.current = window.setTimeout(() => setMessage(""), 3600);
    };

    window.addEventListener(LIVE_ACTIVITY_EVENT, handleActivity);
    return () => {
      window.removeEventListener(LIVE_ACTIVITY_EVENT, handleActivity);
      if (collapseTimer.current !== null) window.clearTimeout(collapseTimer.current);
      if (clearTimer.current !== null) window.clearTimeout(clearTimer.current);
    };
  }, []);

  return (
    <div className={`fp-live-island${expanded ? " is-expanded" : ""}`} aria-live="polite" aria-atomic="true">
      <span className="fp-live-island-icon">{message.toLowerCase().includes("worker") ? <Zap size={14} /> : <Check size={14} />}</span>
      <span className="fp-live-island-message">{expanded ? message : ""}</span>
    </div>
  );
}
