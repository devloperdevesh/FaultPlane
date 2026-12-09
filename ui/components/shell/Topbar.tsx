"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, CreditCard, KeyRound, LogOut, Menu, Moon, Settings, Sun, X } from "lucide-react";
import FaultPlaneMark from "@/components/brand/FaultPlaneMark";
import CommandPalette from "@/components/CommandPalette";
import { saveThemePreference, themePreferenceEvent } from "@/lib/themePreference";

const destinations = [
  ["Dashboard", "/dashboard"],
  ["Clusters & Workers", "/clusters"],
  ["Checkpoints & Events", "/checkpoints"],
  ["API Keys", "/api-keys"],
  ["Shield™ Pro", "/pro"],
  ["Billing & Plan", "/billing"],
  ["Settings", "/settings"],
] as const;

export default function Topbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [profileName, setProfileName] = useState("Loading profile…");
  const [profileEmail, setProfileEmail] = useState("");
  const [signOutError, setSignOutError] = useState("");
  const [isSigningOut, setIsSigningOut] = useState(false);
  useEffect(() => {
    let isDark = false;
    try {
      isDark = localStorage.getItem("fp-theme") === "dark";
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Could not read the appearance preference.");
    }
    const themeTimer = window.setTimeout(() => setDark(isDark), 0);
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
    const onThemeChange = (event: Event) => {
      const preference = (event as CustomEvent<"light" | "dark">).detail;
      if (preference === "light" || preference === "dark") setDark(preference === "dark");
    };
    window.addEventListener(themePreferenceEvent, onThemeChange);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setProfileOpen(false); setNoticeOpen(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(themeTimer);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(themePreferenceEvent, onThemeChange);
    };
  }, []);

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/session", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as { user?: { name?: string; email?: string }; error?: string };
        if (!active) return;
        if (!response.ok || !result.user) {
          setProfileName("Profile unavailable");
          setSignOutError(result.error || "Unable to load your profile.");
          return;
        }
        setProfileName(result.user.name || result.user.email?.split("@")[0] || "Engineer");
        setProfileEmail(result.user.email || "");
      })
      .catch((error: unknown) => {
        if (active) {
          setProfileName("Profile unavailable");
          setSignOutError(error instanceof Error ? error.message : "Unable to load your profile.");
        }
      });
    return () => { active = false; };
  }, []);

  const toggleTheme = () => {
    const next = dark ? "light" : "dark";
    try {
      saveThemePreference(next);
      setDark(next === "dark");
      setSignOutError("");
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Could not save the appearance preference.");
    }
  };
  const go = (href: string) => { router.push(href); setProfileOpen(false); setMobileNav(false); };
  const signOut = async () => {
    setIsSigningOut(true);
    setSignOutError("");
    try {
      const response = await fetch("/api/auth/sign-out", { method: "POST", credentials: "same-origin" });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setSignOutError(result.error || "Unable to sign out. Please try again.");
        return;
      }
      localStorage.removeItem("fp-demo-session");
      router.replace("/login");
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Unable to sign out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  };

  return <header className="fp-topbar">
    <button className="fp-icon-button fp-mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(v => !v)}><Menu size={18}/></button>
    <div className="fp-mobile-brand"><FaultPlaneMark/><strong>FaultPlane</strong></div>
    <div className="fp-search-wrap"><CommandPalette /></div>
    <div className="fp-topbar-actions">
      <button className="fp-icon-button" aria-label="Toggle theme" onClick={toggleTheme}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</button>
      <div className="fp-popover-anchor"><button className="fp-icon-button fp-bell" aria-label="Notifications" onClick={() => setNoticeOpen(v => !v)}><Bell size={18}/></button>{noticeOpen && <div className="fp-popover fp-notice"><strong>Operational activity</strong><p className="fp-muted">Check the live daemon event feed for recorded activity.</p><button onClick={() => go("/checkpoints")}>Open Checkpoints &amp; Events →</button></div>}</div>
      <div className="fp-popover-anchor"><button className="fp-avatar" aria-label="Open profile menu" onClick={() => setProfileOpen(v => !v)}>{profileName.slice(0, 1).toUpperCase()}</button>{profileOpen && <div className="fp-popover fp-profile"><div className="fp-profile-head"><span className="fp-avatar large">{profileName.slice(0, 1).toUpperCase()}</span><div><strong>{profileName}</strong><small>{profileEmail || "Email not available"}</small></div></div><button onClick={() => go("/api-keys")}><KeyRound size={15}/> API keys</button><button onClick={() => go("/pro")}><CreditCard size={15}/> Shield™ Pro</button><button onClick={() => go("/billing")}><CreditCard size={15}/> Billing &amp; plan</button><button onClick={() => go("/settings")}><Settings size={15}/> Settings</button><div className="fp-popover-divider"/>{signOutError && <p className="fp-auth-message error" role="alert">{signOutError}</p>}<button disabled={isSigningOut} onClick={signOut}><LogOut size={15}/>{isSigningOut ? "Signing out..." : "Sign out"}</button></div>}</div>
    </div>
    {mobileNav && <div className="fp-mobile-nav"><button className="fp-mobile-close" onClick={() => setMobileNav(false)}><X size={18}/></button>{destinations.map(([label, href]) => <button key={href} className={pathname === href ? "active" : ""} onClick={() => go(href)}>{label}</button>)}<button className="fp-mobile-upgrade" onClick={() => go("/pro")}>Upgrade to Shield™ Pro →</button></div>}
  </header>;
}
