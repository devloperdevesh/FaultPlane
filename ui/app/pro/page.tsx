"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Shield, Sparkles } from "lucide-react";
import ShieldProEarlyAccessButton from "@/components/billing/ShieldProEarlyAccessButton";

const FREE_INCLUDED_AGENT_MINUTES = 10_000;
const SHIELD_PRO_BASE_PRICE = 299;
const SHIELD_PRO_NODE_PRICE = 29;
const EXTRA_AGENT_MINUTE_PRICE = 0.004;

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export default function ProPage() {
  const [activeNodes, setActiveNodes] = useState(3);
  const [agentMinutes, setAgentMinutes] = useState(50_000);
  const extraAgentMinutes = Math.max(0, agentMinutes - FREE_INCLUDED_AGENT_MINUTES);
  const nodeProtectionPrice = SHIELD_PRO_BASE_PRICE + activeNodes * SHIELD_PRO_NODE_PRICE;
  const usagePrice = extraAgentMinutes * EXTRA_AGENT_MINUTE_PRICE;
  const monthlyShieldPrice = nodeProtectionPrice + usagePrice;

  return (
    <main className="fp-pro-page">
      <header className="fp-pro-hero">
        <div className="fp-pro-eyebrow"><Sparkles size={14} /> FAULTPLANE SHIELD™ PRO <span>EARLY ACCESS</span></div>
        <h1>More protection,<br /><em>without a payment wall.</em></h1>
        <p>FaultPlane Free Core stays active for every signed-up user. Shield™ Pro is an early-access design partner preview, free during the YC Winter 2027 beta.</p>
        <div className="fp-pro-hero-actions">
          <a href="#plans" className="fp-pro-primary">Explore plans <ArrowRight size={16} /></a>
          <Link href="/dashboard" className="fp-pro-secondary">Back to dashboard</Link>
        </div>
        <div className="fp-pro-proof-row">
          <span><Shield size={14} /> Local Go daemon telemetry</span>
          <span>Free Core · 1/1 Node · Apache-2.0</span>
          <span>No payment details required</span>
        </div>
      </header>

      <section className="fp-pro-plans" aria-labelledby="fp-usage-estimator-title">
        <div className="fp-pro-section-heading">
          <div>
            <div className="fp-pro-kicker">HYBRID USAGE + NODE REVENUE MODEL</div>
            <h2 id="fp-usage-estimator-title">Agent Continuity &amp; Usage Estimator</h2>
            <p>Model monthly node protection and checkpointed agent-minute usage with transparent tiers.</p>
          </div>
        </div>
        <div className="fp-pro-feature-layout">
          <article className="fp-pro-feature-copy">
            <label htmlFor="fp-pro-nodes" className="block text-sm font-semibold">
              Active GPU Nodes: <output htmlFor="fp-pro-nodes">{activeNodes}</output>
            </label>
            <input
              id="fp-pro-nodes"
              type="range"
              min={1}
              max={50}
              step={1}
              value={activeNodes}
              onChange={(event) => setActiveNodes(Number(event.target.value))}
              className="mt-3 w-full accent-blue-600"
            />
            <div className="mt-1 flex justify-between text-xs text-slate-500">
              <span>1 node</span><span>50 nodes</span>
            </div>

            <label htmlFor="fp-pro-agent-minutes" className="mt-6 block text-sm font-semibold">
              Agent Runtime Minutes / Month:{" "}
              <output htmlFor="fp-pro-agent-minutes">{agentMinutes.toLocaleString("en-US")}</output>
            </label>
            <input
              id="fp-pro-agent-minutes"
              type="range"
              min={FREE_INCLUDED_AGENT_MINUTES}
              max={1_000_000}
              step={10_000}
              value={agentMinutes}
              onChange={(event) => setAgentMinutes(Number(event.target.value))}
              className="mt-3 w-full accent-blue-600"
            />
            <div className="mt-1 flex justify-between text-xs text-slate-500">
              <span>10,000 min</span><span>1,000,000 min</span>
            </div>
            <p className="fp-pro-small-note">
              Free Core includes 1 local node and the first 10,000 checkpointed agent-minutes each month.
            </p>
          </article>

          <article className="fp-pro-feature-card" aria-live="polite">
            <div className="fp-pro-card-top"><span><Shield size={14} /> MONTHLY ESTIMATE</span></div>
            <h3>Cluster protection + usage</h3>
            <ul>
              <li><Check size={14} /> Node protection: {formatCurrency(SHIELD_PRO_BASE_PRICE)} base + {formatCurrency(activeNodes * SHIELD_PRO_NODE_PRICE)} for {activeNodes} nodes</li>
              <li><Check size={14} /> Extra usage: {extraAgentMinutes.toLocaleString("en-US")} min × $0.004 = {formatCurrency(usagePrice)}</li>
            </ul>
            <div className="mt-6 border-t border-slate-200 pt-4 dark:border-slate-700">
              <div className="text-xs text-slate-500">Estimated Shield™ Pro monthly total</div>
              <strong className="mt-1 block text-3xl font-bold">{formatCurrency(monthlyShieldPrice)}<span className="text-sm font-normal">/mo</span></strong>
            </div>
            <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">Estimated compute waste avoided</div>
              <strong className="mt-1 block text-xl">
                {formatCurrency(monthlyShieldPrice * 3)}–{formatCurrency(monthlyShieldPrice * 5)}
              </strong>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Illustrative 3×–5× retry-savings model applied to estimated protection spend; not a guaranteed outcome.
              </p>
            </div>
          </article>
        </div>
      </section>

      <section id="plans" className="fp-pro-plans">
        <div className="fp-pro-section-heading">
          <div>
            <div className="fp-pro-kicker">AVAILABLE TO EVERY SIGNED-UP USER</div>
            <h2>Free Core is ready now. Shield™ Pro is in preview.</h2>
            <p>Use the core runtime today; request design-partner access to preview upcoming safeguards.</p>
          </div>
        </div>
        <div className="fp-plan-grid fp-plan-grid-two">
          <article className="fp-plan-card">
            <div className="fp-plan-label">FREE CORE · APACHE-2.0</div>
            <h3>FaultPlane Free Core</h3>
            <div className="fp-plan-price">$0<small>/mo</small></div>
            <p className="fp-plan-desc">An active, open-source runtime for every signed-up user with one node included.</p>
            <ul>
              <li><Check size={14} /> 1 local node · no payment required</li>
              <li><Check size={14} /> First 10,000 checkpointed agent-minutes/mo included</li>
              <li><Check size={14} /> Core checkpointing</li>
              <li><Check size={14} /> Runtime API keys</li>
              <li><Check size={14} /> Community support</li>
            </ul>
            <Link className="fp-plan-outline" href="/dashboard">Continue with Free Core <ArrowRight size={14} /></Link>
          </article>

          <article className="fp-plan-card featured">
            <div className="fp-plan-ribbon">DESIGN PARTNER PREVIEW</div>
            <div className="fp-plan-label">FREE DURING YC WINTER 2027 BETA</div>
            <h3>FaultPlane Shield™ Pro</h3>
            <p className="fp-plan-desc">$299/mo + $29/node + $0.004 per extra agent-minute. Free during the early-access beta.</p>
            <ul>
              <li><Check size={14} /> eBPF/XDP kernel guard preview</li>
              <li><Check size={14} /> Spend-control preview</li>
              <li><Check size={14} /> Multi-node failover preview</li>
              <li><Check size={14} /> Direct design-partner feedback</li>
            </ul>
            <ShieldProEarlyAccessButton className="fp-plan-cta fp-early-access-button" />
          </article>
        </div>
      </section>
    </main>
  );
}
