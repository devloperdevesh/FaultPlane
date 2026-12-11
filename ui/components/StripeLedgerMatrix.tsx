'use client';

import React from 'react';

export interface LedgerEntry {
  id: string;
  stream: string;
  bytesProcessed: number;
  ratePerMbUsd: number;
}

export interface StripeLedgerMatrixProps {
  entries?: LedgerEntry[];
}

const DEFAULT_ENTRIES: LedgerEntry[] = [
  { id: '1', stream: 'ebpf-sockmap-ingress', bytesProcessed: 1_048_576 * 42, ratePerMbUsd: 0.001 },
  { id: '2', stream: 'pcie-dma-hivemind', bytesProcessed: 1_048_576 * 128, ratePerMbUsd: 0.001 },
];

export function StripeLedgerMatrix({ entries = DEFAULT_ENTRIES }: StripeLedgerMatrixProps) {
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900/80 p-3">
      <div className="mb-2 text-xs font-semibold text-emerald-400">
        Stripe Volumetric Byte Ledger Matrix
      </div>
      <table className="w-full text-left text-xs text-slate-300">
        <thead>
          <tr className="border-b border-slate-800 text-slate-400">
            <th className="py-1">Stream</th>
            <th className="py-1">MB</th>
            <th className="py-1 text-right">Est. Cost</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const mb = entry.bytesProcessed / 1_048_576;
            const cost = mb * entry.ratePerMbUsd;
            return (
              <tr key={entry.id} className="border-b border-slate-800/60">
                <td className="py-1.5 font-mono">{entry.stream}</td>
                <td className="py-1.5">{mb.toFixed(1)} MB</td>
                <td className="py-1.5 text-right text-emerald-300">${cost.toFixed(4)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
