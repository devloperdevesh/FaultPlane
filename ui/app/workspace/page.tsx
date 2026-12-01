import Link from "next/link";
import { Activity, ArrowRight, ArrowUpRight, Boxes, Globe, ShieldCheck } from "lucide-react";

const nextSteps = [
  {
    number: "01",
    title: "Connect your infrastructure",
    description: "Bring a cluster into FaultPlane and see the workloads it can protect.",
    href: "/clusters",
    label: "Explore clusters",
    icon: Boxes,
  },
  {
    number: "02",
    title: "Set your recovery policy",
    description: "Choose how your workloads should respond when a dependency fails.",
    href: "/recovery-rules",
    label: "Configure recovery",
    icon: ShieldCheck,
  },
  {
    number: "03",
    title: "See the full picture",
    description: "Follow health, recovery activity, and performance from one view.",
    href: "/dashboard",
    label: "Open dashboard",
    icon: Activity,
  },
];

export default function WorkspacePage() {
  return (
    <main className="fp-workspace-page">
      <header className="fp-workspace-heading">
        <div>
          <div className="fp-eyebrow">GLOBAL WORKSPACE</div>
          <h1>Everything in sync.</h1>
          <p>One place to connect your infrastructure and keep AI workloads moving.</p>
        </div>
        <span className="fp-workspace-ready"><i />Workspace ready</span>
      </header>

      <section className="fp-workspace-hero">
        <div className="fp-workspace-hero-copy">
          <span className="fp-workspace-kicker"><i /> FAULTPLANE CONTROL PLANE</span>
          <h2>Resilience for every workload, everywhere.</h2>
          <p>
            Connect your clusters, set recovery preferences, and get a clear view of
            the systems your AI depends on.
          </p>
          <div className="fp-workspace-hero-actions">
            <Link href="/dashboard">Go to dashboard <ArrowRight size={15} /></Link>
            <span><Globe size={15} /> Built for global infrastructure</span>
          </div>
        </div>
        <div className="fp-workspace-globe" aria-hidden="true">
          <div className="fp-workspace-globe-ring ring-one" />
          <div className="fp-workspace-globe-ring ring-two" />
          <div className="fp-workspace-globe-core"><Globe size={62} strokeWidth={1} /></div>
          <span className="fp-workspace-orbit-dot dot-one" />
          <span className="fp-workspace-orbit-dot dot-two" />
          <span className="fp-workspace-orbit-dot dot-three" />
          <div className="fp-workspace-globe-caption">ONE CONTROL PLANE <span>·</span> EVERY REGION</div>
        </div>
      </section>

      <section className="fp-workspace-next">
        <div className="fp-workspace-section-heading">
          <div>
            <div className="fp-eyebrow">A CLEAR PLACE TO START</div>
            <h2>Make your first workload resilient</h2>
            <p>Set up the essentials at your own pace. You can change these choices anytime.</p>
          </div>
        </div>
        <div className="fp-workspace-step-grid">
          {nextSteps.map(({ number, title, description, href, label, icon: Icon }) => (
            <article className="fp-workspace-step" key={number}>
              <div className="fp-workspace-step-top">
                <span className="fp-workspace-step-icon"><Icon size={18} /></span>
                <span>{number}</span>
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
              <Link href={href}>{label} <ArrowUpRight size={14} /></Link>
            </article>
          ))}
        </div>
      </section>

      <footer className="fp-workspace-footer">
        <span><i /> Your workspace is ready when you are.</span>
        <Link href="/dashboard">Explore FaultPlane <ArrowRight size={13} /></Link>
      </footer>
    </main>
  );
}
