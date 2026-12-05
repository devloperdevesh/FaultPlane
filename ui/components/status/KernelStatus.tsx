export default function KernelStatus() {
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F2D79A] bg-[#FFFBEB] p-5 shadow-[var(--fp-shadow)]">
      <div>
        <p className="text-sm font-semibold text-[var(--fp-text)]">Kernel protection</p>
        <p className="mt-1 text-xs leading-5 text-[#8A5A00]">Kernel telemetry is not available in this runtime.</p>
      </div>
      <span className="rounded-full border border-[#F2D79A] bg-white/80 px-3 py-1 text-xs font-semibold text-[#8A5A00]">
        Experimental
      </span>
    </section>
  );
}
