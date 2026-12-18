import { AlertTriangle, Inbox, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-[4px] bg-[var(--cw-inset)]",
        className
      )}
    />
  );
}

export function LoadingState({
  title = "Computing deterministic evaluation",
  detail = "Querying CLOUDWISE analytical engines...",
}: {
  title?: string;
  detail?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[6px] border border-[var(--cw-border-subtle)] bg-[var(--cw-paper)] px-6 py-12 text-center">
      <Loader2 className="h-5 w-5 animate-spin text-[var(--cw-forest)]" />
      <p className="mt-3 text-sm font-medium text-[var(--cw-ink-primary)]">{title}</p>
      <p className="mt-1 text-xs text-[var(--cw-ink-tertiary)]">{detail}</p>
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
    <div className="rounded-[6px] border border-[var(--cw-status-err-border)] bg-[var(--cw-status-err-bg)] p-5">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--cw-status-err-fg)]" />
        <div className="flex-1 space-y-1.5">
          <h4 className="text-sm font-semibold text-[var(--cw-status-err-fg)]">{title}</h4>
          <p className="text-xs leading-relaxed text-[var(--cw-ink-primary)]">{message}</p>
          {onRetry && (
            <div className="pt-2">
              <Button variant="outline" size="sm" onClick={onRetry}>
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
    <div className="flex flex-col items-center justify-center rounded-[6px] border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-paper)] px-6 py-10 text-center">
      <Inbox className="h-5 w-5 text-[var(--cw-ink-tertiary)]" />
      <h4 className="mt-2.5 text-sm font-semibold text-[var(--cw-ink-primary)]">{title}</h4>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-[var(--cw-ink-secondary)]">
        {description}
      </p>
      {actionLabel && onAction && (
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
