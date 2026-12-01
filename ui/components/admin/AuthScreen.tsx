"use client";

import Image from "next/image";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus_Jakarta_Sans } from "next/font/google";
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const plusJakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap", variable: "--font-plus-jakarta" });

function initializeAuthClient() {
  try {
    return { client: createClient(), error: null };
  } catch (error) {
    return {
      client: null,
      error: error instanceof Error ? error.message : "Supabase authentication is not configured.",
    };
  }
}

function LoginScreen({
  initialMode = "login",
  initialError,
  redirectPath = "/dashboard",
}: {
  initialMode?: "login" | "signup";
  initialError?: string;
  redirectPath?: string;
}) {
  const router = useRouter();
  const [authClient] = useState(initializeAuthClient);
  const supabase = authClient.client;
  const isCreatingAccount = initialMode === "signup";
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [oauthProvider, setOauthProvider] = useState<"github" | "google" | null>(null);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(
    authClient.error
      ? { type: "error", text: authClient.error }
      : initialError
        ? { type: "error", text: initialError }
        : null,
  );

  async function signInWithProvider(provider: "github" | "google") {
    if (!supabase) return;
    setOauthProvider(provider);
    setMessage(null);

    try {
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", redirectPath);
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: callbackUrl.toString() },
      });
      if (error) setMessage({ type: "error", text: error.message });
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to start sign-in. Please try again.",
      });
    } finally {
      setOauthProvider(null);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    if (isCreatingAccount && !fullName.trim()) {
      setMessage({ type: "error", text: "Enter your full name to create an account." });
      return;
    }
    if (isCreatingAccount && !acceptedTerms) {
      setMessage({ type: "error", text: "Agree to the Terms of Service and Privacy Policy to continue." });
      return;
    }
    setIsSubmitting(true);
    setMessage(null);

    try {
      if (isCreatingAccount) {
        const callbackUrl = new URL("/auth/callback", window.location.origin);
        callbackUrl.searchParams.set("next", redirectPath);
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: callbackUrl.toString(),
            data: {
              full_name: fullName.trim(),
              company_name: companyName.trim(),
            },
          },
        });

        if (error) {
          setMessage({ type: "error", text: error.message });
          return;
        }
        if (data.session) {
          router.push(redirectPath);
        } else {
          setMessage({
            type: "success",
            text: "Check your email for a confirmation link to finish creating your account.",
          });
        }
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setMessage({ type: "error", text: error.message });
        return;
      }
      router.push(redirectPath);
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to sign in. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className={`fp-login-page ${plusJakarta.variable}`}>
      <div className="fp-login-page-bar" aria-hidden="true" />
      <div className="fp-login-grid" aria-hidden="true" />
      <section className="fp-login-center" aria-labelledby="auth-title">
        <div className="fp-login-card-frame">
          <div className="fp-login-card">
            <header className="fp-login-header">
              <div className="fp-login-brand">
                <Image
                  src="/icon.png"
                  alt="FaultPlane"
                  width={64}
                  height={64}
                  className="fp-login-logo rounded-2xl shadow-2xs ring-1 ring-zinc-200/80"
                  preload
                />
              </div>
              <h1 id="auth-title">{isCreatingAccount ? "Create your account" : "Welcome back"}</h1>
              <p>{isCreatingAccount ? "Create an account to access your Control Plane" : "Sign in to access your Control Plane"}</p>
            </header>

            <div className="fp-login-oauth">
              <button type="button" aria-describedby={!supabase ? "auth-status" : undefined} onClick={() => signInWithProvider("google")} disabled={!supabase || isSubmitting || oauthProvider !== null}>
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
                  <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
                  <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 17.9l6.8-5.2Z" />
                  <path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4a20 20 0 0 0-18.2 11l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z" />
                </svg>
                {oauthProvider === "google" ? "Connecting to Google…" : "Continue with Google"}
              </button>
              <button type="button" aria-describedby={!supabase ? "auth-status" : undefined} onClick={() => signInWithProvider("github")} disabled={!supabase || isSubmitting || oauthProvider !== null}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="currentColor" d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.56.1.76-.24.76-.54v-2.08c-3.1.67-3.76-1.32-3.76-1.32-.5-1.28-1.23-1.62-1.23-1.62-1.01-.7.08-.69.08-.69 1.12.08 1.71 1.15 1.71 1.15 1 .1.77 2.45 3.74 1.76.1-.72.39-1.22.7-1.5-2.48-.28-5.09-1.24-5.09-5.52 0-1.22.44-2.22 1.15-3-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.05 1.14a10.6 10.6 0 0 1 5.55 0c2.11-1.43 3.04-1.14 3.04-1.14.61 1.54.23 2.68.11 2.96.72.78 1.15 1.78 1.15 3.01 0 4.29-2.61 5.23-5.1 5.5.4.35.75 1.03.75 2.08v3.08c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z" />
                </svg>
                {oauthProvider === "github" ? "Connecting to GitHub…" : "Continue with GitHub"}
              </button>
            </div>

            <div className="fp-login-divider"><span>Or continue with email</span></div>

            <form className="fp-login-form" onSubmit={submit}>
              {isCreatingAccount && (
                <div className="fp-login-field">
                  <label htmlFor="auth-full-name">Full Name<span className="fp-login-required" aria-hidden="true">*</span></label>
                  <span className="fp-login-input-wrap">
                    <input
                      id="auth-full-name"
                      type="text"
                      name="fullName"
                      autoComplete="name"
                      required
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="Enter your full name"
                    />
                  </span>
                </div>
              )}

              <div className="fp-login-field">
                <label htmlFor="auth-email">Work email<span className="fp-login-required" aria-hidden="true">*</span></label>
                <span className="fp-login-input-wrap">
                  <Mail size={16} aria-hidden="true" />
                  <input
                    id="auth-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="Enter your email address"
                  />
                </span>
              </div>

              <div className="fp-login-field">
                <label htmlFor="auth-password">Password<span className="fp-login-required" aria-hidden="true">*</span></label>
                <span className="fp-login-input-wrap">
                  <LockKeyhole size={16} aria-hidden="true" />
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete={isCreatingAccount ? "new-password" : "current-password"}
                    minLength={8}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                  />
                  <button
                    className="fp-login-password-toggle"
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-controls="auth-password"
                  >
                    {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                  </button>
                </span>
              </div>

              {isCreatingAccount && (
                <>
                  <div className="fp-login-field">
                    <label htmlFor="auth-company">Company Name <span className="fp-login-optional">(Optional)</span></label>
                    <span className="fp-login-input-wrap">
                      <input
                        id="auth-company"
                        type="text"
                        name="companyName"
                        autoComplete="organization"
                        value={companyName}
                        onChange={(event) => setCompanyName(event.target.value)}
                        placeholder="Enter your company name"
                      />
                    </span>
                  </div>
                  <label className="fp-login-consent">
                    <input
                      type="checkbox"
                      name="termsConsent"
                      required
                      checked={acceptedTerms}
                      onChange={(event) => setAcceptedTerms(event.target.checked)}
                    />
                    <span>
                      I agree to the{" "}
                      <Link href="https://faultplane-website.vercel.app/terms" target="_blank" rel="noopener noreferrer">
                        Terms of Service
                      </Link>{" "}
                      and{" "}
                      <Link href="https://faultplane-website.vercel.app/privacy" target="_blank" rel="noopener noreferrer">
                        Privacy Policy
                      </Link>.
                    </span>
                  </label>
                </>
              )}

              {!isCreatingAccount && (
                <div className="fp-login-links">
                  <Link href="/forgot-password">Forgot password?</Link>
                </div>
              )}

              <button className="fp-login-submit" type="submit" aria-describedby={!supabase ? "auth-status" : undefined} disabled={!supabase || isSubmitting || oauthProvider !== null}>
                {isSubmitting ? (
                  <><LoaderCircle size={16} className="fp-login-spinner" aria-hidden="true" /> {isCreatingAccount ? "Creating account..." : "Signing in..."}</>
                ) : (
                  isCreatingAccount ? "Sign Up Now" : "Sign in"
                )}
                {!isSubmitting && <ArrowRight size={15} aria-hidden="true" />}
              </button>
            </form>

            {message && (
              <p id="auth-status" className={`fp-login-message ${message.type}`} role={message.type === "error" ? "alert" : "status"}>
                {message.text}
              </p>
            )}

            <p className="fp-login-switch">
              {isCreatingAccount ? "Already have an account?" : "Don’t have an account?"}{" "}
              <Link href={isCreatingAccount ? "/login" : "/signup"}>
                {isCreatingAccount ? "Log In" : "Sign Up"}
              </Link>
            </p>
          </div>
        </div>
      </section>
      <footer className="fp-login-footer">
        <strong>Built For Production AI Infrastructure</strong>
        <span>OpenAI Compatible <i /> Anthropic SDK <i /> vLLM &amp; TGI <i /> Linux Kernel Ready</span>
        <a className="fp-login-site-link" href="https://faultplane-website.vercel.app/" target="_blank" rel="noopener noreferrer">
          Back to website
        </a>
      </footer>
    </main>
  );
}

function RecoveryScreen({ mode }: { mode: "reset" | "update" }) {
  const router = useRouter();
  const [authClient] = useState(initializeAuthClient);
  const supabase = authClient.client;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(
    authClient.error ? { type: "error", text: authClient.error } : null,
  );
  const isUpdatingPassword = mode === "update";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setIsSubmitting(true);
    setMessage(null);

    try {
      if (isUpdatingPassword) {
        if (password !== confirmPassword) {
          setMessage({ type: "error", text: "The passwords do not match." });
          return;
        }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) {
          setMessage({ type: "error", text: error.message });
          return;
        }
        router.push("/workspace");
        return;
      }

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/settings`,
      });
      if (error) {
        setMessage({ type: "error", text: error.message });
        return;
      }
      setMessage({ type: "success", text: "Check your email for the password reset link." });
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to complete this request. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className={`fp-login-page ${plusJakarta.variable}`}>
      <div className="fp-login-page-bar" aria-hidden="true" />
      <div className="fp-login-grid" aria-hidden="true" />
      <section className="fp-login-center" aria-labelledby="auth-title">
        <div className="fp-login-card-frame">
          <div className="fp-login-card">
            <header className="fp-login-header">
              <div className="fp-login-brand fp-reset-brand">
                <Image
                  src="/icon.png"
                  alt="FaultPlane logo"
                  width={36}
                  height={36}
                  className="rounded-xl shadow-2xs ring-1 ring-zinc-200/80"
                  preload
                />
                <strong>FaultPlane</strong>
              </div>
              <h1 id="auth-title">{isUpdatingPassword ? "Choose a new password" : "Reset your password"}</h1>
              <p>
                {isUpdatingPassword
                  ? "Create a new password for your account."
                  : "Enter your email address and we'll send you a secure reset link."}
              </p>
            </header>
            <form className="fp-login-form" onSubmit={submit}>
              {isUpdatingPassword ? (
                <>
                  <div className="fp-login-field">
                    <label htmlFor="auth-new-password">New password</label>
                    <span className="fp-login-input-wrap">
                      <LockKeyhole size={16} aria-hidden="true" />
                      <input id="auth-new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" />
                    </span>
                  </div>
                  <div className="fp-login-field">
                    <label htmlFor="auth-confirm-password">Confirm password</label>
                    <span className="fp-login-input-wrap">
                      <LockKeyhole size={16} aria-hidden="true" />
                      <input id="auth-confirm-password" type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter your password" />
                    </span>
                  </div>
                </>
              ) : (
                <div className="fp-login-field">
                  <label htmlFor="auth-recovery-email">Work email<span className="fp-login-required" aria-hidden="true">*</span></label>
                  <span className="fp-login-input-wrap">
                    <Mail size={16} aria-hidden="true" />
                    <input id="auth-recovery-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Enter your email address" />
                  </span>
                </div>
              )}
              <button className="fp-login-submit" type="submit" aria-describedby={!supabase ? "auth-status" : undefined} disabled={!supabase || isSubmitting}>
                {isSubmitting ? "Please wait..." : isUpdatingPassword ? "Update password" : "Send Reset Link"}
                {!isSubmitting && <ArrowRight size={15} aria-hidden="true" />}
              </button>
            </form>
            {message && (
              <p id="auth-status" className={`fp-login-message ${message.type}`} role={message.type === "error" ? "alert" : "status"}>
                {message.text}
              </p>
            )}
            <p className="fp-login-switch">
              <Link href="/login">← Back to Log In</Link>
            </p>
          </div>
        </div>
      </section>
      {!isUpdatingPassword && (
        <footer className="fp-login-footer">
          <strong>Built For Production AI Infrastructure</strong>
          <span>OpenAI Compatible <i /> Anthropic SDK <i /> vLLM &amp; TGI <i /> Linux Kernel Ready</span>
          <a className="fp-login-site-link" href="https://faultplane-website.vercel.app/" target="_blank" rel="noopener noreferrer">
            Back to website
          </a>
        </footer>
      )}
    </main>
  );
}

export default function AuthScreen({
  mode,
  authError,
  redirectPath,
}: {
  mode: "login" | "signup" | "reset" | "update";
  authError?: string;
  redirectPath?: string;
}) {
  if (mode === "login" || mode === "signup") {
    return <LoginScreen key={mode} initialMode={mode} initialError={authError} redirectPath={redirectPath} />;
  }

  return <RecoveryScreen mode={mode} />;
}
