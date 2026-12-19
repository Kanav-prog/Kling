import * as React from "react";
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
    <header className="border-b border-[#27272A] pb-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#27272A] bg-[#141418] px-3 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E56B35]" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.11em] text-[#C4C4CC]">
              {eyebrow}
            </span>
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#F5F5F5] sm:text-3xl">
            {title}
          </h1>
          <p className="max-w-2xl text-xs leading-relaxed text-[#92929A] sm:text-sm">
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
  accent = "orange",
}: {
  label: string;
  value: string;
  subtext?: string;
  highlight?: boolean;
  accent?: "orange" | "purple" | "blue" | "emerald";
}) {
  const accentRing =
    accent === "purple"
      ? "border-[#A52BE2]/45 bg-gradient-to-b from-[#A52BE2]/14 to-[#111113]"
      : accent === "blue"
      ? "border-[#1679D4]/45 bg-gradient-to-b from-[#1679D4]/14 to-[#111113]"
      : accent === "emerald"
      ? "border-emerald-500/40 bg-gradient-to-b from-emerald-500/12 to-[#111113]"
      : "border-[#E56B35]/50 bg-gradient-to-b from-[#E56B35]/15 to-[#111113]";

  return (
    <div
      className={cn(
        "rounded-[14px] border p-4 sm:p-5 transition-colors",
        highlight
          ? accentRing
          : "border-[#27272A] bg-[#111113] hover:border-[#34343C]"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#92929A]">
          {label}
        </span>
        {highlight && (
          <span className="h-2 w-2 rounded-full bg-[#E56B35] shadow-[0_0_8px_#E56B35]" />
        )}
      </div>
      <div className="font-tabular mt-2.5 text-xl font-semibold tracking-tight text-[#F5F5F5] sm:text-2xl">
        {value}
      </div>
      {subtext && (
        <div className="mt-1.5 text-xs leading-snug text-[#92929A]">{subtext}</div>
      )}
    </div>
  );
}
