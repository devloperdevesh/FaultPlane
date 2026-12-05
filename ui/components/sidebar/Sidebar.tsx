"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  CircleDollarSign,
  Database,
  KeyRound,
  LayoutDashboard,
  Boxes,
  Settings,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import FaultPlaneMark from "../brand/FaultPlaneMark";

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

export default function Sidebar() {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [profileName, setProfileName] = useState("Workspace owner");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileError, setProfileError] = useState("");

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/session", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as { user?: { name?: string; email?: string }; error?: string };
        if (!active) return;
        if (!response.ok || !result.user) {
          setProfileError(result.error || "Unable to load your profile.");
          return;
        }
        setProfileName(result.user.name || result.user.email?.split("@")[0] || "Engineer");
        setProfileEmail(result.user.email || "");
      })
      .catch((error: unknown) => {
        if (active) setProfileError(error instanceof Error ? error.message : "Unable to load your profile.");
      });
    return () => { active = false; };
  }, []);

  return (
    <aside className={`fp-sidebar ${collapsed ? "is-collapsed" : ""}`}>
      <div className="fp-brand">
        <FaultPlaneMark className="fp-brand-mark" />
        {!collapsed && <div><strong>FaultPlane</strong><small>AI Runtime Control Plane</small></div>}
        <button className="fp-collapse" onClick={() => setCollapsed((value) => !value)} aria-label="Collapse sidebar">
          <ChevronLeft size={16} />
        </button>
      </div>
      <div className="fp-workspace-switch">
        <div className="fp-workspace-logo">{profileName.slice(0, 1).toUpperCase()}</div>
        {!collapsed && (
          <>
            <div>
              <strong>FaultPlane workspace</strong>
              <small title={profileError || undefined}>
                {profileError ? "Profile unavailable" : profileEmail || "Loading profile…"}
              </small>
            </div>
            <ChevronDown size={14} />
          </>
        )}
      </div>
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
      <div className={`fp-pro-card${collapsed ? " is-compact" : ""}`}>
        {collapsed ? (
          <Link className="fp-pro-card-compact-link" href="/pro" title="Upgrade to Shield Pro" aria-label="Upgrade to Shield Pro">
            <Sparkles size={17} />
          </Link>
        ) : (
          <>
            <div className="fp-pro-plan-line"><Sparkles size={15} /><strong>Free Plan</strong><span>1/1 Node Used</span></div>
            <div className="fp-pro-plan-progress" role="progressbar" aria-label="Free plan node usage" aria-valuemin={0} aria-valuemax={1} aria-valuenow={1}><i /></div>
            <Link className="fp-pro-upgrade-link" href="/pro">Upgrade to Shield™ Pro <span>→</span></Link>
          </>
        )}
      </div>
      <div className="fp-sidebar-bottom">
        <div className="fp-user-avatar">{profileName.slice(0, 1).toUpperCase()}</div>
        {!collapsed && (
          <div className="fp-user-info">
            <strong>{profileName}</strong>
            <small title={profileError || undefined}>
              {profileError ? "Profile unavailable" : profileEmail || "Loading profile…"}
            </small>
          </div>
        )}
        <button aria-label="Open account" onClick={() => window.location.assign("/account")}><ChevronDown size={15} /></button>
      </div>
    </aside>
  );
}
