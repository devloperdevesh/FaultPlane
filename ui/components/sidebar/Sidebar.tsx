"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  CircleDollarSign,
  Database,
  KeyRound,
  LayoutDashboard,
  Boxes,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import FaultPlaneMark from "../brand/FaultPlaneMark";
import {
  notifyWorkspaceChange,
  workspaceChangeEvent,
  workspaceStorageKey,
  type WorkspaceChange,
} from "@/lib/workspacePreference";

const groups = [
  {
    title: "RUNTIME",
    items: [
      ["Dashboard", "/dashboard", LayoutDashboard],
      ["Clusters & Workers", "/clusters", Boxes],
      ["Checkpoints & Events", "/checkpoints", Database],
    ],
  },
  {
    title: "PLATFORM",
    items: [
      ["API Keys", "/api-keys", KeyRound],
      ["Shield™ Pro", "/pro", ShieldCheck],
      ["Billing & Plan", "/billing", CircleDollarSign],
      ["Settings", "/settings", Settings],
    ],
  },
] as const;

type Workspace = { id: string; name: string };
type WorkspaceState = { workspaces: Workspace[]; activeWorkspaceId: string };

function isWorkspaceState(value: unknown): value is WorkspaceState {
  if (!value || typeof value !== "object" || !("workspaces" in value) || !("activeWorkspaceId" in value)) {
    return false;
  }
  const state = value as { workspaces: unknown; activeWorkspaceId: unknown };
  if (
    !Array.isArray(state.workspaces)
    || typeof state.activeWorkspaceId !== "string"
    || !state.workspaces.every((workspace) =>
      workspace !== null
      && typeof workspace === "object"
      && "id" in workspace
      && typeof workspace.id === "string"
      && "name" in workspace
      && typeof workspace.name === "string"
      && workspace.name.trim().length > 0
      && workspace.name.length <= 60,
    )
  ) return false;
  return state.workspaces.some((workspace) => workspace.id === state.activeWorkspaceId);
}

export default function Sidebar() {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [workspaceState, setWorkspaceState] = useState<WorkspaceState | null>(null);
  const [workspaceUserId, setWorkspaceUserId] = useState("");
  const [profileName, setProfileName] = useState("Builder");
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const [workspaceError, setWorkspaceError] = useState("");
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [workspaceDraft, setWorkspaceDraft] = useState("");
  const [menuPosition, setMenuPosition] = useState<{ left: number; top: number } | null>(null);
  const workspaceTrigger = useRef<HTMLButtonElement>(null);
  const workspaceMenu = useRef<HTMLDivElement>(null);
  const activeWorkspace = workspaceState?.workspaces.find(
    (workspace) => workspace.id === workspaceState.activeWorkspaceId,
  );

  useEffect(() => {
    let active = true;
    async function loadWorkspaceState() {
      try {
        const response = await fetch("/api/auth/session", { cache: "no-store" });
        const result = await response.json() as {
          user?: { id?: string; name?: string; email?: string };
          error?: string;
        };
        if (!response.ok || !result.user?.id) {
          throw new Error(result.error || "Unable to load your workspace profile.");
        }

        const userId = result.user.id;
        const name = result.user.name?.trim()
          || result.user.email?.split("@")[0]?.trim()
          || "Builder";
        const storageKey = workspaceStorageKey(userId);
        const saved = window.localStorage.getItem(storageKey);
        let nextState: WorkspaceState;
        if (saved === null) {
          const primary = { id: "primary", name: `${name}'s Workspace` };
          nextState = { workspaces: [primary], activeWorkspaceId: primary.id };
          window.localStorage.setItem(storageKey, JSON.stringify(nextState));
        } else {
          const parsed: unknown = JSON.parse(saved);
          if (!isWorkspaceState(parsed)) {
            throw new Error("Saved workspace data is invalid. Rename or remove the saved workspace entry to continue.");
          }
          nextState = parsed;
        }

        if (active) {
          setWorkspaceUserId(userId);
          setProfileName(name);
          setWorkspaceState(nextState);
          setWorkspaceError("");
        }
      } catch (error) {
        if (active) setWorkspaceError(error instanceof Error ? error.message : "Unable to load workspace data.");
      } finally {
        if (active) setWorkspaceLoading(false);
      }
    }

    void loadWorkspaceState();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!workspaceOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node
        && !workspaceMenu.current?.contains(target)
        && !workspaceTrigger.current?.contains(target)
      ) {
        setWorkspaceOpen(false);
        setCreatingWorkspace(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setWorkspaceOpen(false);
        setCreatingWorkspace(false);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [workspaceOpen]);

  useEffect(() => {
    if (!workspaceUserId) return;
    const onWorkspaceChange = (event: Event) => {
      const { userId } = (event as CustomEvent<WorkspaceChange>).detail;
      if (userId !== workspaceUserId) return;
      try {
        const saved = window.localStorage.getItem(workspaceStorageKey(userId));
        if (saved === null) return;
        const parsed: unknown = JSON.parse(saved);
        if (!isWorkspaceState(parsed)) throw new Error("Saved workspace data is invalid.");
        setWorkspaceState(parsed);
      } catch (error) {
        setWorkspaceError(error instanceof Error ? error.message : "Could not load the updated workspace.");
      }
    };
    window.addEventListener(workspaceChangeEvent, onWorkspaceChange);
    return () => window.removeEventListener(workspaceChangeEvent, onWorkspaceChange);
  }, [workspaceUserId]);

  function persistWorkspaceState(nextState: WorkspaceState) {
    if (!workspaceUserId) return false;
    try {
      window.localStorage.setItem(workspaceStorageKey(workspaceUserId), JSON.stringify(nextState));
      setWorkspaceState(nextState);
      setWorkspaceError("");
      const selected = nextState.workspaces.find((workspace) => workspace.id === nextState.activeWorkspaceId);
      if (selected) notifyWorkspaceChange(workspaceUserId, selected);
      return true;
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : "Could not save your workspace selection.");
      return false;
    }
  }

  function selectWorkspace(workspaceId: string) {
    if (!workspaceState) return;
    if (persistWorkspaceState({ ...workspaceState, activeWorkspaceId: workspaceId })) {
      setWorkspaceOpen(false);
      setMenuPosition(null);
    }
  }

  function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = workspaceDraft.trim();
    if (!name || name.length > 60 || !workspaceState) {
      setWorkspaceError("Enter a workspace name between 1 and 60 characters.");
      return;
    }
    const workspace = { id: crypto.randomUUID(), name };
    const saved = persistWorkspaceState({
      workspaces: [...workspaceState.workspaces, workspace],
      activeWorkspaceId: workspace.id,
    });
    if (saved) {
      setWorkspaceDraft("");
      setCreatingWorkspace(false);
      setWorkspaceOpen(false);
      setMenuPosition(null);
    }
  }

  function toggleWorkspaceMenu() {
    if (workspaceLoading) return;
    if (!workspaceOpen && collapsed && workspaceTrigger.current) {
      const rect = workspaceTrigger.current.getBoundingClientRect();
      setMenuPosition({ left: rect.right + 8, top: rect.top });
    } else {
      setMenuPosition(null);
    }
    setWorkspaceOpen((open) => !open);
    setCreatingWorkspace(false);
    setWorkspaceError("");
  }

  return (
    <aside className={`fp-sidebar ${collapsed ? "is-collapsed" : ""}`}>
      <div className="fp-brand">
        <FaultPlaneMark className="fp-brand-mark" />
        {!collapsed && <div><strong>FaultPlane</strong><small>AI Runtime Control Plane</small></div>}
        <button className="fp-collapse" onClick={() => setCollapsed((value) => !value)} aria-label="Collapse sidebar">
          <ChevronLeft size={16} />
        </button>
      </div>
      <button
        ref={workspaceTrigger}
        type="button"
        className="fp-workspace-switch"
        onClick={toggleWorkspaceMenu}
        aria-label={`Workspace: ${activeWorkspace?.name ?? "Loading"}`}
        aria-haspopup="menu"
        aria-controls="fp-workspace-menu"
        aria-expanded={workspaceOpen}
        disabled={workspaceLoading}
        title={collapsed ? activeWorkspace?.name : undefined}
      >
        <div className="fp-workspace-logo">F</div>
        {!collapsed && (
          <>
            <div>
              <strong>{activeWorkspace?.name ?? (workspaceLoading ? "Loading workspace…" : "Workspace unavailable")}</strong>
              <small className="fp-workspace-plan">Workspace</small>
            </div>
            <ChevronDown size={14} />
          </>
        )}
      </button>
      {workspaceOpen && (
        <div
          ref={workspaceMenu}
          id="fp-workspace-menu"
          className={`fp-workspace-menu${collapsed ? " is-collapsed" : ""}`}
          role="menu"
          aria-label="Workspaces"
          style={menuPosition ?? undefined}
        >
          {workspaceState?.workspaces.map((workspace) => (
            <button
              type="button"
              role="menuitemradio"
              aria-checked={workspace.id === workspaceState.activeWorkspaceId}
              key={workspace.id}
              onClick={() => selectWorkspace(workspace.id)}
            >
              <span className="fp-workspace-menu-icon">{workspace.name.slice(0, 1).toUpperCase()}</span>
              <span className="fp-workspace-menu-copy">
                <strong>{workspace.name}</strong>
                <small>{workspace.id === workspaceState.activeWorkspaceId ? "Active workspace" : "Switch workspace"}</small>
              </span>
              {workspace.id === workspaceState.activeWorkspaceId && <Check size={15} aria-hidden="true" />}
            </button>
          ))}
          {!creatingWorkspace ? (
            <button type="button" role="menuitem" onClick={() => setCreatingWorkspace(true)}>
              <span className="fp-workspace-menu-icon"><Plus size={14} /></span>
              <span className="fp-workspace-menu-copy"><strong>Create New Workspace</strong></span>
            </button>
          ) : (
            <form className="fp-workspace-create" onSubmit={createWorkspace}>
              <label>
                Workspace name
                <input
                  autoFocus
                  value={workspaceDraft}
                  onChange={(event) => setWorkspaceDraft(event.currentTarget.value)}
                  placeholder="e.g. Agent Platform"
                  maxLength={60}
                />
              </label>
              <div>
                <button type="button" onClick={() => { setCreatingWorkspace(false); setWorkspaceError(""); }}>Cancel</button>
                <button type="submit">Create Workspace</button>
              </div>
            </form>
          )}
          {workspaceError && <p className="fp-workspace-error" role="alert">{workspaceError}</p>}
          {!workspaceUserId && !workspaceLoading && <p className="fp-workspace-error">Workspace actions are unavailable until your profile loads.</p>}
        </div>
      )}
      <nav className="fp-side-nav" aria-label="Main navigation">
        {groups.map((group) => (
          <div className="fp-nav-group" key={group.title}>
            {!collapsed && <div className="fp-nav-label">{group.title}</div>}
            {group.items.map(([label, href, Icon]) => {
              const active = path === href || (href !== "/dashboard" && path.startsWith(`${href}/`));
              return (
                <Link
                  key={href}
                  href={href}
                  title={collapsed ? label : undefined}
                  className={`fp-nav-item ${active ? "active" : ""}`}
                >
                  <Icon size={17} />
                  {!collapsed && (
                    <>
                      <span>{label}</span>
                      {href === "/pro" && <em>PRO</em>}
                    </>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className={`fp-pro-card mb-12${collapsed ? " is-compact" : ""}`}>
        {collapsed ? (
          <Link className="fp-pro-card-compact-link" href="/pro" title="Shield Pro early access" aria-label="Shield Pro early access">
            <Sparkles size={17} />
          </Link>
        ) : (
          <>
            <div className="fp-pro-plan-line"><Sparkles size={15} /><strong>Free Core</strong></div>
            <Link className="fp-pro-upgrade-link" href="/pro">Explore Shield™ Pro <span>→</span></Link>
          </>
        )}
      </div>
    </aside>
  );
}
