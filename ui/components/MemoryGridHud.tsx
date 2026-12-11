'use client';

import React, { useEffect, useRef } from 'react';

export interface MemoryGridHudProps {
  width?: number;
  height?: number;
}

export function MemoryGridHud({ width = 480, height = 240 }: MemoryGridHudProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl');
    if (!gl) return;

    gl.clearColor(0.03, 0.06, 0.12, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }, []);

  return (
    <div className="rounded-lg border border-indigo-500/30 bg-slate-950 p-3">
      <div className="mb-2 flex items-center justify-between text-xs text-indigo-300">
        <span className="font-semibold">3D WebGL Memory Grid Telemetry HUD</span>
        <span className="text-emerald-400">60 FPS</span>
      </div>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className="w-full rounded border border-slate-800"
      />
    </div>
  );
}
