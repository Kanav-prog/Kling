import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E56B35] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090909] disabled:pointer-events-none disabled:opacity-45 cursor-pointer",
  {
    variants: {
      variant: {
        primary: "kl-btn-orange font-medium",
        white:
          "bg-[#F5F5F5] text-[#090909] hover:bg-white border border-white/80 font-semibold shadow-sm",
        secondary:
          "bg-[#19191D] text-[#F5F5F5] hover:bg-[#232329] border border-[#27272A] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]",
        outline:
          "bg-[#111113] text-[#F5F5F5] hover:bg-[#19191D] hover:border-[#3A3A42] border border-[#27272A]",
        ghost:
          "bg-transparent text-[#92929A] hover:bg-[#19191D] hover:text-[#F5F5F5]",
        danger:
          "bg-[var(--kl-err-bg)] text-[var(--kl-err-fg)] border border-[var(--kl-err-border)] hover:bg-red-500/20",
      },
      size: {
        sm: "h-8 px-3 text-xs rounded-[8px]",
        md: "h-9 px-4 text-xs sm:text-sm",
        lg: "h-11 px-5 text-sm font-semibold",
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
