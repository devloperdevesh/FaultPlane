"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, CheckCircle2, ShieldCheck } from "lucide-react";

const benefits = [
  "eBPF/XDP Kernel Guard",
  "Hard $/hr Runaway-Token Spend Caps",
  "Multi-Node GPU Failover",
  "Priority Support",
];

export default function ShieldProUpgradeModal({
  feature,
  onClose,
}: {
  feature: string;
  onClose: () => void;
}) {
  const [nodes, setNodes] = useState(1);
  const monthlyPrice = 299 + nodes * 29;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fp-control-modal-backdrop fp-upgrade-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="fp-upgrade-modal" role="dialog" aria-modal="true" aria-labelledby="fp-upgrade-title">
        <div className="fp-upgrade-modal-top">
          <span className="fp-upgrade-mark"><ShieldCheck size={18} /></span>
          <span className="fp-pro-badge">PRO</span>
          <button type="button" aria-label="Close upgrade dialog" onClick={onClose}>×</button>
        </div>
        <p className="fp-upgrade-kicker">FAULTPLANE SHIELD™ PRO</p>
        <h2 id="fp-upgrade-title">Production safeguards for your runtime</h2>
        <p className="fp-upgrade-context">
          <strong>{feature}</strong> is part of Shield™ Pro. Free Core remains available for a single local node.
        </p>
        <ul className="fp-upgrade-benefits">
          {benefits.map((benefit) => (
            <li key={benefit}><CheckCircle2 size={16} />{benefit}</li>
          ))}
        </ul>
        <div className="fp-node-price">
          <label htmlFor="fp-upgrade-nodes">GPU nodes <output htmlFor="fp-upgrade-nodes">{nodes}</output></label>
          <input
            id="fp-upgrade-nodes"
            type="range"
            min="1"
            max="50"
            step="1"
            value={nodes}
            onChange={(event) => setNodes(Number(event.currentTarget.value))}
          />
          <div className="fp-node-price-labels"><span>1 node</span><span>50 nodes</span></div>
        </div>
        <div className="fp-upgrade-total">
          <span>Estimated monthly price</span>
          <strong>${monthlyPrice.toLocaleString("en-US")}<small>/mo</small></strong>
          <small>$299/mo base + $29/node · {nodes} {nodes === 1 ? "node" : "nodes"}</small>
        </div>
        <Link
          className="fp-upgrade-cta"
          href={`/checkout?plan=shield-pro&nodes=${nodes}`}
          onClick={onClose}
        >
          Request Shield™ Pro access <ArrowUpRight size={16} />
        </Link>
        <p className="fp-runtime-note">GPU plans from $328/mo · 1–50 node configurations · Team-reviewed requests</p>
        <button type="button" className="fp-upgrade-dismiss" onClick={onClose}>Continue with Free Core</button>
      </section>
    </div>
  );
}
