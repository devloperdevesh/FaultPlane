"use client";

import Image from "next/image";

interface Props {
  collapsed?: boolean;
}

export default function SidebarLogo({ collapsed = false }: Props) {
  return (
    <div
      className={`flex h-20 shrink-0 items-center border-b border-white/[0.08] ${
        collapsed ? "justify-center px-3" : "gap-3 px-5"
      }`}
    >
      <Image src="/icon.png" alt="FaultPlane logo" width={38} height={38} className="h-[38px] w-[38px] shrink-0 object-contain" />

      {!collapsed && (
        <div className="min-w-0">
          <div className="truncate text-[15px] font-semibold tracking-[-0.02em] text-white">
            FaultPlane
          </div>

          <div className="mt-0.5 truncate text-[11px] tracking-wide text-zinc-500">
            AI Runtime Control Plane
          </div>
        </div>
      )}
    </div>
  );
}
