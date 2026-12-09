import Link from "next/link";

const FREE_AGENT_MINUTE_QUOTA = 10_000;
const CURRENT_AGENT_MINUTES_USED = 0;
const LOCAL_NODES_USED = 1;
const LOCAL_NODE_LIMIT = 1;

function UsageMeter({
  label,
  value,
  maximum,
  valueText,
}: {
  label: string;
  value: number;
  maximum: number;
  valueText: string;
}) {
  const percentage = Math.min(100, Math.max(0, (value / maximum) * 100));

  return (
    <div>
      <div className="flex items-center justify-between gap-4 text-sm">
        <span className="font-medium text-slate-700 dark:text-slate-200">{label}</span>
        <span className="shrink-0 text-slate-600 dark:text-slate-300">{valueText}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={maximum}
        aria-valuenow={value}
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
      >
        <div
          aria-hidden="true"
          className="h-full rounded-full bg-blue-600 transition-[width]"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

export default function ShieldProUpgrade() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8">
      <section
        aria-labelledby="fp-billing-title"
        className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-widest text-blue-700 dark:text-blue-300">CURRENT ACTIVE SUBSCRIPTION</p>
            <h1 id="fp-billing-title" className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              FaultPlane Free Core
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              $0/mo <span aria-hidden="true">·</span> Active
            </p>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
            ACTIVE
          </span>
        </div>

        <div className="mt-8 grid gap-5">
          <div className="rounded-xl border border-zinc-200 p-5 dark:border-slate-800">
            <UsageMeter
              label="Local Node Used"
              value={LOCAL_NODES_USED}
              maximum={LOCAL_NODE_LIMIT}
              valueText={`${LOCAL_NODES_USED} / ${LOCAL_NODE_LIMIT}`}
            />
          </div>

          <div className="rounded-xl border border-zinc-200 p-5 dark:border-slate-800">
            <UsageMeter
              label="Agent-Minutes Used"
              value={CURRENT_AGENT_MINUTES_USED}
              maximum={FREE_AGENT_MINUTE_QUOTA}
              valueText={`${CURRENT_AGENT_MINUTES_USED.toLocaleString("en-US")} / ${FREE_AGENT_MINUTE_QUOTA.toLocaleString("en-US")} Free Quota`}
            />
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              No agent-minute usage is currently recorded for this cycle.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 p-5 dark:border-slate-800">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Billing Cycle</span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Free Forever
            </span>
          </div>
        </div>

        <Link
          href="/pro"
          className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200"
        >
          Explore Shield™ Pro →
        </Link>
      </section>
    </main>
  );
}
