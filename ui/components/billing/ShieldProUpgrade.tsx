"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowUpRight, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";

const benefits = [
  "eBPF/XDP Kernel Guard",
  "Hard $/hr Runaway-Token Spend Caps",
  "Multi-Node GPU Failover",
  "Priority Support",
];

export default function ShieldProUpgrade() {
  const [nodes, setNodes] = useState(1);
  const monthlyPrice = 299 + nodes * 29;

  return (
    <main className="fp-page fp-billing-page">
      <Link href="/dashboard" className="fp-billing-back"><ArrowLeft size={14} /> Back to Control Plane</Link>
      <header className="fp-billing-heading">
        <span>BILLING &amp; PLAN</span>
        <h1>Keep your runtime resilient as you grow.</h1>
        <p>FaultPlane Core remains free and open source. Shield™ Pro adds production safeguards and multi-node recovery.</p>
      </header>

      <div className="fp-billing-plans">
        <section className="fp-billing-core">
          <div className="fp-billing-plan-label"><ShieldCheck size={17} /> CURRENT PLAN</div>
          <h2>Free Core</h2>
          <p>Get started with a local daemon and one-node runtime.</p>
          <ul>
            <li><CheckCircle2 size={15} />Single-node runtime</li>
            <li><CheckCircle2 size={15} />Core checkpointing</li>
            <li><CheckCircle2 size={15} />Community support</li>
          </ul>
          <span className="fp-billing-current-badge">Active · $0</span>
        </section>

        <section className="fp-billing-pro">
          <div className="fp-billing-pro-heading">
            <span className="fp-billing-plan-label"><Sparkles size={17} /> FAULTPLANE SHIELD™ PRO</span>
            <span className="fp-pro-badge">PRO</span>
          </div>
          <h2>FaultPlane Shield™ Pro</h2>
          <p>Choose your initial GPU node count to estimate the monthly price.</p>
          <ul className="fp-billing-benefits">
            {benefits.map((benefit) => <li key={benefit}><CheckCircle2 size={15} />{benefit}</li>)}
          </ul>
          <div className="fp-billing-node-picker">
            <label htmlFor="fp-billing-nodes">GPU nodes <output htmlFor="fp-billing-nodes">{nodes}</output></label>
            <input
              id="fp-billing-nodes"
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
          <Link className="fp-upgrade-cta" href={`/checkout?plan=shield-pro&nodes=${nodes}`}>
            Request Shield™ Pro access <ArrowUpRight size={16} />
          </Link>
          <small className="fp-billing-preview-note">Request review only. No payment is processed or production licence issued in this preview.</small>
        </section>
      </div>
    </main>
  );
}
