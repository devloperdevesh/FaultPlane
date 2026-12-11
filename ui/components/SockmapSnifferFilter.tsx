'use client';

import React, { useState } from 'react';

export interface SockmapSnifferFilterProps {
  onFilterChange?: (query: string) => void;
}

export function SockmapSnifferFilter({ onFilterChange }: SockmapSnifferFilterProps) {
  const [query, setQuery] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);
    onFilterChange?.(value);
  };

  return (
    <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2">
      <span className="text-xs font-semibold text-cyan-400">eBPF Sockmap</span>
      <input
        type="text"
        value={query}
        onChange={handleChange}
        placeholder="Filter kernel call logs (e.g. sk_msg, tcp_v4_rcv)..."
        className="w-full bg-transparent text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
      />
    </div>
  );
}
