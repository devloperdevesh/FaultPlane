"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Activity, Check, Circle, Clock3, Database, Server, Shield, UserRound, Zap } from "lucide-react";

const setupItems = [
  { id: "daemon", label: "Connect Go Daemon", icon: Server },
  { id: "standby", label: "Configure Standby Worker", icon: Activity },
  { id: "token-cap", label: "Enable eBPF Token Cap", icon: Shield },
  { id: "failover", label: "Test Live Failover", icon: Zap },
] as const;

const integrations = ["OpenAI SDK", "Anthropic", "vLLM", "LangGraph", "CrewAI", "Linux eBPF"];
const telemetry = [
  { label: "Active Sessions", icon: Activity },
  { label: "Checkpoints Saved", icon: Database },
  { label: "Tokens Preserved", icon: Shield },
  { label: "Failover Latency", icon: Clock3 },
] as const;
const STORAGE_ERROR = "\u0000faultplane-setup-storage-error";

type AuthenticatedProfile = { id: string; email: string; name: string };

function getUserName(user: AuthenticatedProfile | null) {
  const fullName = user?.name;
  return typeof fullName === "string" && fullName.trim()
    ? fullName.trim()
    : user?.email?.split("@")[0] || "Engineer";
}

function getSetupStorageKey(userId: string) {
  return `faultplane:setup:v1:${userId}`;
}

function getSetupSnapshot(userId: string) {
  try {
    return window.localStorage.getItem(getSetupStorageKey(userId));
  } catch {
    return STORAGE_ERROR;
  }
}

function subscribeToSetup(userId: string, onChange: () => void) {
  const key = getSetupStorageKey(userId);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) onChange();
  };
  const handleLocalChange = (event: Event) => {
    if ((event as CustomEvent<string>).detail === key) onChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener("faultplane:setup-change", handleLocalChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener("faultplane:setup-change", handleLocalChange);
  };
}

function getSavedSetupItems(saved: string | null) {
  if (saved === STORAGE_ERROR) {
    return { items: [], error: "Unable to access your saved setup checklist." };
  }
  try {
    if (!saved) return { items: [], error: "" };

    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== "string")) {
      throw new Error("Saved setup checklist has an invalid format.");
    }

    return {
      items: parsed.filter((id) => setupItems.some((item) => item.id === id)),
      error: "",
    };
  } catch (error) {
    return {
      items: [],
      error: error instanceof Error ? error.message : "Unable to load your setup checklist.",
    };
  }
}

export default function PersonalizedControlPlane({
  initialUser,
}: {
  initialUser: { id: string; email: string; name: string };
}) {
  const user: AuthenticatedProfile = initialUser;
  const [ownedClusterCount, setOwnedClusterCount] = useState<number | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [workspaceError, setWorkspaceError] = useState("");
  const setupSnapshot = useSyncExternalStore(
    (onChange) => subscribeToSetup(user.id, onChange),
    () => getSetupSnapshot(user.id),
    () => null,
  );
  const savedSetup = getSavedSetupItems(setupSnapshot);
  const completedItems = savedSetup.items;

  useEffect(() => {
    if (!user) return;
    let active = true;

    void Promise.all([
      fetch("/api/resources?type=cluster", { cache: "no-store" }),
      fetch("/api/resources?type=workload", { cache: "no-store" }),
    ]).then(async ([clusterResponse, workloadResponse]) => {
      if (!active) return;
      if (!clusterResponse.ok || !workloadResponse.ok) {
        setWorkspaceError("Could not load your user-scoped workspace resources.");
        return;
      }
      const clusterPayload = await clusterResponse.json() as { resources?: unknown[] };
      const workloadPayload = await workloadResponse.json() as { resources?: unknown[] };
      if (!clusterPayload.resources || !workloadPayload.resources) {
        setWorkspaceError("Workspace resource data was incomplete.");
        return;
      }
      setOwnedClusterCount(clusterPayload.resources.length + workloadPayload.resources.length);
    }).catch((error: unknown) => {
      if (active) {
        setWorkspaceError(error instanceof Error ? error.message : "Could not load your workspace resources.");
      }
    });

    return () => {
      active = false;
    };
  }, [user]);

  async function signOut() {
    setIsSigningOut(true);
    setProfileError("");
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        credentials: "same-origin",
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setProfileError(result.error || "Unable to sign out. Please try again.");
        return;
      }
      window.location.replace("/login");
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : "Unable to sign out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  }

  function toggleSetupItem(id: string) {
    if (!user) return;
    const next = completedItems.includes(id)
      ? completedItems.filter((item) => item !== id)
      : [...completedItems, id];
    setWorkspaceError("");

    try {
      const key = getSetupStorageKey(user.id);
      window.localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent("faultplane:setup-change", { detail: key }));
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : "Unable to save your setup checklist.");
    }
  }

  const userName = getUserName(user);

  return (
    <section className="fp-personal-control" aria-labelledby="fp-personal-greeting">
      <header className="fp-personal-heading">
        <div>
          <div className="fp-personal-eyebrow-row">
            <div className="fp-personal-eyebrow">YOUR CONTROL PLANE</div>
            <span className="fp-personal-workspace-badge"><UserRound size={13} /> User-scoped workspace</span>
          </div>
          <h1 id="fp-personal-greeting">Hey {userName}, let&apos;s configure your FaultPlane runtime</h1>
          <p>Connect your runtime, configure recovery, and keep your AI workloads resilient.</p>
        </div>
        <div className="fp-personal-actions">
          <span className="fp-personal-account">{user?.email || "Loading your account…"}</span>
          <button type="button" className="fp-personal-signout" onClick={signOut} disabled={isSigningOut}>
            {isSigningOut ? "Signing out…" : "Sign Out"}
          </button>
        </div>
      </header>

      {profileError && <p className="fp-personal-error" role="alert">{profileError}</p>}
      {(workspaceError || savedSetup.error) && (
        <p className="fp-personal-error" role="alert">{workspaceError || savedSetup.error}</p>
      )}

      <div className="fp-personal-grid">
        <section className="fp-personal-panel fp-setup-panel">
          <div className="fp-personal-panel-heading">
            <div><span>GET STARTED</span><h2>Quick setup</h2></div>
            <small>
              {completedItems.length} of {setupItems.length} complete
              {ownedClusterCount !== null ? ` · ${ownedClusterCount} owned resources` : ""}
            </small>
          </div>
          <div className="fp-setup-list">
            {setupItems.map(({ id, label, icon: Icon }) => {
              const isComplete = completedItems.includes(id);
              return (
                <button
                  type="button"
                  className={`fp-setup-item${isComplete ? " is-complete" : ""}`}
                  key={id}
                  aria-pressed={isComplete}
                  disabled={!user}
                  onClick={() => toggleSetupItem(id)}
                >
                  <span className="fp-setup-item-icon"><Icon size={16} /></span>
                  <span>{label}</span>
                  {isComplete ? <Check className="fp-setup-check" size={17} /> : <Circle className="fp-setup-pending" size={17} />}
                </button>
              );
            })}
          </div>
        </section>

        <section className="fp-personal-panel fp-integrations-panel">
          <div className="fp-personal-panel-heading">
            <div><span>BUILT FOR YOUR STACK</span><h2>Runtime integrations</h2></div>
          </div>
          <div className="fp-integration-pills">
            {integrations.map((integration) => <span key={integration}>{integration}</span>)}
          </div>
        </section>
      </div>

      <section className="fp-personal-panel fp-telemetry-panel">
        <div className="fp-personal-panel-heading">
          <div><span>LIVE WORKSPACE SIGNALS</span><h2>Your telemetry</h2></div>
          <small>User-scoped measurements</small>
        </div>
        <div className="fp-telemetry-grid">
          {telemetry.map(({ label, icon: Icon }) => (
            <article className="fp-telemetry-card" key={label}>
              <span className="fp-telemetry-icon"><Icon size={16} /></span>
              <span className="fp-telemetry-label">{label}</span>
              <strong aria-label={`${label}: unavailable`}>—</strong>
              <small>Not available yet</small>
            </article>
          ))}
        </div>
        <p className="fp-telemetry-note">These measurements will appear when user-scoped runtime telemetry is available.</p>
      </section>
    </section>
  );
}
