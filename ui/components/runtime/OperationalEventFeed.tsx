"use client";

import { Activity } from "lucide-react";
import type { RuntimeEvent } from "@/lib/runtimeStatus";

const EMPTY_MESSAGE = "No live runtime events yet — start the local Go daemon or run agent_sim to record real events";

function isOperationalEvent(event: RuntimeEvent) {
  if (
    event.type === "worker_failed"
    || event.type === "worker_recovered"
    || event.type === "failover_simulation_completed"
  ) return true;
  const path = event.metadata?.path ?? "";
  return event.metadata?.method === "POST" && (path === "/api/checkpoint" || path === "/api/recover");
}

function describeEvent(event: RuntimeEvent) {
  if (event.type === "worker_failed" || event.type === "worker_recovered") {
    const workerId = event.metadata?.node_id;
    return [event.type.replaceAll("_", " "), workerId].filter(Boolean).join(" · ");
  }
  if (event.type === "failover_simulation_completed") {
    return ["failover simulation completed", event.metadata?.worker_id].filter(Boolean).join(" · ");
  }
  return `${event.metadata?.method ?? "Request"} ${event.metadata?.path ?? ""} · ${event.type.replaceAll("_", " ")}`;
}

export default function OperationalEventFeed({
  events,
  connected,
  title = "Live recovery & checkpoint events",
}: {
  events: RuntimeEvent[] | null;
  connected: boolean;
  title?: string;
}) {
  const visibleEvents = (events ?? [])
    .filter(isOperationalEvent)
    .slice()
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

  return (
    <section className="fp-runtime-card" aria-label={title}>
      <header className="fp-runtime-card-heading">
        <div>
          <span className="fp-runtime-eyebrow">GO DAEMON EVENT STREAM</span>
          <h2>{title}</h2>
        </div>
        <Activity size={17} aria-hidden="true" />
      </header>
      {visibleEvents.length ? (
        <ol className="fp-runtime-event-list" aria-live="polite">
          {visibleEvents.map((event, index) => (
            <li key={`${event.timestamp}-${event.type}-${index}`}>
              <time dateTime={event.timestamp}>{new Date(event.timestamp).toLocaleString()}</time>
              <span>{describeEvent(event)}</span>
              {typeof event.value === "number" && (
                <small>{event.value.toFixed(2)} ms reported by daemon</small>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <div className="fp-runtime-empty">
          <p>
            {connected && events === null
              ? "Event stream unavailable from the local Go daemon."
              : EMPTY_MESSAGE}
          </p>
        </div>
      )}
    </section>
  );
}
