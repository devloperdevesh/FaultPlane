"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUpRight, Command, Search, X, Zap } from "lucide-react";
import { announceLiveActivity } from "@/components/LiveActivityIsland";

const DAEMON_COMMAND = "go run ./cmd/daemon";
const PENDING_COMMAND_KEY = "faultplane:pending-command";

type PaletteCommand = {
  id: string;
  title: string;
  hint: string;
  category: string;
  route?: string;
  event?: string;
  copy?: string;
};

const commands: PaletteCommand[] = [
  { id: "manual-fault-test", title: "⚡ Run Manual Fault Test (Local Run)", hint: "Measure a local daemon status check; no worker fault is injected", category: "Actions", route: "/checkpoints" },
  { id: "generate-runtime-key", title: "🔑 Generate Free Runtime API Key", hint: "Create a user-scoped key", category: "Actions", route: "/api-keys", event: "generate-runtime-key" },
  { id: "copy-daemon-command", title: "📋 Copy Local Go Daemon Command", hint: DAEMON_COMMAND, category: "Actions", copy: DAEMON_COMMAND },
  { id: "upgrade-shield-pro", title: "🛡️ Upgrade to FaultPlane Shield™ Pro", hint: "View plan and node pricing", category: "Upgrade", route: "/pro" },
  { id: "goto-clusters", title: "↗ Jump to Clusters / Workers", hint: "Open live runtime workers", category: "Navigate", route: "/clusters" },
  { id: "goto-checkpoints", title: "↗ Jump to Checkpoints", hint: "Open daemon checkpoint and event data", category: "Navigate", route: "/checkpoints" },
  { id: "goto-billing", title: "↗ Jump to Billing", hint: "Open plans and billing", category: "Navigate", route: "/billing" },
];

export default function CommandPalette() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState("");
  const results = useMemo(
    () => commands.filter((command) =>
      `${command.title} ${command.hint} ${command.category}`.toLowerCase().includes(query.toLowerCase()),
    ),
    [query],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
        setQuery("");
        setSelected(0);
        setError("");
      }
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  function close() {
    setOpen(false);
    setQuery("");
    setSelected(0);
  }

  async function execute(command: PaletteCommand) {
    setError("");
    if (command.copy) {
      try {
        if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable in this browser.");
        await navigator.clipboard.writeText(command.copy);
        announceLiveActivity("✓ Local Go Daemon command copied to clipboard");
        close();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Could not copy the daemon command.");
      }
      return;
    }

    if (command.event && command.route) {
      if (pathname === command.route) {
        window.dispatchEvent(new CustomEvent<string>("faultplane:command", { detail: command.event }));
      } else {
        try {
          window.sessionStorage.setItem(PENDING_COMMAND_KEY, command.event);
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "Could not queue the dashboard action.");
          return;
        }
        router.push(command.route);
      }
      close();
      return;
    }

    if (command.route) {
      router.push(command.route);
      close();
    }
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelected((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelected((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && results[selected]) {
      event.preventDefault();
      void execute(results[selected]);
    }
  }

  return (
    <>
      <button className="fp-search-trigger fp-command-trigger" type="button" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Search size={17} />
        <span>Search or run a command...</span>
        <kbd><Command size={11} /> K</kbd>
      </button>
      {open && createPortal(
        <div className="fp-command-palette-backdrop bg-zinc-950/40 backdrop-blur-sm" onMouseDown={(event) => {
          if (event.target === event.currentTarget) close();
        }}>
          <section className="fp-command-palette" role="dialog" aria-modal="true" aria-label="Command palette">
            <div className="fp-command-palette-input">
              <Search size={17} />
              <input
                autoFocus
                value={query}
                onChange={(event) => { setQuery(event.currentTarget.value); setSelected(0); }}
                onKeyDown={handleInputKeyDown}
                placeholder="Search pages and actions..."
                aria-label="Search commands"
              />
              <button type="button" className="fp-command-palette-close" aria-label="Close" onClick={close}>
                <X size={15} />
              </button>
            </div>
            {error && <p className="fp-control-error" role="alert">{error}</p>}
            <div className="fp-command-palette-list" role="listbox">
              {results.map((command, index) => (
                <button
                  type="button"
                  role="option"
                  aria-selected={selected === index}
                  className={selected === index ? "is-selected" : ""}
                  key={command.id}
                  onMouseEnter={() => setSelected(index)}
                  onClick={() => void execute(command)}
                >
                  <span className="fp-command-palette-icon">{command.category === "Actions" ? <Zap size={15} /> : <ArrowUpRight size={15} />}</span>
                  <span><strong>{command.title}</strong><small>{command.hint}</small></span>
                  <kbd>↵</kbd>
                </button>
              ))}
              {results.length === 0 && <p className="fp-command-no-results">No matching commands.</p>}
            </div>
            <footer><span>Navigate anywhere in FaultPlane</span><span>↑↓ select · ↵ run · esc close</span></footer>
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}
