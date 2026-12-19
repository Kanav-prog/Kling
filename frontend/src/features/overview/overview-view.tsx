"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  FolderGit2,
  GitCompareArrows,
  RefreshCw,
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
import { cloudwiseApi } from "@/lib/api-client";
import { formatINR, formatNumber } from "@/lib/formatters";
import { TRAFFIC_PRESETS } from "@/lib/presets";
import { useSystemHealth } from "@/hooks/use-system-health";
import type {
  CloudOptResponse,
  EstimateResponse,
  ScenarioSummaryResponse,
} from "@/types/api";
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

const WORKSPACE_SHORTCUTS = [
  {
    href: "/architect",
    code: "01",
    title: "Cloud Architect",
    subtitle: "Workload Builder & 5-Model Advisor",
    description:
      "Model users, 24-hour diurnal RPS curves, storage, egress, OS control, and campus residency with 36-month break-even curves.",
    icon: Compass,
    accent: "text-[#64B0F5] bg-[#1679D4]/15 border-[#1679D4]/30",
  },
  {
    href: "/elasticity",
    code: "02",
    title: "Elasticity Lab",
    subtitle: "24h Auto-Scaling & 1h Lag Simulator",
    description:
      "Inspect hourly scaling under 70% target utilization and 1-hour cold scale-up delay, comparing Fixed vs. Elastic waste.",
    icon: Activity,
    accent: "text-[#C97DF5] bg-[#A52BE2]/15 border-[#A52BE2]/30",
  },
  {
    href: "/repolens",
    code: "03",
    title: "RepoLens",
    subtitle: "Static GitHub & Manifest Intelligence",
    description:
      "Inspect repositories and container/dependency manifests safely as static text to infer stack topology and monthly INR cost.",
    icon: FolderGit2,
    accent: "text-[#F28759] bg-[#E56B35]/15 border-[#E56B35]/30",
  },
  {
    href: "/cloudopt",
    code: "04",
    title: "CloudOpt",
    subtitle: "Right-Sizing & Commitment Arbitrage",
    description:
      "Quantify static fleet waste, over-allocated storage, and ≥15h/day Hybrid Reserved-base + On-Demand-burst splits.",
    icon: SlidersHorizontal,
    accent: "text-emerald-400 bg-emerald-500/15 border-emerald-500/30",
  },
  {
    href: "/scenarios",
    code: "05",
    title: "Scenario Studio",
    subtitle: "Neon Cloud Library & Comparisons",
    description:
      "Persist scenarios to Neon PostgreSQL, share read-only URLs, compare side by side, and manage records with SHA-256 edit tokens.",
    icon: GitCompareArrows,
    accent: "text-[#F28759] bg-[#E56B35]/15 border-[#E56B35]/30",
  },
];

export function OverviewView() {
  const { health, catalog, isLoading, error, refresh } = useSystemHealth();

  const [baselineEstimate, setBaselineEstimate] = useState<EstimateResponse | null>(null);
  const [savingsSnapshot, setSavingsSnapshot] = useState<CloudOptResponse | null>(null);
  const [recentScenarios, setRecentScenarios] = useState<ScenarioSummaryResponse[]>([]);
  const [analyticsLoading, setAnalyticsLoading] = useState<boolean>(true);

  const loadOverviewAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    try {
      const [est, opt, scenarios] = await Promise.all([
        cloudwiseApi
          .estimateWorkload({
            users: 320,
            hourly_traffic_rps: [...TRAFFIC_PRESETS[0].curve],
            storage_gb: 250,
            data_out_gb: 120,
            requires_os_control: false,
            requires_campus_data: false,
          })
          .catch(() => null),
        cloudwiseApi
          .analyzeCloudOpt({
            current_model: "on_demand_iaas",
            current_tier: "iaas_large",
            provisioned_static_instances: 4,
            users: 350,
            hourly_traffic_rps: [...TRAFFIC_PRESETS[0].curve],
            provisioned_storage_gb: 1200,
            used_storage_gb: 420,
            data_out_gb: 150,
            requires_os_control: false,
            requires_campus_data: false,
          })
          .catch(() => null),
        cloudwiseApi.listScenarios().catch(() => []),
      ]);
      setBaselineEstimate(est);
      setSavingsSnapshot(opt);
      setRecentScenarios(scenarios.slice(0, 5));
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverviewAnalytics();
  }, [loadOverviewAnalytics]);

  const handleRefreshAll = async () => {
    await Promise.all([refresh(), loadOverviewAnalytics()]);
  };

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
        eyebrow="KLING · Cloud Intelligence Command Center"
        title="Infrastructure Telemetry & Cost Overview"
        description="Live analytical snapshot of backend health, official ABES Cloud rate economics, reference optimization opportunities, and persisted Neon PostgreSQL scenarios."
        actions={
          <>
            <Button variant="outline" size="md" onClick={() => void handleRefreshAll()}>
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
          onRetry={() => void handleRefreshAll()}
        />
      )}

      {/* System Status & Infrastructure Summary */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#92929A]">
            Live System &amp; Submission Telemetry (`GET /health`)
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
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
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

      {/* Cost Overview & Savings Opportunities Row */}
      <section className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardEyebrow>Cost Overview · Reference Workload</CardEyebrow>
              <Badge tone="blue">320 Users · 315 Peak RPS</Badge>
            </div>
            <CardTitle>Five-Model Reference Cost Benchmark</CardTitle>
            <CardDescription>
              Live deterministic evaluation from `POST /api/estimate` on the standard diurnal campus traffic profile.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analyticsLoading || !baselineEstimate ? (
              <Skeleton className="h-56 w-full" />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#E56B35]/35 bg-[#E56B35]/10 px-4 py-3 text-xs">
                  <div>
                    <span className="text-[#92929A]">Optimal Recommendation: </span>
                    <strong className="text-[#F5F5F5]">
                      {baselineEstimate.recommendation.recommended_service_model}
                    </strong>{" "}
                    <span className="text-[#C4C4CC]">
                      ({baselineEstimate.recommendation.recommended_deployment_model})
                    </span>
                  </div>
                  <span className="font-tabular text-sm font-semibold text-[#E56B35]">
                    {formatINR(baselineEstimate.recommendation.estimated_monthly_cost_inr)}/mo
                  </span>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-5 font-tabular text-xs">
                  {baselineEstimate.cost_comparison.map((m) => {
                    const isRec =
                      m.model_key === baselineEstimate.recommendation.recommended_service_key;
                    return (
                      <div
                        key={m.model_key}
                        className={`rounded-[12px] border p-3 ${
                          isRec
                            ? "border-[#E56B35]/50 bg-[#191412]"
                            : "border-[#27272A] bg-[#141418]"
                        }`}
                      >
                        <div className="font-sans text-[11px] font-medium text-[#92929A] line-clamp-1">
                          {m.model_label}
                        </div>
                        <div className="mt-1.5 text-sm font-semibold text-[#F5F5F5]">
                          {formatINR(m.total_monthly_cost_inr, 0)}
                        </div>
                        <div className="mt-0.5 font-sans text-[10px] text-[#65656E]">
                          / 720h mo
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardEyebrow>Savings Opportunities</CardEyebrow>
              <Badge tone="ok">CloudOpt Live Audit</Badge>
            </div>
            <CardTitle>Over-Provisioning &amp; Hybrid Arbitrage</CardTitle>
            <CardDescription>
              Live reference optimization comparing a static 4× Large fleet against right-sized elastic scaling.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analyticsLoading || !savingsSnapshot ? (
              <Skeleton className="h-56 w-full" />
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 font-tabular">
                  <div className="rounded-[12px] border border-[#27272A] bg-[#141418] p-3.5">
                    <div className="font-sans text-[11px] text-[#92929A]">Static Fleet Spend</div>
                    <div className="mt-1 text-lg font-semibold text-[#F5F5F5]">
                      {formatINR(savingsSnapshot.current_monthly_cost_inr, 0)}
                    </div>
                  </div>
                  <div className="rounded-[12px] border border-emerald-500/35 bg-emerald-500/10 p-3.5">
                    <div className="font-sans text-[11px] text-emerald-300">Projected Savings</div>
                    <div className="mt-1 inline-flex items-center gap-1 text-lg font-semibold text-emerald-400">
                      <ArrowDownRight className="h-4 w-4" />
                      {formatINR(savingsSnapshot.monthly_savings_inr, 0)}
                      <span className="text-xs font-normal">
                        ({formatNumber(savingsSnapshot.savings_pct)}%)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  {savingsSnapshot.findings.slice(0, 2).map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-3 rounded-[10px] border border-[#27272A] bg-[#141418] px-3.5 py-2.5"
                    >
                      <span className="line-clamp-1 font-medium text-[#C4C4CC]">{f.title}</span>
                      <span className="font-tabular shrink-0 font-semibold text-emerald-400">
                        −{formatINR(f.monthly_savings_inr, 0)}
                      </span>
                    </div>
                  ))}
                </div>

                <Button asChild variant="secondary" size="sm" className="w-full">
                  <Link href="/cloudopt">
                    Audit Custom Infrastructure in CloudOpt
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Rate Card Ledger + Compute Economics Chart */}
      <section className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardEyebrow>Centralized Rate Schedule</CardEyebrow>
              <Badge tone="orange">720 Hours / Month</Badge>
            </div>
            <CardTitle>ABES Cloud Official Rate Card &amp; Parameters</CardTitle>
            <CardDescription>
              Fetched live from `/api/system/catalog`. Zero invented surcharges; exact Decimal arithmetic.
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
                <div className="overflow-x-auto rounded-[12px] border border-[#27272A]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#27272A] bg-[#16161B] text-[10px] font-semibold uppercase tracking-wider text-[#92929A]">
                        <th className="px-3.5 py-3">Service Tier</th>
                        <th className="px-3.5 py-3">Unit Rate (INR)</th>
                        <th className="px-3.5 py-3 text-right">Raw RPS</th>
                        <th className="px-3.5 py-3 text-right">70% Target RPS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#222227] font-tabular">
                      {catalog.iaas_tiers.map((tier) => (
                        <tr key={tier.code} className="hover:bg-[#19191D]/60">
                          <td className="px-3.5 py-2.5 font-sans font-medium text-[#F5F5F5]">
                            {tier.label}
                          </td>
                          <td className="px-3.5 py-2.5 text-[#C4C4CC]">
                            {formatINR(tier.hourly_rate_inr)}/hr{" "}
                            <span className="text-[#65656E]">
                              ({formatINR(tier.reserved_hourly_rate_inr)}/hr Rsv)
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 text-right text-[#C4C4CC]">
                            {tier.capacity_rps} RPS
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-semibold text-[#E56B35]">
                            {tier.effective_capacity_rps_at_target} RPS
                          </td>
                        </tr>
                      ))}
                      <tr className="hover:bg-[#19191D]/60">
                        <td className="px-3.5 py-2.5 font-sans font-medium text-[#F5F5F5]">
                          Managed PaaS
                        </td>
                        <td className="px-3.5 py-2.5 text-[#C4C4CC]">
                          {formatINR(catalog.paas.hourly_rate_inr)}/hr per instance
                        </td>
                        <td className="px-3.5 py-2.5 text-right text-[#C4C4CC]">
                          {catalog.paas.capacity_rps_per_instance} RPS
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-semibold text-[#E56B35]">
                          {catalog.paas.effective_capacity_rps_at_target} RPS
                        </td>
                      </tr>
                      <tr className="hover:bg-[#19191D]/60">
                        <td className="px-3.5 py-2.5 font-sans font-medium text-[#F5F5F5]">
                          Turnkey SaaS
                        </td>
                        <td className="px-3.5 py-2.5 text-[#C4C4CC]">
                          {formatINR(catalog.saas.monthly_rate_per_user_inr, 0)}/user/month
                        </td>
                        <td className="px-3.5 py-2.5 text-right text-[#92929A]" colSpan={2}>
                          Unlimited RPS Capacity
                        </td>
                      </tr>
                      <tr className="hover:bg-[#19191D]/60">
                        <td className="px-3.5 py-2.5 font-sans font-medium text-[#F5F5F5]">
                          On-Premise Node
                        </td>
                        <td className="px-3.5 py-2.5 text-[#C4C4CC]">
                          {formatINR(catalog.on_premise.initial_hardware_cost_inr, 0)} /{" "}
                          {catalog.on_premise.amortization_months}m +{" "}
                          {formatINR(catalog.on_premise.monthly_upkeep_inr, 0)}/mo
                        </td>
                        <td className="px-3.5 py-2.5 text-right text-[#C4C4CC]">
                          {catalog.on_premise.capacity_rps_per_node} RPS
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-semibold text-[#E56B35]">
                          {catalog.on_premise.effective_capacity_rps_at_target} RPS
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-tabular text-xs">
                  <div className="rounded-[10px] border border-[#27272A] bg-[#141418] px-3 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-[#92929A]">
                      Storage Rate
                    </div>
                    <div className="mt-1 font-semibold text-[#F5F5F5]">
                      {formatINR(catalog.storage_per_gb_month_inr, 0)} / GB / mo
                    </div>
                  </div>
                  <div className="rounded-[10px] border border-[#27272A] bg-[#141418] px-3 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-[#92929A]">
                      Data Egress
                    </div>
                    <div className="mt-1 font-semibold text-[#F5F5F5]">
                      {formatINR(catalog.data_transfer_out_per_gb_inr, 0)} / GB
                    </div>
                  </div>
                  <div className="rounded-[10px] border border-[#27272A] bg-[#141418] px-3 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-[#92929A]">
                      Target Util
                    </div>
                    <div className="mt-1 font-semibold text-[#E56B35]">
                      {catalog.parameters.target_utilization_pct}%
                    </div>
                  </div>
                  <div className="rounded-[10px] border border-[#27272A] bg-[#141418] px-3 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-[#92929A]">
                      Scale-Up Delay
                    </div>
                    <div className="mt-1 font-semibold text-[#F5F5F5]">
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
            <CardTitle>Hourly Rate vs. Reserved Commitment</CardTitle>
            <CardDescription>
              Standard hourly rates compared against 40%-discounted Reserved IaaS commitments.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading || !catalog ? (
              <Skeleton className="h-72 w-full" />
            ) : (
              <div className="h-72 w-full font-tabular text-xs">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid stroke="#222228" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "#92929A", fontSize: 11 }}
                      axisLine={{ stroke: "#27272A" }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: "#92929A", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      unit=" ₹"
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(255,255,255,0.03)" }}
                      contentStyle={{
                        backgroundColor: "#16161B",
                        borderColor: "#2E2E36",
                        borderRadius: "10px",
                        color: "#F5F5F5",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px", color: "#C4C4CC" }} />
                    <Bar
                      dataKey="Standard ₹/hr"
                      fill="#E56B35"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={34}
                    />
                    <Bar
                      dataKey="Reserved ₹/hr (40% Off)"
                      fill="#A52BE2"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={34}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Recent Scenarios from Neon PostgreSQL */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardEyebrow>Recent Scenarios</CardEyebrow>
              <CardTitle>Persisted Cloud Scenarios (`Neon PostgreSQL`)</CardTitle>
              <CardDescription>
                Recently saved evaluations in Scenario Studio. Open Scenario Studio to compare or share links.
              </CardDescription>
            </div>
            <Button asChild variant="secondary" size="sm">
              <Link href="/scenarios">
                Open Scenario Studio
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {analyticsLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : recentScenarios.length === 0 ? (
            <div className="flex flex-col items-center justify-between gap-3 rounded-[12px] border border-dashed border-[#2E2E36] bg-[#141418]/60 px-5 py-6 sm:flex-row">
              <div className="text-xs text-[#92929A]">
                No scenarios are currently saved in Neon PostgreSQL. Model a workload in Cloud Architect and click <strong className="text-[#F5F5F5]">Save to Cloud DB</strong> to populate your library.
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/architect">Create First Scenario</Link>
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recentScenarios.map((sc) => (
                <Link
                  key={sc.id}
                  href={`/scenarios?share=${sc.share_slug}`}
                  className="group rounded-[12px] border border-[#27272A] bg-[#141418] p-4 transition-colors hover:border-[#E56B35]/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-[#92929A]">{sc.share_slug}</span>
                    <Badge tone="orange">{sc.recommended_service_model}</Badge>
                  </div>
                  <div className="mt-2 font-semibold text-sm text-[#F5F5F5] group-hover:text-white line-clamp-1">
                    {sc.title}
                  </div>
                  <div className="mt-2 flex items-center justify-between font-tabular text-xs text-[#92929A]">
                    <span>{sc.active_users.toLocaleString("en-IN")} users · {sc.peak_rps} RPS</span>
                    <span className="font-semibold text-[#E56B35]">
                      {formatINR(sc.optimal_monthly_cost_inr, 0)}/mo
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Module Directory */}
      <section className="space-y-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#E56B35]">
            Platform Modules
          </p>
          <h2 className="font-display mt-1 text-xl font-semibold text-[#F5F5F5] sm:text-2xl">
            KLING Intelligence Workspaces
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {WORKSPACE_SHORTCUTS.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className="group flex flex-col justify-between rounded-[16px] border border-[#27272A] bg-[#111113] p-5 transition-all hover:border-[#3A3A44] hover:bg-[#141418]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className={`flex h-9 w-9 items-center justify-center rounded-[10px] border ${mod.accent}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="font-tabular text-[11px] font-semibold text-[#65656E]">
                      MODULE {mod.code}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-[#F5F5F5]">{mod.title}</h3>
                    <p className="mt-0.5 text-xs font-medium text-[#E56B35]">{mod.subtitle}</p>
                  </div>
                  <p className="text-xs leading-relaxed text-[#92929A]">{mod.description}</p>
                </div>
                <div className="mt-5 flex items-center gap-1.5 border-t border-[#222227] pt-3 text-xs font-semibold text-[#F5F5F5] group-hover:text-[#E56B35]">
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
