"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Compass,
  FolderGit2,
  GitCompareArrows,
  Layers,
  Menu,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useSystemHealth } from "@/hooks/use-system-health";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Platform Overview",
    code: "00",
    summary: "Telemetry, rate card & system readiness",
    icon: Layers,
  },
  {
    href: "/architect",
    label: "Cloud Architect",
    code: "01",
    summary: "Workload builder, recommendations & 5-model cost ledger",
    icon: Compass,
  },
  {
    href: "/elasticity",
    label: "Elasticity Lab",
    code: "02",
    summary: "24-hour auto-scaling & 1h scale-up lag simulator",
    icon: Activity,
  },
  {
    href: "/repolens",
    label: "RepoLens",
    code: "03",
    summary: "Static GitHub manifest & topology analyzer",
    icon: FolderGit2,
  },
  {
    href: "/cloudopt",
    label: "CloudOpt",
    code: "04",
    summary: "Right-sizing & hybrid reserved commitment optimizer",
    icon: SlidersHorizontal,
  },
  {
    href: "/scenarios",
    label: "Scenario Studio",
    code: "05",
    summary: "Cloud persistence, shareable URLs & comparisons",
    icon: GitCompareArrows,
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { health, isLoading, isColdWaking, error } = useSystemHealth();

  const renderNavList = (onNavigate?: () => void) => (
    <nav className="space-y-1 px-3 py-4" aria-label="Primary modules">
      <div className="px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--cw-ink-tertiary)]">
        Intelligence Modules
      </div>
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "group flex items-start gap-3 rounded-[4px] border px-3 py-2.5 transition-colors",
              active
                ? "border-[var(--cw-forest)] bg-[var(--cw-forest)] text-[var(--cw-ink-on-forest)]"
                : "border-transparent text-[var(--cw-ink-primary)] hover:border-[var(--cw-border-subtle)] hover:bg-[var(--cw-inset)]"
            )}
          >
            <Icon
              className={cn(
                "mt-0.5 h-4 w-4 shrink-0",
                active
                  ? "text-[var(--cw-ink-on-forest)]"
                  : "text-[var(--cw-forest)]"
              )}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-tight">
                  {item.label}
                </span>
                <span
                  className={cn(
                    "font-tabular text-[10px]",
                    active
                      ? "text-[#C5D3CB]"
                      : "text-[var(--cw-ink-tertiary)]"
                  )}
                >
                  {item.code}
                </span>
              </div>
              <p
                className={cn(
                  "mt-0.5 line-clamp-1 text-[11px]",
                  active
                    ? "text-[#DCE5DF]"
                    : "text-[var(--cw-ink-secondary)]"
                )}
              >
                {item.summary}
              </p>
            </div>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[var(--cw-canvas)] text-[var(--cw-ink-primary)]">
      {/* Desktop Editorial Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-68 flex-col border-r border-[var(--cw-border-subtle)] bg-[var(--cw-paper)] lg:flex">
        <div className="border-b border-[var(--cw-border-subtle)] px-5 py-5">
          <Link href="/" className="block">
            <div className="flex items-center justify-between">
              <span className="font-editorial text-2xl tracking-tight text-[var(--cw-ink-primary)]">
                Cloudwise
              </span>
              <span className="rounded-[3px] border border-[var(--cw-forest-border)] bg-[var(--cw-forest-tint)] px-1.5 py-0.5 font-tabular text-[10px] font-semibold uppercase tracking-wider text-[var(--cw-forest)]">
                PS-02
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-[var(--cw-ink-tertiary)]">
              Cloud Architecture &amp; Financial Intelligence
            </p>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavList()}</div>

        <div className="border-t border-[var(--cw-border-subtle)] bg-[var(--cw-inset)] px-4 py-3.5 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="font-medium text-[var(--cw-ink-secondary)]">
              Deterministic Core
            </span>
            <span className="font-tabular text-[var(--cw-ink-tertiary)]">
              720h / INR (₹)
            </span>
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-[var(--cw-ink-tertiary)]">
            All cost &amp; capacity outputs derive strictly from ABES Cloud rate parameters.
          </p>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#272B28]/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 flex w-72 flex-col border-r border-[var(--cw-border-subtle)] bg-[var(--cw-paper)]">
            <div className="flex items-center justify-between border-b border-[var(--cw-border-subtle)] px-5 py-4">
              <span className="font-editorial text-xl">Cloudwise</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-[4px] p-1 text-[var(--cw-ink-secondary)] hover:bg-[var(--cw-inset)]"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderNavList(() => setMobileOpen(false))}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="lg:pl-68">
        {/* Top Live Telemetry Strip */}
        <div className="sticky top-0 z-20 border-b border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)]/95 backdrop-blur-xs">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-[4px] border border-[var(--cw-border-subtle)] bg-[var(--cw-paper)] p-1.5 text-[var(--cw-ink-primary)] lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2 text-xs">
                <span
                  className={cn(
                    "inline-block h-2 w-2 rounded-full",
                    isLoading
                      ? "bg-[var(--cw-status-warn-fg)]"
                      : error
                      ? "bg-[var(--cw-status-err-fg)]"
                      : "bg-[var(--cw-status-ok-fg)]"
                  )}
                />
                <span className="font-medium text-[var(--cw-ink-primary)]">
                  {isLoading
                    ? isColdWaking
                      ? "Waking cloud engine from cold standby..."
                      : "Connecting to API..."
                    : error
                    ? "API Offline"
                    : "FastAPI Engine Online"}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--cw-ink-secondary)]">
              {health && (
                <>
                  <span className="hidden sm:inline font-tabular">
                    Problem{" "}
                    <strong className="text-[var(--cw-ink-primary)]">
                      #{health.problem_number}
                    </strong>
                  </span>
                  <span className="hidden md:inline font-tabular">
                    Commit:{" "}
                    <strong className="text-[var(--cw-ink-primary)]">
                      {health.commit_hash
                        ? health.commit_hash.slice(0, 8)
                        : "uncommitted"}
                    </strong>
                  </span>
                  <span className="font-tabular">
                    DB:{" "}
                    <strong
                      className={cn(
                        health.database.connected
                          ? "text-[var(--cw-status-ok-fg)]"
                          : "text-[var(--cw-status-warn-fg)]"
                      )}
                    >
                      {health.database.connected
                        ? "PostgreSQL Connected"
                        : health.database.configured
                        ? "Unreachable"
                        : "Unconfigured"}
                    </strong>
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
