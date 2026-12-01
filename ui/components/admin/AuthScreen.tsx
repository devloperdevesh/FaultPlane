"use client";

import Image from "next/image";
import { useState } from "react";
import Link from "next/link";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, ShieldCheck } from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap", variable: "--font-plus-jakarta" });
const jetBrains = JetBrains_Mono({ subsets: ["latin"], display: "swap", variable: "--font-jetbrains" });

function LoginScreen() {
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  function showProviderMessage(provider: string) {
    setMessage(`${provider} sign-in is unavailable because no identity provider is configured.`);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setMessage("");

    window.setTimeout(() => {
      setIsSubmitting(false);
      setMessage("Sign-in is unavailable because no identity provider is configured. Your credentials were not sent.");
    }, 650);
  }

  return (
    <main className={`fp-login-page ${plusJakarta.variable} ${jetBrains.variable}`}>
      <section className="fp-login-left">
        <div className="fp-login-content">
          <Link className="fp-login-brand" href="/login" aria-label="FaultPlane home">
            <Image src="/icon.png" alt="" width={36} height={36} className="rounded-lg" priority />
            <span>
              <strong>FaultPlane</strong>
              <small>AI Runtime Control Plane</small>
            </span>
          </Link>

          <div className="fp-login-form-area">
            <div className="fp-login-heading">
              <h1>{isCreatingAccount ? "Create your workspace" : "Welcome back"}</h1>
              <p>Sign in to manage cluster failover, live stream checkpoints, and Shield™ policies.</p>
            </div>

            <div className="fp-login-oauth">
              <button type="button" onClick={() => showProviderMessage("GitHub")}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="currentColor" d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.56.1.76-.24.76-.54v-2.08c-3.1.67-3.76-1.32-3.76-1.32-.5-1.28-1.23-1.62-1.23-1.62-1.01-.7.08-.69.08-.69 1.12.08 1.71 1.15 1.71 1.15 1 .1.77 2.45 3.74 1.76.1-.72.39-1.22.7-1.5-2.48-.28-5.09-1.24-5.09-5.52 0-1.22.44-2.22 1.15-3-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.05 1.14a10.6 10.6 0 0 1 5.55 0c2.11-1.43 3.04-1.14 3.04-1.14.61 1.54.23 2.68.11 2.96.72.78 1.15 1.78 1.15 3.01 0 4.29-2.61 5.23-5.1 5.5.4.35.75 1.03.75 2.08v3.08c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z" />
                </svg>
                Continue with GitHub
              </button>
              <button type="button" onClick={() => showProviderMessage("Google")}>
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
                  <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
                  <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 17.9l6.8-5.2Z" />
                  <path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4a20 20 0 0 0-18.2 11l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z" />
                </svg>
                Continue with Google
              </button>
            </div>

            <div className="fp-login-divider"><span>OR CONTINUE WITH EMAIL</span></div>

            <form className="fp-login-form" onSubmit={submit}>
              <label>
                Work email
                <span className="fp-login-input-wrap">
                  <Mail size={16} aria-hidden="true" />
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@company.com"
                  />
                </span>
              </label>

              <label>
                Password
                <span className="fp-login-input-wrap">
                  <LockKeyhole size={16} aria-hidden="true" />
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete={isCreatingAccount ? "new-password" : "current-password"}
                    minLength={8}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="••••••••"
                  />
                  <button
                    className="fp-login-password-toggle"
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>

              {!isCreatingAccount && (
                <div className="fp-login-links">
                  <span>Secure workspace access</span>
                  <Link href="/forgot-password">Forgot password?</Link>
                </div>
              )}

              <button className="fp-login-submit" type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <><LoaderCircle size={16} className="fp-login-spinner" /> Connecting securely…</>
                ) : (
                  <>{isCreatingAccount ? "Create your workspace" : "Sign in to Console"} <ArrowRight size={16} /></>
                )}
              </button>
            </form>

            {message && <p className="fp-login-message" role="status">{message}</p>}

            <p className="fp-login-switch">
              {isCreatingAccount ? "Already have an account?" : "New to FaultPlane?"}{" "}
              <button type="button" onClick={() => {
                setIsCreatingAccount((creating) => !creating);
                setMessage("");
              }}>
                {isCreatingAccount ? "Sign in" : "Create an account"}
              </button>
            </p>
          </div>

          <p className="fp-login-legal">
            By continuing, you agree to FaultPlane&apos;s Terms of Service and Privacy Policy.
          </p>
        </div>
      </section>

      <aside className="fp-login-right">
        <div className="fp-login-color-bar" aria-hidden="true" />
        <div className="fp-login-dot-grid" aria-hidden="true" />
        <div className="fp-login-aside-content">
          <div className="fp-login-card-frame">
            <div className="fp-login-value-card">
              <span className="fp-login-eyebrow">GLOBAL RUNTIME CONTROL PLANE <i /> ZERO CODE CHANGES</span>
              <h2>
                Keep AI agents <span className="fp-login-alive">alive</span> across server crashes.
              </h2>
              <ul>
                <li><span className="fp-login-dot blue" /><span><b className="fp-login-metric blue">9.4ms</b> deterministic socket handoff at the OS boundary</span></li>
                <li><span className="fp-login-dot green" /><span><b className="fp-login-metric green">0 lost tokens</b> across multi-hour LLM &amp; tool-calling streams</span></li>
                <li><span className="fp-login-dot yellow-red" /><span><b className="fp-login-shield-name">FaultPlane Shield™</b> Rust &amp; Linux eBPF/XDP runaway-token guard</span></li>
              </ul>
              <div className="fp-login-trace" aria-label="Recent kernel failover trace">
                <p><span>[11:20:04.102]</span> worker-01 SIGKILL trapped via EPOLLRDHUP (1.6ms)</p>
                <p><span>[11:20:04.111]</span> Ring buffer offset 0x37D2 spliced -&gt; worker-02 ACTIVE (0B lost)</p>
              </div>
            </div>
          </div>
          <div className="fp-login-status">
            <span><i />ALL RUNTIME REGIONS OPERATIONAL</span>
            <span>HANDOFF: 9.4ms <b>•</b> UPTIME: 99.98%</span>
          </div>
        </div>
      </aside>
    </main>
  );
}

export default function AuthScreen({ mode }: { mode: "login" | "signup" | "reset" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const title = mode === "signup" ? "Create your workspace" : "Reset your password";
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setMessage("Authentication is not connected yet. Configure a server-side identity provider before enabling sign-in, signup or password reset.");
  };

  if (mode === "login") return <LoginScreen />;

  return (
    <main className="fp-auth-page">
      <div className="fp-auth-brand">
        <div className="fp-brand-mark">✳</div>
        <div><strong>FaultPlane</strong><small>AI Runtime Control Plane</small></div>
      </div>
      <section className="fp-auth-card">
        <div className="fp-auth-symbol"><ShieldCheck size={22} /></div>
        <h1>{title}</h1>
        <p>{mode === "signup" ? "Start managing resilient AI workloads." : "Enter your work email and we’ll help you reset access."}</p>
        <form onSubmit={submit}>
          <label>Work email<div><Mail size={15} /><input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" /></div></label>
          {mode === "signup" && <label>Password<div><LockKeyhole size={15} /><input type="password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></div></label>}
          <button type="submit">{mode === "signup" ? "Create account" : "Send reset link"}<ArrowRight size={15} /></button>
        </form>
        {message && <div className="fp-auth-message">{message}</div>}
        <div className="fp-auth-bottom">{mode === "signup" ? <>Already have an account? <Link href="/login">Sign in</Link></> : <>New to FaultPlane? <Link href="/signup">Create an account</Link></>}</div>
      </section>
    </main>
  );
}
