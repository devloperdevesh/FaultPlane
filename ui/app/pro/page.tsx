"use client";

import { useState } from "react";
import { Check, Shield, Sparkles } from "lucide-react";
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
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 text-slate-900 dark:text-slate-100">
      <section
        aria-labelledby="fp-usage-estimator-title"
        className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-6">
          <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-blue-700 dark:text-blue-300">
            <Sparkles size={14} aria-hidden="true" />
            HYBRID USAGE + GPU NODE ESTIMATOR
          </div>
          <h1 id="fp-usage-estimator-title" className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Transparent monthly pricing
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">
            Adjust protected GPU nodes and agent runtime to estimate Shield™ Pro pricing and illustrative compute savings.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-zinc-200 p-5 dark:border-slate-800">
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
            <div className="mt-1 flex justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>1 node</span><span>50 nodes</span>
            </div>

            <label htmlFor="fp-pro-agent-minutes" className="mt-6 block text-sm font-semibold">
              Agent-Minutes / Month:{" "}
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
            <div className="mt-1 flex justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>10,000 min</span><span>1,000,000 min</span>
            </div>
            <p className="mt-5 border-t border-zinc-200 pt-4 text-xs leading-5 text-slate-500 dark:border-slate-800 dark:text-slate-400">
              First 10,000 checkpointed agent-minutes each month are included with Free Core.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200 p-5 dark:border-slate-800" aria-live="polite">
            <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-blue-700 dark:text-blue-300">
              <Shield size={14} aria-hidden="true" />
              MONTHLY ESTIMATE
            </div>
            <h2 className="mt-4 text-lg font-semibold">Cluster protection + usage</h2>
            <ul className="mt-4 grid gap-3 text-sm text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <Check size={15} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>Node protection: {formatCurrency(SHIELD_PRO_BASE_PRICE)} base + {formatCurrency(activeNodes * SHIELD_PRO_NODE_PRICE)} for {activeNodes} nodes</span>
              </li>
              <li className="flex items-start gap-2">
                <Check size={15} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>Extra usage: {extraAgentMinutes.toLocaleString("en-US")} min × $0.004 = {formatCurrency(usagePrice)}</span>
              </li>
            </ul>

            <div className="mt-6 border-t border-zinc-200 pt-4 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400">Estimated Shield™ Pro monthly total</div>
              <strong className="mt-1 block text-3xl font-bold">
                {formatCurrency(monthlyShieldPrice)}<span className="text-sm font-normal">/mo</span>
              </strong>
            </div>
            <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">Estimated compute waste avoided</div>
              <strong className="mt-1 block text-xl">
                {formatCurrency(monthlyShieldPrice * 3)}–{formatCurrency(monthlyShieldPrice * 5)}
              </strong>
              <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                Illustrative 3×–5× retry-savings model applied to estimated protection spend; not a guaranteed outcome.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="fp-pro-access-title"
        className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-blue-700 dark:text-blue-300">
          <Sparkles size={14} aria-hidden="true" />
          DESIGN PARTNER PREVIEW
        </div>
        <h2 id="fp-pro-access-title" className="mt-3 text-2xl font-bold tracking-tight">
          FaultPlane Shield™ Pro
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
          Preview advanced runtime safeguards and help shape the next phase of FaultPlane.
        </p>
        <ul className="mt-5 grid gap-3 text-sm text-slate-600 dark:text-slate-300 sm:grid-cols-2">
          <li className="flex items-start gap-2"><Check size={15} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" /> eBPF/XDP kernel guard preview</li>
          <li className="flex items-start gap-2"><Check size={15} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" /> Spend-control preview</li>
          <li className="flex items-start gap-2"><Check size={15} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" /> Multi-node failover preview</li>
          <li className="flex items-start gap-2"><Check size={15} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" /> Direct design-partner feedback</li>
        </ul>
        <ShieldProEarlyAccessButton className="mt-6 inline-flex fp-early-access-button" />
      </section>
    </main>
  );
}
