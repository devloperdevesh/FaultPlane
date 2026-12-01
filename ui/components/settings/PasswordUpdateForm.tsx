"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

function initializeClient() {
  try {
    return { client: createClient(), error: null };
  } catch (error) {
    return {
      client: null,
      error: error instanceof Error ? error.message : "Supabase authentication is not configured.",
    };
  }
}

export default function PasswordUpdateForm() {
  const [auth] = useState(initializeClient);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(
    auth.error ? { type: "error", text: auth.error } : null,
  );

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth.client) return;
    if (password.length < 8) {
      setMessage({ type: "error", text: "Use a password with at least 8 characters." });
      return;
    }
    if (password !== confirmation) {
      setMessage({ type: "error", text: "The passwords do not match." });
      return;
    }

    setIsSubmitting(true);
    setMessage(null);
    try {
      const { error } = await auth.client.auth.updateUser({ password });
      if (error) {
        setMessage({ type: "error", text: error.message });
        return;
      }
      setPassword("");
      setConfirmation("");
      setMessage({ type: "success", text: "Your password has been updated." });
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to update your password. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="fp-settings-password">
      <div>
        <h2>Reset your password</h2>
        <p>Choose a new password to finish updating your account credentials.</p>
      </div>
      <form onSubmit={submit}>
        <label>
          New password
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="At least 8 characters"
          />
        </label>
        <label>
          Confirm new password
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            placeholder="Re-enter your password"
          />
        </label>
        <button type="submit" disabled={!auth.client || isSubmitting}>
          {isSubmitting ? "Updating password..." : "Update password"}
        </button>
      </form>
      {message && (
        <p className={`fp-settings-password-message ${message.type}`} role={message.type === "error" ? "alert" : "status"}>
          {message.text}
        </p>
      )}
    </section>
  );
}
