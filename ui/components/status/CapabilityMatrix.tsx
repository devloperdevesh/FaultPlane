const capabilities = [
  {
    name: "Network",
    status: "Restricted",
  },
  {
    name: "Filesystem",
    status: "Blocked",
  },
  {
    name: "Memory",
    status: "Isolated",
  },
  {
    name: "Syscalls",
    status: "Filtered",
  },
];

export default function CapabilityMatrix() {
  return (
    <section className="rounded-2xl border border-[var(--fp-border)] bg-[var(--fp-panel)] p-5 shadow-[var(--fp-shadow)] sm:p-6">
      <div>
        <h3 className="text-sm font-semibold text-[var(--fp-text)]">Capability Matrix</h3>
        <p className="mt-1 text-xs leading-5 text-[var(--fp-muted)]">Current runtime isolation posture</p>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {capabilities.map((item) => (
          <div key={item.name} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[var(--fp-border)] bg-[var(--fp-bg)] px-3.5 py-3">
            <span className="text-sm text-[var(--fp-text)]">{item.name}</span>
            <span className="rounded-full bg-[#E8F0FE] px-2.5 py-1 text-xs font-medium text-[#1A73E8]">{item.status}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
