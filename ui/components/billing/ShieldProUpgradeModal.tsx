"use client";

import { useEffect } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import ShieldProEarlyAccessButton from "./ShieldProEarlyAccessButton";

export default function ShieldProUpgradeModal({
  feature,
  onClose,
}: {
  feature: string;
  onClose: () => void;
}) {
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
          <span className="fp-pro-badge">EARLY ACCESS</span>
          <button type="button" aria-label="Close upgrade dialog" onClick={onClose}>×</button>
        </div>
        <p className="fp-upgrade-kicker">FAULTPLANE SHIELD™ PRO</p>
        <h2 id="fp-upgrade-title">Help shape the next runtime safeguards</h2>
        <p className="fp-upgrade-context">
          <strong>{feature}</strong> is planned for Shield™ Pro. Free Core remains active with one node; there is no payment wall.
        </p>
        <ul className="fp-upgrade-benefits">
          <li><CheckCircle2 size={16} />Early Access / Design Partner Preview</li>
          <li><CheckCircle2 size={16} />Free during YC Winter 2027 beta</li>
          <li><CheckCircle2 size={16} />No checkout or payment details</li>
        </ul>
        <ShieldProEarlyAccessButton className="fp-upgrade-cta fp-early-access-button" />
        <button type="button" className="fp-upgrade-dismiss" onClick={onClose}>Continue with Free Core</button>
      </section>
    </div>
  );
}
