import { cn } from "@/lib/utils";

export function KlingLogo({
  className,
  size = "md",
  showSubtitle = false,
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
}) {
  const tileDims =
    size === "sm" ? "h-7 w-7 rounded-[8px]" : size === "lg" ? "h-10 w-10 rounded-[11px]" : "h-8 w-8 rounded-[9px]";
  const textSize =
    size === "sm" ? "text-sm" : size === "lg" ? "text-xl" : "text-base";

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center border border-white/12 bg-gradient-to-b from-[#232329] to-[#111115] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_8px_rgba(0,0,0,0.45)]",
          tileDims
        )}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-4 w-4 text-[#F5F5F5]"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3L4.5 7.2v9.6L12 21l7.5-4.2V7.2L12 3Z" className="stroke-white/85" />
          <path d="M9 9.5l6 5M15 9.5l-6 5" className="stroke-[#E56B35]" strokeWidth="2.1" />
        </svg>
      </span>
      <div className="flex flex-col">
        <span
          className={cn(
            "font-semibold tracking-[-0.03em] text-[#F5F5F5] leading-none",
            textSize
          )}
        >
          KLING
        </span>
        {showSubtitle && (
          <span className="mt-1 text-[10px] font-medium tracking-wide text-[#92929A]">
            Cloud Intelligence
          </span>
        )}
      </div>
    </div>
  );
}
