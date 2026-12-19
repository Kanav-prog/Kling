"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ChevronRight,
  Compass,
  FolderGit2,
  GitCompareArrows,
  Home,
  LayoutDashboard,
  Menu,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { KlingLogo } from "@/components/brand/kling-logo";
import { useSystemHealth } from "@/hooks/use-system-health";
import { cn } from "@/lib/utils";

export const WORKSPACE_NAV_ITEMS = [
  {
    href: "/overview",
    label: "Overview",
    code: "01",
    summary: "Infrastructure analytics, rate card & scenarios",
    icon: LayoutDashboard,
  },
  {
    href: "/architect",
    label: "Cloud Architect",
    code: "02",
    summary: "Workload builder, advisor & 5-model costs",
    icon: Compass,
  },
  {
    href: "/elasticity",
    label: "Elasticity Lab",
    code: "03",
    summary: "24-hour scaling & 1h lag simulator",
    icon: Activity,
  },
  {
    href: "/repolens",
    label: "RepoLens",
    code: "04",
    summary: "Static GitHub manifest & stack analyzer",
    icon: FolderGit2,
  },
  {
    href: "/cloudopt",
    label: "CloudOpt",
    code: "05",
    summary: "Right-sizing & hybrid reserved optimizer",
    icon: SlidersHorizontal,
  },
  {
    href: "/scenarios",
    label: "Scenario Studio",
    code: "06",
    summary: "Saved library, comparison & sharing",
    icon: GitCompareArrows,
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { health, isLoading, isColdWaking, error } = useSystemHealth();

  const currentModule =
    WORKSPACE_NAV_ITEMS.find((item) => pathname.startsWith(item.href)) ??
    WORKSPACE_NAV_ITEMS[0];

  const renderNavList = (onNavigate?: () => void) => (
    <nav className="space-y-1.5 px-3 py-4" aria-label="Primary modules">
      <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#65656E]">
        Intelligence Workspace
      </div>
      {WORKSPACE_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "group flex items-start gap-3 rounded-[12px] border px-3 py-2.5 transition-all",
              active
                ? "border-[#E56B35]/45 bg-gradient-to-r from-[#E56B35]/16 via-[#E56B35]/8 to-transparent text-[#F5F5F5] shadow-[inset_0_1px_0_rgba(229,107,53,0.18)]"
                : "border-transparent text-[#C4C4CC] hover:border-[#27272A] hover:bg-[#19191D] hover:text-[#F5F5F5]"
            )}
          >
            <div
              className={cn(
                "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border transition-colors",
                active
                  ? "border-[#E56B35]/50 bg-[#E56B35] text-white shadow-[0_0_14px_rgba(229,107,53,0.45)]"
                  : "border-[#27272A] bg-[#141418] text-[#92929A] group-hover:text-[#F5F5F5]"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-tight">
                  {item.label}
                </span>
                <span
                  className={cn(
                    "font-tabular text-[10px]",
                    active ? "text-[#F28759]" : "text-[#65656E]"
                  )}
                >
                  {item.code}
                </span>
              </div>
              <p
                className={cn(
                  "mt-0.5 line-clamp-1 text-[11px]",
                  active ? "text-[#C4C4CC]" : "text-[#92929A]"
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
    <div className="min-h-screen bg-[#090909] text-[#F5F5F5]">
      {/* Desktop Dark SaaS Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-70 flex-col border-r border-[#27272A] bg-[#0D0D10] lg:flex">
        <div className="flex items-center justify-between border-b border-[#27272A] px-5 py-4">
          <Link href="/" aria-label="KLING Home">
            <KlingLogo showSubtitle />
          </Link>
          <span className="rounded-full border border-[#E56B35]/35 bg-[#E56B35]/12 px-2 py-0.5 font-tabular text-[10px] font-semibold uppercase tracking-wider text-[#F28759]">
            PS-02
          </span>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavList()}</div>

        <div className="space-y-3 border-t border-[#27272A] p-4">
          <Link
            href="/"
            className="flex items-center justify-between rounded-[10px] border border-[#27272A] bg-[#141418] px-3 py-2 text-xs font-medium text-[#C4C4CC] transition-colors hover:border-[#3A3A42] hover:text-[#F5F5F5]"
          >
            <span className="inline-flex items-center gap-2">
              <Home className="h-3.5 w-3.5 text-[#E56B35]" />
              Marketing Site
            </span>
            <ChevronRight className="h-3.5 w-3.5 text-[#65656E]" />
          </Link>

          <div className="rounded-[12px] border border-[#27272A] bg-[#111113] p-3 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#F5F5F5]">Deterministic Core</span>
              <span className="font-tabular text-[#E56B35]">720h · INR (₹)</span>
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-[#92929A]">
              Exact Decimal calculations backed by official ABES rate parameters &amp; Neon PostgreSQL.
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 flex w-72 flex-col border-r border-[#27272A] bg-[#0D0D10]">
            <div className="flex items-center justify-between border-b border-[#27272A] px-5 py-4">
              <Link href="/" onClick={() => setMobileOpen(false)}>
                <KlingLogo />
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-[8px] border border-[#27272A] bg-[#19191D] p-1.5 text-[#92929A] hover:text-[#F5F5F5]"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderNavList(() => setMobileOpen(false))}
            </div>
            <div className="border-t border-[#27272A] p-4">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-[10px] border border-[#27272A] bg-[#141418] px-3 py-2 text-xs font-medium text-[#C4C4CC]"
              >
                <Home className="h-3.5 w-3.5 text-[#E56B35]" />
                Back to KLING Home
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main Workspace Frame */}
      <div className="lg:pl-70">
        {/* Top Bar with KLING Identity, Breadcrumbs, Current Page Title & System Health */}
        <header className="sticky top-0 z-20 border-b border-[#27272A] bg-[#090909]/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-[8px] border border-[#27272A] bg-[#141418] p-2 text-[#F5F5F5] hover:bg-[#19191D] lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="lg:hidden">
                <KlingLogo size="sm" />
              </div>

              <div className="hidden items-center gap-2 text-xs sm:flex">
                <Link
                  href="/overview"
                  className="font-medium text-[#92929A] transition-colors hover:text-[#F5F5F5]"
                >
                  KLING Workspace
                </Link>
                <ChevronRight className="h-3.5 w-3.5 text-[#65656E]" />
                <span className="font-semibold text-[#F5F5F5]">
                  {currentModule.label}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#27272A] bg-[#141418] px-3 py-1">
                <span
                  className={cn(
                    "inline-block h-2 w-2 rounded-full",
                    isLoading
                      ? "bg-amber-400 animate-pulse"
                      : error
                      ? "bg-red-400"
                      : "bg-emerald-400 shadow-[0_0_8px_rgba(74,222,128,0.6)]"
                  )}
                />
                <span className="font-medium text-[#F5F5F5]">
                  {isLoading
                    ? isColdWaking
                      ? "Waking cloud engine from cold standby..."
                      : "Connecting to API..."
                    : error
                    ? "API Offline"
                    : "FastAPI Engine Online"}
                </span>
              </div>

              {health && (
                <>
                  <span className="hidden rounded-full border border-[#27272A] bg-[#111113] px-2.5 py-1 font-tabular text-[#92929A] md:inline-flex">
                    Problem{" "}
                    <strong className="ml-1 text-[#F5F5F5]">
                      #{health.problem_number}
                    </strong>
                  </span>
                  <span className="hidden rounded-full border border-[#27272A] bg-[#111113] px-2.5 py-1 font-tabular text-[#92929A] xl:inline-flex">
                    SHA:{" "}
                    <strong className="ml-1 text-[#F5F5F5]">
                      {health.commit_hash ? health.commit_hash.slice(0, 8) : "local"}
                    </strong>
                  </span>
                  <span className="rounded-full border border-[#27272A] bg-[#111113] px-2.5 py-1 font-tabular text-[#92929A]">
                    <strong
                      className={cn(
                        health.database.connected
                          ? "text-emerald-400"
                          : "text-amber-400"
                      )}
                    >
                      {health.database.connected
                        ? "PostgreSQL Connected"
                        : health.database.configured
                        ? "DB Unreachable"
                        : "DB Unconfigured"}
                    </strong>
                  </span>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-7 sm:px-8 sm:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
