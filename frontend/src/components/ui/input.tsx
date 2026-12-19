import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-[10px] border border-[#27272A] bg-[#19191D] px-3.5 py-2 text-sm text-[#F5F5F5] placeholder:text-[#65656E] transition-colors focus-visible:border-[#E56B35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E56B35]/30 disabled:cursor-not-allowed disabled:opacity-50",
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
        "flex w-full items-start justify-between gap-3 rounded-[12px] border px-4 py-3 text-left transition-all cursor-pointer",
        checked
          ? "border-[#E56B35]/60 bg-[#E56B35]/10 shadow-[inset_0_1px_0_rgba(229,107,53,0.12)]"
          : "border-[#27272A] bg-[#141418] hover:border-[#3A3A42] hover:bg-[#19191D]"
      )}
    >
      <div className="space-y-0.5">
        <div className="text-xs font-semibold text-[#F5F5F5]">{label}</div>
        {hint && <div className="text-[11px] leading-snug text-[#92929A]">{hint}</div>}
      </div>
      <span
        className={cn(
          "mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition-colors",
          checked
            ? "border-[#E56B35] bg-[#E56B35] justify-end"
            : "border-[#3A3A42] bg-[#090909] justify-start"
        )}
      >
        <span className="h-3.5 w-3.5 rounded-full bg-white shadow-xs" />
      </span>
    </button>
  );
}
