"use client";

import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Database,
  FolderGit2,
  GitCommitHorizontal,
  GitCompareArrows,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useSystemHealth } from "@/hooks/use-system-health";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardEyebrow,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { KpiLedgerTile, PageMasthead } from "@/components/ui/masthead";
import { ErrorState, Skeleton } from "@/components/ui/state-panel";
import { formatINR } from "@/lib/formatters";

const MODULE_CARDS = [
  {
    href: "/architect",
    code: "MODULE 01",
    title: "Cloud Architect",
    subtitle: "Workload Builder, Service/Deployment Advisor & 5-Model Ledger",
    description:
      "Model users, 24-hour diurnal RPS curves, storage, egress, OS control, and campus residency to receive explainable recommendations and 36-month break-even curves.",
    icon: Compass,
  },
  {
    href: "/elasticity",
    code: "MODULE 02",
    title: "Elasticity Lab",
    subtitle: "24-Hour Auto-Scaling & Scale-Up Delay Simulator",
    description:
      "Inspect hour-by-hour instance provisioning under the 70% target utilization threshold and 1-hour cold scale-up lag, exposing headroom absorption vs SLA breaches.",
    icon: Activity,
  },
  {
    href: "/repolens",
    code: "MODULE 03",
    title: "RepoLens",
    subtitle: "Zero-Execution GitHub & Manifest Topology Analyzer",
    description:
      "Statically inspect package.json, requirements.txt, Dockerfiles, and Compose topologies without executing code to synthesize cloud architecture and monthly ₹ cost.",
    icon: FolderGit2,
  },
  {
    href: "/cloudopt",
    code: "MODULE 04",
    title: "CloudOpt",
    subtitle: "Right-Sizing & Hybrid Reserved Commitment Arbitrage",
    description:
      "Audit existing infrastructure deployments to uncover idle static capacity, storage over-allocation, and mathematical Reserved-base + On-Demand-burst splits.",
    icon: SlidersHorizontal,
  },
  {
    href: "/scenarios",
    code: "MODULE 05",
    title: "Scenario Studio",
    subtitle: "Neon PostgreSQL Persistence, Share URLs & Side-by-Side Comparison",
    description:
      "Persist evaluated architectures to PostgreSQL, generate shareable scenario links, compare alternatives side-by-side, and export financial briefs.",
    icon: GitCompareArrows,
  },
];

export function OverviewView() {
  const { health, catalog, isLoading, error, refresh } = useSystemHealth();

  const chartData = catalog
    ? [
        ...catalog.iaas_tiers.map((t) => ({
          name: t.label,
          "Standard ₹/hr": t.hourly_rate_inr,
          "Reserved ₹/hr (40% Off)": t.reserved_hourly_rate_inr,
          "Effective RPS (70%)": t.effective_capacity_rps_at_target,
        })),
        {
          name: "Managed PaaS",
          "Standard ₹/hr": catalog.paas.hourly_rate_inr,
          "Reserved ₹/hr (40% Off)": catalog.paas.hourly_rate_inr,
          "Effective RPS (70%)": catalog.paas.effective_capacity_rps_at_target,
        },
      ]
    : [];

  return (
    <div className="space-y-8">
      <PageMasthead
        eyebrow="CLOUDWISE · Problem Statement 2 Intelligence Platform"
        title="Deterministic Cloud Architecture & Cost Ledger"
        description="Institutional-grade workload modelling, 24-hour elasticity simulation, repository topology inspection, and financial optimization built on the ABES Cloud rate card."
        actions={
          <>
            <Button variant="outline" size="md" onClick={() => void refresh()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Telemetry
            </Button>
            <Button asChild variant="primary" size="md">
              <Link href="/architect">
                Launch Cloud Architect
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Button>
          </>
        }
      />

      {error && (
        <ErrorState
          title="Backend Health Endpoint Unreachable"
          message={error}
          onRetry={() => void refresh()}
        />
      )}

      {/* Live System & Governance Telemetry */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--cw-ink-tertiary)]">
            Live Platform &amp; Submission Telemetry (`GET /health`)
          </h2>
          {health && (
            <Badge tone="ok">
              <CheckCircle2 className="h-3 w-3" />
              HTTP 200 · {health.environment}
            </Badge>
          )}
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-26" />
            <Skeleton className="h-26" />
            <Skeleton className="h-26" />
            <Skeleton className="h-26" />
          </div>
        ) : health ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiLedgerTile
              label="Problem Statement"
              value={`Problem #${health.problem_number}`}
              subtext={`${health.service} v${health.version}`}
              highlight
            />
            <KpiLedgerTile
              label="Student Roll Number"
              value={health.roll_number ?? "Unconfigured"}
              subtext={
                health.roll_number_configured
                  ? "Verified via STUDENT_ROLL_NUMBER"
                  : "Set STUDENT_ROLL_NUMBER in backend/.env"
              }
            />
            <KpiLedgerTile
              label="Git Commit Hash"
              value={health.commit_hash ? health.commit_hash.slice(0, 12) : "Unresolved"}
              subtext={
                health.commit_hash_resolved
                  ? "Authentic repository HEAD SHA"
                  : "No commit metadata detected"
              }
            />
            <KpiLedgerTile
              label="Neon PostgreSQL"
              value={
                health.database.connected
                  ? `${health.database.latency_ms ?? 0} ms`
                  : health.database.configured
                  ? "Unreachable"
                  : "Pending URL"
              }
              subtext={health.database.detail}
            />
          </div>
        ) : null}
      </section>

      {/* Official Rate Card Ledger + Recharts Capacity Comparison */}
      <section className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardEyebrow>Centralized Rate Schedule</CardEyebrow>
              <Badge tone="forest">720 Hours / Month</Badge>
            </div>
            <CardTitle className="font-editorial text-xl font-normal">
              ABES Cloud Official Rate Card &amp; Operational Parameters
            </CardTitle>
            <CardDescription>
              Fetched live from the backend centralized pricing catalog. Zero invented fees; exact Decimal arithmetic.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoading || !catalog ? (
              <div className="space-y-2">
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto rounded-[4px] border border-[var(--cw-border-subtle)]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--cw-border-subtle)] bg-[var(--cw-inset)] text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-ink-secondary)]">
                        <th className="px-3.5 py-2.5">Service Tier</th>
                        <th className="px-3.5 py-2.5">Unit Rate (INR)</th>
                        <th className="px-3.5 py-2.5 text-right">Raw RPS</th>
                        <th className="px-3.5 py-2.5 text-right">70% Target RPS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--cw-border-subtle)] font-tabular">
                      {catalog.iaas_tiers.map((tier) => (
                        <tr key={tier.code} className="hover:bg-[var(--cw-inset)]/50">
                          <td className="px-3.5 py-2.5 font-sans font-medium text-[var(--cw-ink-primary)]">
                            {tier.label}
                          </td>
                          <td className="px-3.5 py-2.5">
                            {formatINR(tier.hourly_rate_inr)}/hr{" "}
                            <span className="text-[var(--cw-ink-tertiary)]">
                              ({formatINR(tier.reserved_hourly_rate_inr)}/hr Rsv)
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 text-right">{tier.capacity_rps} RPS</td>
                          <td className="px-3.5 py-2.5 text-right font-medium text-[var(--cw-forest)]">
                            {tier.effective_capacity_rps_at_target} RPS
                          </td>
                        </tr>
                      ))}
                      <tr className="hover:bg-[var(--cw-inset)]/50">
                        <td className="px-3.5 py-2.5 font-sans font-medium">Managed PaaS</td>
                        <td className="px-3.5 py-2.5">
                          {formatINR(catalog.paas.hourly_rate_inr)}/hr per instance
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          {catalog.paas.capacity_rps_per_instance} RPS
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-medium text-[var(--cw-forest)]">
                          {catalog.paas.effective_capacity_rps_at_target} RPS
                        </td>
                      </tr>
                      <tr className="hover:bg-[var(--cw-inset)]/50">
                        <td className="px-3.5 py-2.5 font-sans font-medium">Turnkey SaaS</td>
                        <td className="px-3.5 py-2.5">
                          {formatINR(catalog.saas.monthly_rate_per_user_inr, 0)}/user/month
                        </td>
                        <td className="px-3.5 py-2.5 text-right" colSpan={2}>
                          Unlimited RPS Capacity
                        </td>
                      </tr>
                      <tr className="hover:bg-[var(--cw-inset)]/50">
                        <td className="px-3.5 py-2.5 font-sans font-medium">On-Premise Node</td>
                        <td className="px-3.5 py-2.5">
                          {formatINR(catalog.on_premise.initial_hardware_cost_inr, 0)} /{" "}
                          {catalog.on_premise.amortization_months}m +{" "}
                          {formatINR(catalog.on_premise.monthly_upkeep_inr, 0)}/mo
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          {catalog.on_premise.capacity_rps_per_node} RPS
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-medium text-[var(--cw-forest)]">
                          {catalog.on_premise.effective_capacity_rps_at_target} RPS
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-tabular text-xs">
                  <div className="rounded-[4px] border border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)] px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--cw-ink-tertiary)]">
                      Storage Rate
                    </div>
                    <div className="mt-0.5 font-semibold">
                      {formatINR(catalog.storage_per_gb_month_inr, 0)} / GB / mo
                    </div>
                  </div>
                  <div className="rounded-[4px] border border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)] px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--cw-ink-tertiary)]">
                      Data Egress
                    </div>
                    <div className="mt-0.5 font-semibold">
                      {formatINR(catalog.data_transfer_out_per_gb_inr, 0)} / GB
                    </div>
                  </div>
                  <div className="rounded-[4px] border border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)] px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--cw-ink-tertiary)]">
                      Target Util
                    </div>
                    <div className="mt-0.5 font-semibold">
                      {catalog.parameters.target_utilization_pct}%
                    </div>
                  </div>
                  <div className="rounded-[4px] border border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)] px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--cw-ink-tertiary)]">
                      Scale-Up Delay
                    </div>
                    <div className="mt-0.5 font-semibold">
                      {catalog.parameters.scale_up_delay_hours} Hour
                    </div>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardEyebrow>Compute Tier Economics</CardEyebrow>
            <CardTitle className="font-editorial text-xl font-normal">
              Hourly Rate vs. 70% Target Throughput
            </CardTitle>
            <CardDescription>
              Standard hourly rates compared against 40%-discounted Reserved IaaS rates across ABES Cloud tiers.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading || !catalog ? (
              <Skeleton className="h-68 w-full" />
            ) : (
              <div className="h-68 w-full font-tabular text-xs">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid stroke="#D8D3C6" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "#4E5550", fontSize: 11 }}
                      axisLine={{ stroke: "#D8D3C6" }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: "#4E5550", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      unit=" ₹"
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FAF8F3",
                        borderColor: "#BBB4A3",
                        borderRadius: "4px",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar
                      dataKey="Standard ₹/hr"
                      fill="#263C32"
                      radius={[3, 3, 0, 0]}
                      maxBarSize={36}
                    />
                    <Bar
                      dataKey="Reserved ₹/hr (40% Off)"
                      fill="#8B693D"
                      radius={[3, 3, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Five-Module Platform Directory */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--cw-forest)]">
              Platform Architecture
            </p>
            <h2 className="font-editorial text-2xl text-[var(--cw-ink-primary)]">
              Five Integrated Cloud Intelligence Workspaces
            </h2>
          </div>
          <div className="hidden items-center gap-4 text-xs text-[var(--cw-ink-tertiary)] sm:flex">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--cw-forest)]" />
              Zero LLM Math Drift
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-[var(--cw-forest)]" />
              PostgreSQL + Alembic
            </span>
            <span className="inline-flex items-center gap-1.5">
              <GitCommitHorizontal className="h-3.5 w-3.5 text-[var(--cw-forest)]" />
              Stateless REST Core
            </span>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {MODULE_CARDS.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className="group flex flex-col justify-between rounded-[6px] border border-[var(--cw-border-subtle)] bg-[var(--cw-paper)] p-5 transition-colors hover:border-[var(--cw-forest)]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-tabular text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--cw-ink-tertiary)]">
                      {mod.code}
                    </span>
                    <div className="rounded-[4px] border border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)] p-2 text-[var(--cw-forest)] group-hover:border-[var(--cw-forest)] group-hover:bg-[var(--cw-forest)] group-hover:text-[var(--cw-ink-on-forest)] transition-colors">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <div>
                    <h3 className="font-editorial text-xl text-[var(--cw-ink-primary)]">
                      {mod.title}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-[var(--cw-forest)]">
                      {mod.subtitle}
                    </p>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--cw-ink-secondary)]">
                    {mod.description}
                  </p>
                </div>
                <div className="mt-5 flex items-center gap-1.5 border-t border-[var(--cw-border-subtle)] pt-3 text-xs font-semibold text-[var(--cw-forest)]">
                  Open Workspace
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
