'use client';

import React, { useState } from 'react';

export interface ShuntNode {
  id: string;
  label: string;
  targetCluster: string;
}

export function ClusterRoutingShunts() {
  const [nodes, setNodes] = useState<ShuntNode[]>([
    { id: 'shunt-1', label: 'Ingress-A', targetCluster: 'us-east-1' },
    { id: 'shunt-2', label: 'Ingress-B', targetCluster: 'eu-west-1' },
  ]);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const handleDrop = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    setNodes((prev) => {
      const fromIdx = prev.findIndex((n) => n.id === draggedId);
      const toIdx = prev.findIndex((n) => n.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    setDraggedId(null);
  };

  return (
    <div className="space-y-2 rounded-lg border border-slate-700 bg-slate-900/80 p-3">
      <div className="text-xs font-semibold text-slate-300">
        Network Ingress Cluster Routing Shunts
      </div>
      <div className="flex flex-col gap-2">
        {nodes.map((node) => (
          <div
            key={node.id}
            draggable
            onDragStart={() => setDraggedId(node.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => handleDrop(node.id)}
            className="flex cursor-grab items-center justify-between rounded border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs text-slate-200"
          >
            <span>{node.label}</span>
            <span className="text-sky-400">{node.targetCluster}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
