'use client';

import React, { useState } from 'react';

export interface FlowNode {
  id: string;
  label: string;
  x: number;
  y: number;
}

export function Layer4FlowCanvas() {
  const [nodes, setNodes] = useState<FlowNode[]>([
    { id: 'l4-1', label: 'TCP Ingress :443', x: 24, y: 32 },
    { id: 'l4-2', label: 'eBPF Shunt Pool', x: 220, y: 32 },
  ]);

  const handleDragEnd = (id: string, e: React.DragEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.parentElement?.getBoundingClientRect();
    if (!rect) return;
    setNodes((prev) =>
      prev.map((n) =>
        n.id === id
          ? {
              ...n,
              x: Math.max(0, e.clientX - rect.left - 40),
              y: Math.max(0, e.clientY - rect.top - 16),
            }
          : n,
      ),
    );
  };

  return (
    <div className="relative h-48 w-full overflow-hidden rounded-lg border border-slate-700 bg-slate-950 p-3">
      <div className="mb-2 text-xs font-semibold text-slate-300">
        No-Code Layer 4 Node Shunting Canvas
      </div>
      {nodes.map((node) => (
        <div
          key={node.id}
          draggable
          onDragEnd={(e) => handleDragEnd(node.id, e)}
          style={{ left: node.x, top: node.y }}
          className="absolute cursor-move rounded border border-violet-500/40 bg-violet-950/70 px-3 py-1.5 text-xs text-violet-200 shadow"
        >
          {node.label}
        </div>
      ))}
    </div>
  );
}
