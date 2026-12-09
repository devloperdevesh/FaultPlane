"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { notifyWorkspaceChange, workspaceStorageKey } from "@/lib/workspacePreference";

const roles = ["Founder", "Software Engineering", "Data or ML", "Platform / Infra", "Student", "Other"];

export default function OnboardingFlow({
  userId,
  onComplete,
}: {
  userId: string;
  onComplete?: (workspaceName: string) => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [role, setRole] = useState("");
  const [projectName, setProjectName] = useState("");
  const [error, setError] = useState("");

  function complete(workspaceName: string) {
    try {
      const storageKey = workspaceStorageKey(userId);
      const saved = window.localStorage.getItem(storageKey);
      let workspaces: Array<{ id: string; name: string }> = [];
      if (saved !== null) {
        const parsed: unknown = JSON.parse(saved);
        if (
          !parsed
          || typeof parsed !== "object"
          || !("workspaces" in parsed)
          || !Array.isArray(parsed.workspaces)
          || !parsed.workspaces.every((workspace) =>
            workspace !== null
            && typeof workspace === "object"
            && "id" in workspace
            && typeof workspace.id === "string"
            && "name" in workspace
            && typeof workspace.name === "string",
          )
        ) {
          throw new Error("Saved workspace data is invalid.");
        }
        workspaces = parsed.workspaces;
      }

      const primary = workspaces.find((workspace) => workspace.id === "primary");
      if (primary) primary.name = workspaceName;
      else workspaces.unshift({ id: "primary", name: workspaceName });
      window.localStorage.setItem(storageKey, JSON.stringify({
        workspaces,
        activeWorkspaceId: "primary",
      }));
      window.localStorage.setItem(`faultplane:onboarding-complete:${userId}`, "true");
      window.localStorage.setItem(`faultplane:onboarding-role:${userId}`, role);
      notifyWorkspaceChange(userId, { id: "primary", name: workspaceName });
      setError("");
      onComplete?.(workspaceName);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your workspace.");
    }
  }

  function finish() {
    const name = projectName.trim();
    if (!name) return;
    complete(`${name} Workspace`);
  }

  function skip() {
    complete("My Workspace");
  }

  return (
    <div className="fp-onboarding-backdrop" role="presentation">
      <section className="fp-onboarding-modal" role="dialog" aria-modal="true" aria-labelledby="fp-onboarding-title">
        <header>
          <span>Step {step} of 2</span>
          <button type="button" onClick={skip}>Skip</button>
        </header>
        {step === 1 ? (
          <div className="fp-onboarding-step">
            <h2 id="fp-onboarding-title">What best describes your role?</h2>
            <div className="fp-role-pills">
              {roles.map((choice) => (
                <button
                  type="button"
                  key={choice}
                  className={role === choice ? "is-active" : ""}
                  onClick={() => setRole(choice)}
                >
                  {role === choice && <Check size={13} />}
                  {choice}
                </button>
              ))}
            </div>
            <div className="fp-onboarding-actions">
              <button type="button" className="fp-control-primary" disabled={!role} onClick={() => setStep(2)}>
                Continue <ArrowRight size={14} />
              </button>
            </div>
          </div>
        ) : (
          <div className="fp-onboarding-step">
            <h2 id="fp-onboarding-title">Which project or company is this for?</h2>
            <label>
              <span>Project or workspace name</span>
              <input
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                placeholder="acme.ai or My Agent Stack"
                autoFocus
              />
            </label>
            <div className="fp-onboarding-actions">
              <button type="button" onClick={() => setStep(1)}><ArrowLeft size={14} /> Back</button>
              <button type="button" className="fp-control-primary" disabled={!projectName.trim()} onClick={finish}>
                Launch Workspace <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}
        {error && <p className="fp-control-error" role="alert">{error}</p>}
      </section>
    </div>
  );
}
