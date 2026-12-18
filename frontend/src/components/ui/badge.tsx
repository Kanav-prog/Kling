import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-[3px] px-2 py-0.5 text-[11px] font-medium tracking-wide border",
  {
    variants: {
      tone: {
        neutral:
          "bg-[var(--cw-inset)] text-[var(--cw-ink-secondary)] border-[var(--cw-border-subtle)]",
        forest:
          "bg-[var(--cw-forest-tint)] text-[var(--cw-forest)] border-[var(--cw-forest-border)]",
        forestSolid:
          "bg-[var(--cw-forest)] text-[var(--cw-ink-on-forest)] border-[var(--cw-forest)]",
        ok:
          "bg-[var(--cw-status-ok-bg)] text-[var(--cw-status-ok-fg)] border-[var(--cw-status-ok-border)]",
        warn:
          "bg-[var(--cw-status-warn-bg)] text-[var(--cw-status-warn-fg)] border-[var(--cw-status-warn-border)]",
        error:
          "bg-[var(--cw-status-err-bg)] text-[var(--cw-status-err-fg)] border-[var(--cw-status-err-border)]",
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
