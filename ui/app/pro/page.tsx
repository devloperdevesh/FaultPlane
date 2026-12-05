"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Shield, Sparkles } from "lucide-react";

const shieldFeatures = [
  "eBPF/XDP Kernel Guard",
  "Hard $/hr Runaway-Token Spend Caps",
  "Multi-Node GPU Failover",
  "Priority Support",
];

export default function ProPage() {
  const [nodes, setNodes] = useState(1);
  const monthlyPrice = 299 + nodes * 29;

  return (
    <main className="fp-pro-page">
      <header className="fp-pro-hero">
        <div className="fp-pro-eyebrow"><Sparkles size={14} /> FAULTPLANE SHIELD™ PRO <span>PAID PLAN</span></div>
        <h1>Protect critical agent workloads<br /><em>as your runtime grows.</em></h1>
        <p>Keep a single local node on Free Core. Add Shield™ Pro safeguards and multi-node GPU failover when your deployment needs them.</p>
        <div className="fp-pro-hero-actions">
          <a href="#plans" className="fp-pro-primary">Compare plans <ArrowRight size={16} /></a>
          <Link href="/dashboard" className="fp-pro-secondary">Back to dashboard</Link>
        </div>
        <div className="fp-pro-proof-row">
          <span><Shield size={14} /> Local Go daemon telemetry</span>
          <span>Free Core · Apache-2.0</span>
          <span>Request flow; no payment is processed here</span>
        </div>
      </header>

      <section id="plans" className="fp-pro-plans">
        <div className="fp-pro-section-heading">
          <div>
            <div className="fp-pro-kicker">PLAN COMPARISON</div>
            <h2>Start free. Add protection when you need it.</h2>
            <p>Shield™ Pro pricing is calculated from the selected GPU node count.</p>
          </div>
        </div>
        <div className="fp-plan-grid fp-plan-grid-two">
          <article className="fp-plan-card">
            <div className="fp-plan-label">FREE · APACHE-2.0</div>
            <h3>FaultPlane Core</h3>
            <div className="fp-plan-price">Free</div>
            <p className="fp-plan-desc">Open-source runtime for local development and a single-node setup.</p>
            <ul>
              <li><Check size={14} /> Single-node runtime</li>
              <li><Check size={14} /> Core checkpointing</li>
              <li><Check size={14} /> Runtime API keys</li>
              <li><Check size={14} /> Community support</li>
            </ul>
            <Link className="fp-plan-outline" href="/dashboard">Continue with Free Core <ArrowRight size={14} /></Link>
          </article>

          <article className="fp-plan-card featured">
            <div className="fp-plan-ribbon">SHIELD™ PRO</div>
            <div className="fp-plan-label">PRODUCTION SAFEGUARDS</div>
            <h3>FaultPlane Shield™ Pro</h3>
            <p className="fp-plan-desc">Kernel protection, spend controls, multi-node failover, and priority support.</p>
            <ul>{shieldFeatures.map((feature) => <li key={feature}><Check size={14} /> {feature}</li>)}</ul>
            <div className="fp-billing-node-picker">
              <label htmlFor="fp-pro-nodes">GPU nodes <output htmlFor="fp-pro-nodes">{nodes}</output></label>
              <input
                id="fp-pro-nodes"
                type="range"
                min="1"
                max="50"
                step="1"
                value={nodes}
                onChange={(event) => setNodes(Number(event.currentTarget.value))}
              />
              <div className="fp-billing-range-labels"><span>1 node</span><span>50 nodes</span></div>
            </div>
            <div className="fp-billing-price">
              <strong>${monthlyPrice.toLocaleString("en-US")}<small>/mo</small></strong>
              <span>$299/mo base + $29/node · {nodes} {nodes === 1 ? "node" : "nodes"}</span>
            </div>
            <Link className="fp-plan-cta" href={`/checkout?plan=shield-pro&nodes=${nodes}`}>
              Activate Shield™ Pro <ArrowRight size={15} />
            </Link>
            <div className="fp-plan-foot">Request review only. No charge or license activation occurs on this page.</div>
          </article>
        </div>
      </section>
    </main>
  );
}
