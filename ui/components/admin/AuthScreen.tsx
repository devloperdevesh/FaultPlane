"use client";

import Image from "next/image";
import Link from "next/link";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { useState, type FormEvent } from "react";

const plusJakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap", variable: "--font-plus-jakarta" });
const jetBrains = JetBrains_Mono({ subsets: ["latin"], display: "swap", variable: "--font-jetbrains" });

const copy = {
  login: {
    title: "Welcome back",
    description: "Sign in to manage cluster failover, live stream checkpoints, and Shield™ policies.",
    action: "Sign in to Console",
  },
  signup: {
    title: "Create your workspace",
    description: "Set up an account to manage your AI workloads.",
    action: "Create account",
  },
  reset: {
    title: "Reset your password",
    description: "Enter the work email associated with your account.",
    action: "Send reset link",
  },
};

export default function AuthScreen({ mode }: { mode: keyof typeof copy }) {
  const isLogin = mode === "login";
  const [showPassword, setShowPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { title, description, action } = copy[mode];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  return (
    <main className={`fp-login-page ${plusJakarta.variable} ${jetBrains.variable}`}>
      <section className="fp-login-left" aria-labelledby="auth-title">
        <div className="fp-login-content">
          <Link className="fp-login-brand" href="/login" aria-label="FaultPlane home">
            <Image src="/icon.png" alt="" width={36} height={36} className="rounded-lg" preload />
            <span>
              <strong>FaultPlane</strong>
              <small>AI Runtime Control Plane</small>
            </span>
          </Link>

          <div className="fp-login-form-area">
            <div className="fp-login-heading">
              <h1 id="auth-title">{title}</h1>
              <p>{description}</p>
            </div>

            {isLogin && (
              <>
                <div className="fp-login-oauth">
                  <button type="button" aria-describedby="auth-provider-note" disabled>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="currentColor" d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.56.1.76-.24.76-.54v-2.08c-3.1.67-3.76-1.32-3.76-1.32-.5-1.28-1.23-1.62-1.23-1.62-1.01-.7.08-.69.08-.69 1.12.08 1.71 1.15 1.71 1.15 1 .1.77 2.45 3.74 1.76.1-.72.39-1.22.7-1.5-2.48-.28-5.09-1.24-5.09-5.52 0-1.22.44-2.22 1.15-3-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.05 1.14a10.6 10.6 0 0 1 5.55 0c2.11-1.43 3.04-1.14 3.04-1.14.61 1.54.23 2.68.11 2.96.72.78 1.15 1.78 1.15 3.01 0 4.29-2.61 5.23-5.1 5.5.4.35.75 1.03.75 2.08v3.08c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z" />
                    </svg>
                    Continue with GitHub
                  </button>
                  <button type="button" aria-describedby="auth-provider-note" disabled>
                    <svg viewBox="0 0 48 48" aria-hidden="true">
                      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
                      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
                      <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 17.9l6.8-5.2Z" />
                      <path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4a20 20 0 0 0-18.2 11l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z" />
                    </svg>
                    Continue with Google
                  </button>
                </div>
                <p id="auth-provider-note" className="fp-login-note">
                  GitHub and Google sign-in are unavailable until OAuth is configured.
                </p>
                <div className="fp-login-divider"><span>OR CONTINUE WITH EMAIL</span></div>
              </>
            )}

            <form className="fp-login-form" onSubmit={submit}>
              <div className="fp-login-field">
                <label htmlFor="auth-email">Work email</label>
                <div className="fp-login-input-wrap">
                  <Mail size={16} aria-hidden="true" />
                  <input id="auth-email" type="email" autoComplete="email" placeholder="you@company.com" required />
                </div>
              </div>

              {mode !== "reset" && (
                <div className="fp-login-field">
                  <label htmlFor="auth-password">Password</label>
                  <div className="fp-login-input-wrap">
                    <LockKeyhole size={16} aria-hidden="true" />
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={isLogin ? "current-password" : "new-password"}
                      placeholder="At least 8 characters"
                      minLength={8}
                      required
                    />
                    <button
                      className="fp-login-password-toggle"
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-controls="auth-password"
                      onClick={() => setShowPassword((visible) => !visible)}
                    >
                      {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </button>
                  </div>
                </div>
              )}

              {isLogin && (
                <div className="fp-login-links">
                  <span>Secure workspace access</span>
                  <Link href="/forgot-password">Forgot password?</Link>
                </div>
              )}

              <p id="auth-preview-note" className="fp-login-note">
                Authentication is currently unavailable. This form does not send your credentials.
              </p>
              <button className="fp-login-submit" type="submit" aria-describedby="auth-preview-note">
                {action} <ArrowRight size={16} aria-hidden="true" />
              </button>
              <div role="status" className={submitted ? "fp-login-message" : undefined}>
                {submitted && "Authentication is unavailable. No credentials were sent."}
              </div>
            </form>

            <p className="fp-login-switch">
              {isLogin ? (
                <>New to FaultPlane? <Link href="/signup">Create an account</Link></>
              ) : (
                <>Already have an account? <Link href="/login">Sign in</Link></>
              )}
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
