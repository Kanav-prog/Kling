import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-wide border",
  {
    variants: {
      tone: {
        neutral:
          "bg-[#19191D] text-[#C4C4CC] border-[#27272A]",
        orange:
          "bg-[var(--kl-orange-soft)] text-[#F28759] border-[var(--kl-orange-border)]",
        orangeSolid:
          "bg-[#E56B35] text-white border-[#E56B35]",
        purple:
          "bg-[var(--kl-purple-soft)] text-[#C97DF5] border-[var(--kl-purple-border)]",
        blue:
          "bg-[var(--kl-blue-soft)] text-[#64B0F5] border-[var(--kl-blue-border)]",
        forest:
          "bg-[var(--kl-orange-soft)] text-[#F28759] border-[var(--kl-orange-border)]",
        forestSolid:
          "bg-[#E56B35] text-white border-[#E56B35]",
        ok:
          "bg-[var(--kl-ok-bg)] text-[var(--kl-ok-fg)] border-[var(--kl-ok-border)]",
        warn:
          "bg-[var(--kl-warn-bg)] text-[var(--kl-warn-fg)] border-[var(--kl-warn-border)]",
        error:
          "bg-[var(--kl-err-bg)] text-[var(--kl-err-fg)] border-[var(--kl-err-border)]",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
