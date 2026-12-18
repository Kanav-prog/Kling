"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BookmarkPlus,
  Check,
  Copy,
  Database,
  Play,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ApiRequestError, cloudwiseApi } from "@/lib/api-client";
import { formatHourLabel, formatINR, formatNumber } from "@/lib/formatters";
import {
  decodePortableScenario,
  encodePortableScenario,
  TRAFFIC_PRESETS,
} from "@/lib/presets";
import { saveCreatorEditToken } from "@/lib/scenario-tokens";
import { useStagedScenarios } from "@/hooks/use-scenario-shelf";
import type { EstimateResponse, WorkloadInput } from "@/types/api";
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
import { Input, ToggleCheck } from "@/components/ui/input";
import { KpiLedgerTile, PageMasthead } from "@/components/ui/masthead";
import { ErrorState, LoadingState } from "@/components/ui/state-panel";

export function ArchitectView() {
  const searchParams = useSearchParams();
  const { stageScenario } = useStagedScenarios();

  const [scenarioTitle, setScenarioTitle] = useState("Campus ERP & Portal Workload");
  const [workload, setWorkload] = useState<WorkloadInput>({
    users: 320,
    hourly_traffic_rps: [...TRAFFIC_PRESETS[0].curve],
    storage_gb: 250,
    data_out_gb: 120,
    requires_os_control: false,
    requires_campus_data: false,
  });

  const [estimate, setEstimate] = useState<EstimateResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    tone: "ok" | "warn";
    text: string;
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const runEstimation = useCallback(async (input: WorkloadInput) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await cloudwiseApi.estimateWorkload(input);
      setEstimate(res);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Failed to compute workload cost estimate."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Hydrate from portable share payload if present, then run initial estimation
  useEffect(() => {
    const encoded = searchParams.get("payload");
    if (encoded) {
      const decoded = decodePortableScenario(encoded);
      if (decoded) {
        setScenarioTitle(decoded.title);
        setWorkload(decoded.workload);
        void runEstimation(decoded.workload);
        return;
      }
    }
    void runEstimation({
      users: 320,
      hourly_traffic_rps: [...TRAFFIC_PRESETS[0].curve],
      storage_gb: 250,
      data_out_gb: 120,
      requires_os_control: false,
      requires_campus_data: false,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateHourRps = (hourIndex: number, nextValue: number) => {
    const clamped = Math.max(0, Math.min(10000, Math.round(nextValue)));
    const nextCurve = [...workload.hourly_traffic_rps];
    nextCurve[hourIndex] = clamped;
    setWorkload({ ...workload, hourly_traffic_rps: nextCurve });
  };

  const scaleEntireCurve = (multiplier: number) => {
    const nextCurve = workload.hourly_traffic_rps.map((v) =>
      Math.max(0, Math.round(v * multiplier))
    );
    setWorkload({ ...workload, hourly_traffic_rps: nextCurve });
  };

  const handleCopyShareUrl = async () => {
    const token = encodePortableScenario(scenarioTitle, workload);
    const url = `${window.location.origin}/architect?payload=${encodeURIComponent(token)}`;
    await navigator.clipboard.writeText(url);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
  };

  const handleStageForComparison = () => {
    if (!estimate) return;
    stageScenario(scenarioTitle, estimate);
    setFeedbackBanner({
      tone: "ok",
      text: `Staged "${scenarioTitle}" to Scenario Studio comparison shelf.`,
    });
  };

  const handleSaveToCloudDb = async () => {
    setFeedbackBanner(null);
    try {
      const saved = await cloudwiseApi.saveScenario({
        title: scenarioTitle,
        description: estimate?.advisory_summary ?? null,
        source_module: "architect",
        is_public: true,
        workload,
      });
      saveCreatorEditToken(saved.id, saved.edit_token);
      if (estimate) {
        stageScenario(scenarioTitle, estimate);
      }
      setFeedbackBanner({
        tone: "ok",
        text: `Saved to Neon PostgreSQL with shareable slug "${saved.share_slug}" (/scenarios?share=${saved.share_slug}).`,
      });
    } catch (err) {
      if (estimate) {
        stageScenario(scenarioTitle, estimate);
      }
      const detail =
        err instanceof ApiRequestError
          ? err.message
          : "PostgreSQL database not yet configured.";
      setFeedbackBanner({
        tone: "warn",
        text: `${detail} Scenario was staged locally so you can still compare and share via portable URL.`,
      });
    }
  };

  const maxCurveVal = Math.max(10, ...workload.hourly_traffic_rps);

  return (
    <div className="space-y-8">
      <PageMasthead
        eyebrow="Module 01 · Cloud Architect"
        title="Workload Builder & Cost Architecture Advisor"
        description="Configure active users, 24-hour diurnal RPS demand, storage, data egress, and institutional constraints to evaluate On-Demand IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise economics."
        actions={
          <>
            <Button variant="outline" size="md" onClick={() => void handleCopyShareUrl()}>
              {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedUrl ? "Share URL Copied" : "Copy Shareable URL"}
            </Button>
            <Button
              variant="secondary"
              size="md"
              disabled={!estimate}
              onClick={handleStageForComparison}
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Stage for Comparison
            </Button>
            <Button
              variant="primary"
              size="md"
              disabled={!estimate}
              onClick={() => void handleSaveToCloudDb()}
            >
              <Database className="h-3.5 w-3.5" />
              Save to Cloud DB
            </Button>
          </>
        }
      />

      {feedbackBanner && (
        <div
          className={`rounded-[6px] border px-4 py-3 text-xs ${
            feedbackBanner.tone === "ok"
              ? "border-[var(--cw-status-ok-border)] bg-[var(--cw-status-ok-bg)] text-[var(--cw-status-ok-fg)]"
              : "border-[var(--cw-status-warn-border)] bg-[var(--cw-status-warn-bg)] text-[var(--cw-status-warn-fg)]"
          }`}
        >
          {feedbackBanner.text}
        </div>
      )}

      {/* Workload Builder Form */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardEyebrow>1 · Workload Parameters</CardEyebrow>
            <CardTitle className="font-editorial text-xl font-normal">
              Capacity, Footprint &amp; Governance
            </CardTitle>
            <CardDescription>
              Inputs map directly to `POST /api/estimate` with strict Pydantic validation.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--cw-ink-secondary)]">
                Scenario Label
              </label>
              <Input
                value={scenarioTitle}
                onChange={(e) => setScenarioTitle(e.target.value)}
                placeholder="e.g., University Admission Portal"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--cw-ink-secondary)]">
                  Active Users
                </label>
                <Input
                  type="number"
                  min={1}
                  className="font-tabular"
                  value={workload.users}
                  onChange={(e) =>
                    setWorkload({
                      ...workload,
                      users: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--cw-ink-secondary)]">
                  Storage (GB)
                </label>
                <Input
                  type="number"
                  min={0}
                  className="font-tabular"
                  value={workload.storage_gb}
                  onChange={(e) =>
                    setWorkload({
                      ...workload,
                      storage_gb: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--cw-ink-secondary)]">
                  Data Out (GB)
                </label>
                <Input
                  type="number"
                  min={0}
                  className="font-tabular"
                  value={workload.data_out_gb}
                  onChange={(e) =>
                    setWorkload({
                      ...workload,
                      data_out_gb: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <ToggleCheck
                checked={workload.requires_os_control}
                onChange={(next) =>
                  setWorkload({ ...workload, requires_os_control: next })
                }
                label="OS / Kernel Control Required"
                hint="Custom kernel tuning, privileged daemons, or legacy root packages (disqualifies SaaS & PaaS)"
              />
              <ToggleCheck
                checked={workload.requires_campus_data}
                onChange={(next) =>
                  setWorkload({ ...workload, requires_campus_data: next })
                }
                label="Campus Data Residency Mandate"
                hint="Primary institutional data must remain on-campus (enforces Private or Hybrid Cloud)"
              />
            </div>

            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => void runEstimation(workload)}
            >
              <Play className="h-3.5 w-3.5" />
              Evaluate Architecture &amp; Monthly Cost
            </Button>
          </CardContent>
        </Card>

        {/* 24-Hour Traffic Curve Designer */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardEyebrow>2 · Diurnal Demand Curve (Hours 00:00 – 23:00)</CardEyebrow>
                <CardTitle className="font-editorial text-xl font-normal">
                  24-Hour Traffic Profile (Requests / Second)
                </CardTitle>
              </div>
              <div className="flex items-center gap-1.5">
                <Button variant="secondary" size="sm" onClick={() => scaleEntireCurve(0.75)}>
                  −25%
                </Button>
                <Button variant="secondary" size="sm" onClick={() => scaleEntireCurve(1.25)}>
                  +25%
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-2">
              {TRAFFIC_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    const updated = {
                      ...workload,
                      hourly_traffic_rps: [...preset.curve],
                    };
                    setWorkload(updated);
                    void runEstimation(updated);
                  }}
                  className="rounded-[3px] border border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--cw-ink-secondary)] hover:border-[var(--cw-forest)] hover:text-[var(--cw-forest)] cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Visual Interactive 24-Bar Equalizer */}
            <div className="grid h-36 grid-cols-24 items-end gap-1 rounded-[4px] border border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)] px-2.5 pt-4 pb-2">
              {workload.hourly_traffic_rps.map((rps, idx) => {
                const pct = Math.max(6, Math.round((rps / maxCurveVal) * 100));
                return (
                  <div key={idx} className="flex h-full flex-col items-center justify-end gap-1">
                    <div
                      className="w-full rounded-t-[2px] bg-[var(--cw-forest)] transition-all"
                      style={{ height: `${pct}%` }}
                      title={`${formatHourLabel(idx)}: ${rps} RPS`}
                    />
                    <span className="font-tabular text-[9px] text-[var(--cw-ink-tertiary)]">
                      {idx % 3 === 0 ? String(idx).padStart(2, "0") : ""}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Compact 24-Hour Numeric Grid for Exact Editing */}
            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 md:grid-cols-12">
              {workload.hourly_traffic_rps.map((rps, idx) => (
                <label
                  key={idx}
                  className="flex flex-col rounded-[3px] border border-[var(--cw-border-subtle)] bg-[var(--cw-paper)] px-1.5 py-1"
                >
                  <span className="font-tabular text-[9px] text-[var(--cw-ink-tertiary)]">
                    {String(idx).padStart(2, "0")}h
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={rps}
                    onChange={(e) => updateHourRps(idx, Number(e.target.value))}
                    className="font-tabular w-full bg-transparent text-xs font-medium text-[var(--cw-ink-primary)] focus:outline-none"
                  />
                </label>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Results Section */}
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void runEstimation(workload)} />
      ) : estimate ? (
        <div className="space-y-8">
          {/* Headline KPI Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiLedgerTile
              label="Recommended Service Model"
              value={estimate.recommendation.recommended_service_model}
              subtext={
                estimate.recommendation.recommended_instance_tier ??
                estimate.recommendation.workload_classification
              }
              highlight
            />
            <KpiLedgerTile
              label="Deployment Topology"
              value={estimate.recommendation.recommended_deployment_model}
              subtext={`Confidence Index: ${estimate.recommendation.confidence_score}/100`}
            />
            <KpiLedgerTile
              label="Optimal Monthly Spend"
              value={formatINR(estimate.recommendation.estimated_monthly_cost_inr)}
              subtext={
                estimate.recommendation.runner_up_service_model
                  ? `Saves ${formatINR(
                      estimate.recommendation.monthly_savings_vs_runner_up_inr
                    )}/mo vs ${estimate.recommendation.runner_up_service_model}`
                  : "720-hour monthly horizon"
              }
            />
            <KpiLedgerTile
              label="Peak / Average Demand"
              value={`${formatNumber(estimate.workload_metrics.peak_rps)} / ${formatNumber(
                estimate.workload_metrics.average_rps
              )} RPS`}
              subtext={`Burst Ratio: ${estimate.workload_metrics.peak_to_average_ratio}×`}
            />
          </div>

          {/* Explainable Decision Trace & Disqualified Options */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardEyebrow>Explainable Decision Engine</CardEyebrow>
                  <Badge tone="forest">
                    <Sparkles className="h-3 w-3" />
                    Deterministic Trace
                  </Badge>
                </div>
                <CardTitle className="font-editorial text-xl font-normal">
                  Architectural Rationale &amp; Executive Advisory
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="rounded-[4px] border-l-2 border-[var(--cw-forest)] bg-[var(--cw-canvas)] px-4 py-3 text-xs leading-relaxed text-[var(--cw-ink-primary)]">
                  {estimate.advisory_summary}
                </p>
                <ol className="space-y-2 text-xs text-[var(--cw-ink-secondary)]">
                  {estimate.recommendation.decision_trace.map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="font-tabular mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] bg-[var(--cw-forest)] text-[10px] font-semibold text-[var(--cw-ink-on-forest)]">
                        {i + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardEyebrow>Constraint Governance</CardEyebrow>
                <CardTitle className="font-editorial text-xl font-normal">
                  Disqualified Models &amp; Policy Checks
                </CardTitle>
              </CardHeader>
              <CardContent>
                {estimate.recommendation.disqualified_options.length === 0 ? (
                  <div className="rounded-[4px] border border-[var(--cw-status-ok-border)] bg-[var(--cw-status-ok-bg)] p-4 text-xs text-[var(--cw-status-ok-fg)]">
                    All five service models and public/private deployment topologies are eligible under current OS and data-residency settings. Selection is driven purely by minimum 720-hour TCO and SLA sufficiency.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {estimate.recommendation.disqualified_options.map((dq, idx) => (
                      <div
                        key={idx}
                        className="rounded-[4px] border border-[var(--cw-status-warn-border)] bg-[var(--cw-status-warn-bg)] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between font-semibold text-[var(--cw-status-warn-fg)]">
                          <span className="inline-flex items-center gap-1.5">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            {dq.option}
                          </span>
                          <span className="text-[10px] uppercase">{dq.category.replace("_", " ")}</span>
                        </div>
                        <p className="mt-1 leading-relaxed text-[var(--cw-ink-primary)]">
                          {dq.reason}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* 5-Model Monthly Cost Comparison Chart & Complete Ledger */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardEyebrow>Monthly Cost Comparison</CardEyebrow>
                <CardTitle className="font-editorial text-xl font-normal">
                  720-Hour Total Monthly Cost (INR)
                </CardTitle>
                <CardDescription>
                  Recommended model highlighted in forest green; constraint-ineligible options shown in muted slate.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-72 w-full font-tabular text-xs">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={estimate.cost_comparison}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 16, bottom: 4 }}
                    >
                      <CartesianGrid stroke="#D8D3C6" strokeDasharray="3 3" horizontal={false} />
                      <XAxis
                        type="number"
                        tick={{ fill: "#4E5550", fontSize: 10 }}
                        tickFormatter={(v) => `₹${Number(v).toLocaleString("en-IN")}`}
                      />
                      <YAxis
                        type="category"
                        dataKey="model_label"
                        width={130}
                        tick={{ fill: "#272B28", fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(val: number) => formatINR(val)}
                        contentStyle={{
                          backgroundColor: "#FAF8F3",
                          borderColor: "#BBB4A3",
                          borderRadius: "4px",
                          fontSize: "12px",
                        }}
                      />
                      <Bar dataKey="total_monthly_cost_inr" name="Monthly Cost" radius={[0, 3, 3, 0]}>
                        {estimate.cost_comparison.map((entry) => {
                          const isRec =
                            entry.model_key === estimate.recommendation.recommended_service_key;
                          const color = isRec
                            ? "#263C32"
                            : entry.eligible_for_constraints
                            ? "#8B693D"
                            : "#ACA79B";
                          return <Cell key={entry.model_key} fill={color} />;
                        })}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader>
                <CardEyebrow>Itemized Financial Schedule</CardEyebrow>
                <CardTitle className="font-editorial text-xl font-normal">
                  Complete 5-Model Cost Breakdown
                </CardTitle>
                <CardDescription>
                  Exact Decimal breakdown across Compute/Subscription, Persistent Storage (₹2/GB), and Data Egress (₹5/GB).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-[4px] border border-[var(--cw-border-subtle)]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--cw-border-subtle)] bg-[var(--cw-inset)] text-[10px] font-semibold uppercase tracking-wider text-[var(--cw-ink-secondary)]">
                        <th className="px-3 py-2.5">Model &amp; Tier</th>
                        <th className="px-3 py-2.5 text-right">Compute / Base</th>
                        <th className="px-3 py-2.5 text-right">Storage</th>
                        <th className="px-3 py-2.5 text-right">Egress</th>
                        <th className="px-3 py-2.5 text-right">Monthly Total</th>
                        <th className="px-3 py-2.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--cw-border-subtle)] font-tabular">
                      {estimate.cost_comparison.map((row) => {
                        const isRec =
                          row.model_key === estimate.recommendation.recommended_service_key;
                        return (
                          <tr
                            key={row.model_key}
                            className={isRec ? "bg-[var(--cw-forest-tint)]/65" : ""}
                          >
                            <td className="px-3 py-2.5 font-sans">
                              <div className="font-semibold text-[var(--cw-ink-primary)]">
                                {row.model_label}
                              </div>
                              <div className="text-[11px] text-[var(--cw-ink-tertiary)]">
                                {row.selected_tier}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              {formatINR(row.compute_cost_inr)}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              {formatINR(row.storage_cost_inr)}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              {formatINR(row.data_transfer_cost_inr)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold text-[var(--cw-ink-primary)]">
                              {formatINR(row.total_monthly_cost_inr)}
                            </td>
                            <td className="px-3 py-2.5 text-center font-sans">
                              {isRec ? (
                                <Badge tone="forestSolid">Recommended</Badge>
                              ) : row.eligible_for_constraints ? (
                                <Badge tone="ok">Eligible</Badge>
                              ) : (
                                <Badge tone="warn">Restricted</Badge>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 36-Month Break-Even Analysis */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardEyebrow>36-Month Lifecycle Capital Analysis</CardEyebrow>
                  <CardTitle className="font-editorial text-xl font-normal">
                    Cumulative CapEx vs. Cloud OpEx Break-Even Trajectory
                  </CardTitle>
                  <CardDescription>{estimate.breakeven.summary}</CardDescription>
                </div>
                <div className="flex flex-wrap gap-2 font-tabular text-xs">
                  <Badge tone="neutral">
                    Upfront CapEx: {formatINR(estimate.breakeven.on_premise_initial_capex_inr, 0)}
                  </Badge>
                  <Badge tone="forest">
                    {estimate.breakeven.breakeven_month_vs_on_demand_iaas !== null
                      ? `Crossover vs On-Demand: Month ${estimate.breakeven.breakeven_month_vs_on_demand_iaas}`
                      : "No On-Prem Crossover within 36m"}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-76 w-full font-tabular text-xs">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={estimate.breakeven.trajectory}
                    margin={{ top: 8, right: 20, left: 12, bottom: 4 }}
                  >
                    <CartesianGrid stroke="#D8D3C6" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="month"
                      tick={{ fill: "#4E5550", fontSize: 11 }}
                      tickFormatter={(m) => `M${m}`}
                    />
                    <YAxis
                      tick={{ fill: "#4E5550", fontSize: 11 }}
                      tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(val: number) => formatINR(val, 0)}
                      labelFormatter={(m) => `Month ${m}`}
                      contentStyle={{
                        backgroundColor: "#FAF8F3",
                        borderColor: "#BBB4A3",
                        borderRadius: "4px",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Line
                      type="monotone"
                      dataKey="on_premise_cumulative_inr"
                      name="On-Premise Cumulative"
                      stroke="#994933"
                      strokeWidth={2.2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="on_demand_iaas_cumulative_inr"
                      name="On-Demand IaaS"
                      stroke="#263C32"
                      strokeWidth={2.2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="reserved_iaas_cumulative_inr"
                      name="Reserved IaaS"
                      stroke="#8B693D"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="paas_cumulative_inr"
                      name="Managed PaaS"
                      stroke="#4E6D5E"
                      strokeDasharray="5 4"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
