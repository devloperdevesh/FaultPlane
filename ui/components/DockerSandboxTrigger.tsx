'use client';

import React, { useState } from 'react';

export interface DockerSandboxTriggerProps {
  onTrigger?: () => Promise<void> | void;
}

export function DockerSandboxTrigger({ onTrigger }: DockerSandboxTriggerProps) {
  const [status, setStatus] = useState<'idle' | 'starting' | 'running'>('idle');

  const handleTrigger = async () => {
    setStatus('starting');
    try {
      await onTrigger?.();
      setStatus('running');
    } catch {
      setStatus('idle');
    }
  };

  return (
    <div className="flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-900/70 p-3">
      <button
        type="button"
        onClick={handleTrigger}
        disabled={status === 'starting'}
        className="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
      >
        {status === 'idle' && 'Launch Local Docker Sandbox'}
        {status === 'starting' && 'Starting Compose Stack...'}
        {status === 'running' && 'Sandbox Running'}
      </button>
      <span className="text-xs text-slate-400">
        {status === 'running'
          ? 'docker-compose.sandbox.yml active'
          : 'One-click local simulation'}
      </span>
    </div>
  );
}
