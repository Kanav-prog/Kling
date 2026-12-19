import { AlertTriangle, Inbox, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-[12px] border border-[#27272A]/60 bg-[#16161A]",
        className
      )}
    />
  );
}

export function LoadingState({
  title = "Computing deterministic evaluation",
  detail = "Querying KLING analytical engines...",
}: {
  title?: string;
  detail?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[16px] border border-[#27272A] bg-[#111113] px-6 py-14 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#E56B35]/30 bg-[#E56B35]/10">
        <Loader2 className="h-5 w-5 animate-spin text-[#E56B35]" />
      </div>
      <p className="mt-3.5 text-sm font-semibold text-[#F5F5F5]">{title}</p>
      <p className="mt-1 text-xs text-[#92929A]">{detail}</p>
    </div>
  );
}

export function ErrorState({
  title = "Backend Telemetry Unavailable",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-[16px] border border-[var(--kl-err-border)] bg-[var(--kl-err-bg)] p-5">
      <div className="flex items-start gap-3.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-[var(--kl-err-border)] bg-red-500/15">
          <AlertTriangle className="h-4 w-4 text-[var(--kl-err-fg)]" />
        </div>
        <div className="flex-1 space-y-1.5">
          <h4 className="text-sm font-semibold text-[var(--kl-err-fg)]">{title}</h4>
          <p className="text-xs leading-relaxed text-[#F5F5F5]/90">{message}</p>
          {onRetry && (
            <div className="pt-2">
              <Button variant="secondary" size="sm" onClick={onRetry}>
                Retry Connection
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-[#32323A] bg-[#111113]/80 px-6 py-12 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#27272A] bg-[#19191D]">
        <Inbox className="h-5 w-5 text-[#92929A]" />
      </div>
      <h4 className="mt-3 text-sm font-semibold text-[#F5F5F5]">{title}</h4>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#92929A]">
        {description}
      </p>
      {actionLabel && onAction && (
        <div className="mt-4">
          <Button variant="primary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
