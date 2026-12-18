import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-9 w-full rounded-[4px] border border-[var(--cw-border-strong)] bg-[var(--cw-paper)] px-3 py-1.5 text-sm text-[var(--cw-ink-primary)] placeholder:text-[var(--cw-ink-tertiary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cw-forest)] disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export function ToggleCheck({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex w-full items-start justify-between gap-3 rounded-[4px] border px-3.5 py-2.5 text-left transition-colors cursor-pointer",
        checked
          ? "border-[var(--cw-forest)] bg-[var(--cw-forest-tint)]"
          : "border-[var(--cw-border-subtle)] bg-[var(--cw-paper)] hover:bg-[var(--cw-inset)]"
      )}
    >
      <div className="space-y-0.5">
        <div className="text-xs font-semibold text-[var(--cw-ink-primary)]">{label}</div>
        {hint && <div className="text-[11px] leading-snug text-[var(--cw-ink-secondary)]">{hint}</div>}
      </div>
      <span
        className={cn(
          "mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition-colors",
          checked
            ? "border-[var(--cw-forest)] bg-[var(--cw-forest)] justify-end"
            : "border-[var(--cw-border-strong)] bg-[var(--cw-inset)] justify-start"
        )}
      >
        <span className="h-3.5 w-3.5 rounded-full bg-[var(--cw-paper)]" />
      </span>
    </button>
  );
}
