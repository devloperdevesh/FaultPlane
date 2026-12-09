import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import ShieldProEarlyAccessButton from "./ShieldProEarlyAccessButton";

export default function ShieldProUpgrade() {
  return (
    <main className="fp-page fp-billing-page">
      <Link href="/dashboard" className="fp-billing-back"><ArrowLeft size={14} /> Back to Control Plane</Link>
      <header className="fp-billing-heading">
        <span>BILLING &amp; PLAN</span>
        <h1>Your FaultPlane plan, at a glance.</h1>
        <p>Review what’s included today and the safeguards available in early access.</p>
      </header>

      <div className="fp-billing-plans">
        <section className="fp-billing-core">
          <div className="fp-billing-plan-heading">
            <span className="fp-billing-plan-label"><ShieldCheck size={17} /> CURRENT PLAN</span>
            <span className="fp-billing-current-badge">ACTIVE · FREE</span>
          </div>
          <h2>FaultPlane Free Core</h2>
          <p>Ready to use now, with one node and no payment details required.</p>
          <div className="fp-billing-core-facts" aria-label="Free Core plan details">
            <article>
              <span>Included capacity</span>
              <strong>1/1 Node</strong>
            </article>
            <article>
              <span>License</span>
              <strong>Apache-2.0</strong>
            </article>
          </div>
          <ul>
            <li><CheckCircle2 size={15} />Core checkpointing</li>
            <li><CheckCircle2 size={15} />Runtime API keys</li>
            <li><CheckCircle2 size={15} />Community support</li>
          </ul>
        </section>

        <section className="fp-billing-pro">
          <div className="fp-billing-pro-heading">
            <span className="fp-billing-plan-label"><Sparkles size={17} /> DESIGN PARTNER PREVIEW</span>
            <span className="fp-pro-badge">EARLY ACCESS</span>
          </div>
          <h2>FaultPlane Shield™ Pro</h2>
          <p>Early Access / Design Partner Preview — free during YC Winter 2027 beta.</p>
          <ul className="fp-billing-benefits">
            <li><CheckCircle2 size={15} />eBPF/XDP kernel guard preview</li>
            <li><CheckCircle2 size={15} />Spend-control preview</li>
            <li><CheckCircle2 size={15} />Multi-node failover preview</li>
          </ul>
          <ShieldProEarlyAccessButton className="fp-upgrade-cta fp-early-access-button" />
          <p className="fp-billing-no-checkout">No checkout or payment details are required.</p>
        </section>
      </div>
    </main>
  );
}
