"use client";

import { ShieldCheck } from "lucide-react";

export default function RuntimeShield() {
  return (
    <section className="rounded-2xl border border-[var(--fp-border)] bg-[var(--fp-panel)] p-5 shadow-[var(--fp-shadow)] sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#E8F0FE] text-[#1A73E8]">
          <ShieldCheck size={19} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-[var(--fp-text)]">
            Runtime Shield
          </h2>
          <p className="mt-1 text-sm leading-6 text-[var(--fp-muted)]">
            Runtime security and workload protection visibility
          </p>
        </div>
      </div>

      <p className="mt-5 rounded-xl border border-[var(--fp-border)] bg-[var(--fp-bg)] px-4 py-3 text-sm leading-6 text-[var(--fp-muted)]">
        Runtime security metrics are not reported by the connected backend.
      </p>
    </section>
  );
}
