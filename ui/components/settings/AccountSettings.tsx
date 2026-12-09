"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Moon, Sun, UserRound } from "lucide-react";
import { saveThemePreference, themePreferenceEvent, type ThemePreference } from "@/lib/themePreference";

type Profile = { name: string; email: string };

export default function AccountSettings() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [theme, setTheme] = useState<ThemePreference>("light");
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let initialTheme: ThemePreference = "light";
    try {
      initialTheme = window.localStorage.getItem("fp-theme") === "dark" ? "dark" : "light";
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not read the appearance preference.");
    }
    setTheme(initialTheme);
    document.documentElement.dataset.theme = initialTheme;

    const onThemeChange = (event: Event) => {
      const preference = (event as CustomEvent<ThemePreference>).detail;
      if (preference === "light" || preference === "dark") setTheme(preference);
    };
    window.addEventListener(themePreferenceEvent, onThemeChange);

    void fetch("/api/auth/session", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as { user?: { name?: string; email?: string }; error?: string };
        if (!response.ok || !result.user) throw new Error(result.error || "Unable to load your profile.");
        if (active) {
          setProfile({
            name: result.user.name || result.user.email?.split("@")[0] || "Engineer",
            email: result.user.email || "",
          });
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load your profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      window.removeEventListener(themePreferenceEvent, onThemeChange);
    };
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    try {
      saveThemePreference(next);
      setTheme(next);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your appearance preference.");
    }
  }

  async function signOut() {
    setSigningOut(true);
    setError("");
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        credentials: "same-origin",
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to sign out.");
      window.localStorage.removeItem("fp-demo-session");
      router.replace("/login");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <section className="fp-settings-account" aria-labelledby="fp-settings-account-title">
      <header>
        <span className="fp-settings-icon"><UserRound size={18} aria-hidden="true" /></span>
        <div>
          <h2 id="fp-settings-account-title">Account &amp; appearance</h2>
          <p>Manage your profile, theme, and session.</p>
        </div>
      </header>
      <div className="fp-settings-account-row">
        <div>
          <span>Signed-in profile</span>
          <strong>{loading ? "Loading profile…" : profile?.name ?? "Unavailable"}</strong>
          <small>{profile?.email || (loading ? " " : "Profile details unavailable")}</small>
        </div>
        <div className="fp-settings-control-actions">
          <button type="button" onClick={toggleTheme} aria-pressed={theme === "dark"}>
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            {theme === "dark" ? "Switch to Light" : "Switch to Dark"}
          </button>
          <button type="button" onClick={() => void signOut()} disabled={signingOut}>
            <LogOut size={15} />
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </div>
      {error && <p className="fp-settings-account-error" role="alert">{error}</p>}
    </section>
  );
}
