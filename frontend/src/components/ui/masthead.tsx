import { cn } from "@/lib/utils";

export function PageMasthead({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="border-b border-[var(--cw-border-subtle)] pb-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--cw-forest)]">
            {eyebrow}
          </p>
          <h1 className="font-editorial text-3xl font-normal tracking-tight text-[var(--cw-ink-primary)] sm:text-4xl">
            {title}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--cw-ink-secondary)]">
            {description}
          </p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </header>
  );
}

export function KpiLedgerTile({
  label,
  value,
  subtext,
  highlight = false,
}: {
  label: string;
  value: string;
  subtext?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-[6px] border p-4",
        highlight
          ? "border-[var(--cw-forest)] bg-[var(--cw-forest)] text-[var(--cw-ink-on-forest)]"
          : "border-[var(--cw-border-subtle)] bg-[var(--cw-paper)] text-[var(--cw-ink-primary)]"
      )}
    >
      <div
        className={cn(
          "text-[11px] font-semibold uppercase tracking-[0.11em]",
          highlight ? "text-[var(--cw-forest-border)]" : "text-[var(--cw-ink-tertiary)]"
        )}
      >
        {label}
      </div>
      <div className="font-tabular mt-2 text-2xl font-semibold tracking-tight">{value}</div>
      {subtext && (
        <div
          className={cn(
            "mt-1 text-xs",
            highlight ? "text-[#DCE5DF]" : "text-[var(--cw-ink-secondary)]"
          )}
        >
          {subtext}
        </div>
      )}
    </div>
  );
}
