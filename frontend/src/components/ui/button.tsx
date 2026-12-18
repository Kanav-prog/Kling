import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[4px] text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cw-forest)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--cw-canvas)] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--cw-forest)] text-[var(--cw-ink-on-forest)] hover:bg-[var(--cw-forest-hover)] border border-[var(--cw-forest)]",
        secondary:
          "bg-[var(--cw-inset)] text-[var(--cw-ink-primary)] hover:bg-[var(--cw-inset-hover)] border border-[var(--cw-border-subtle)]",
        outline:
          "bg-[var(--cw-paper)] text-[var(--cw-ink-primary)] hover:bg-[var(--cw-inset)] border border-[var(--cw-border-strong)]",
        ghost:
          "bg-transparent text-[var(--cw-ink-secondary)] hover:bg-[var(--cw-inset)] hover:text-[var(--cw-ink-primary)]",
        danger:
          "bg-[var(--cw-status-err-bg)] text-[var(--cw-status-err-fg)] border border-[var(--cw-status-err-border)] hover:opacity-90",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-9 px-4 text-sm",
        lg: "h-10 px-5 text-sm",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
