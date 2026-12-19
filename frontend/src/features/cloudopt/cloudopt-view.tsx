"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownRight, Play } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ApiRequestError, cloudwiseApi } from "@/lib/api-client";
import { formatINR, formatNumber } from "@/lib/formatters";
import { TRAFFIC_PRESETS } from "@/lib/presets";
import type { CloudOptRequest, CloudOptResponse } from "@/types/api";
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

export function CloudOptView() {
  const [form, setForm] = useState<CloudOptRequest>({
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
  });

  const [result, setResult] = useState<CloudOptResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const executeAudit = useCallback(async (payload: CloudOptRequest) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await cloudwiseApi.analyzeCloudOpt(payload);
      setResult(data);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Optimization analysis failed.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void executeAudit(form);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const beforeAfterData = result
    ? [
        {
          stage: "Current Baseline",
          cost: result.current_monthly_cost_inr,
          color: "#52525B",
        },
        {
          stage: "Optimized Run-Rate",
          cost: result.optimized_monthly_cost_inr,
          color: "#E56B35",
        },
      ]
    : [];

  return (
    <div className="space-y-8">
      <PageMasthead
        eyebrow="Module 04 · CloudOpt"
        title="Existing Infrastructure Audit & Cost Optimizer"
        description="Quantify over-provisioned static instances, unutilized storage allocations, service-model modernization opportunities, and exact Reserved-base + On-Demand-burst commitment splits."
        actions={
          <Button variant="primary" size="md" onClick={() => void executeAudit(form)}>
            <Play className="h-3.5 w-3.5" />
            Run Optimization Audit
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardEyebrow>Current Infrastructure Overview</CardEyebrow>
          <CardTitle>Provisioned Fleet, Storage Utilization &amp; Constraints</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1.5 lg:col-span-2">
              <label className="text-xs font-medium text-[#C4C4CC]">
                Current Billing Model
              </label>
              <select
                value={form.current_model}
                onChange={(e) =>
                  setForm({
                    ...form,
                    current_model: e.target.value as CloudOptRequest["current_model"],
                  })
                }
                className="flex h-10 w-full rounded-[10px] border border-[#27272A] bg-[#19191D] px-3 text-sm text-[#F5F5F5] focus:border-[#E56B35] focus:outline-none"
              >
                <option value="on_demand_iaas">Static On-Demand IaaS</option>
                <option value="reserved_iaas">Static Reserved IaaS</option>
                <option value="paas">Static Provisioned PaaS</option>
                <option value="saas">Per-Seat SaaS</option>
                <option value="on_premise">On-Premise Campus Nodes</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#C4C4CC]">
                Current IaaS Tier
              </label>
              <select
                value={form.current_tier}
                onChange={(e) =>
                  setForm({
                    ...form,
                    current_tier: e.target.value as CloudOptRequest["current_tier"],
                  })
                }
                className="flex h-10 w-full rounded-[10px] border border-[#27272A] bg-[#19191D] px-3 text-sm text-[#F5F5F5] focus:border-[#E56B35] focus:outline-none"
              >
                <option value="iaas_small">IaaS Small (100 RPS)</option>
                <option value="iaas_medium">IaaS Medium (200 RPS)</option>
                <option value="iaas_large">IaaS Large (400 RPS)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#C4C4CC]">
                Static Instances
              </label>
              <Input
                type="number"
                min={1}
                className="font-tabular"
                value={form.provisioned_static_instances}
                onChange={(e) =>
                  setForm({
                    ...form,
                    provisioned_static_instances: Math.max(1, Number(e.target.value) || 1),
                  })
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#C4C4CC]">
                Provisioned GB
              </label>
              <Input
                type="number"
                min={0}
                className="font-tabular"
                value={form.provisioned_storage_gb}
                onChange={(e) =>
                  setForm({
                    ...form,
                    provisioned_storage_gb: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#C4C4CC]">
                Used Storage GB
              </label>
              <Input
                type="number"
                min={0}
                max={form.provisioned_storage_gb}
                className="font-tabular"
                value={form.used_storage_gb}
                onChange={(e) =>
                  setForm({
                    ...form,
                    used_storage_gb: Math.min(
                      form.provisioned_storage_gb,
                      Math.max(0, Number(e.target.value) || 0)
                    ),
                  })
                }
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#C4C4CC]">
                Active Users
              </label>
              <Input
                type="number"
                min={1}
                className="font-tabular"
                value={form.users}
                onChange={(e) =>
                  setForm({
                    ...form,
                    users: Math.max(1, Number(e.target.value) || 1),
                  })
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#C4C4CC]">
                Data Out (GB)
              </label>
              <Input
                type="number"
                min={0}
                className="font-tabular"
                value={form.data_out_gb}
                onChange={(e) =>
                  setForm({
                    ...form,
                    data_out_gb: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>

            <div className="space-y-1.5 lg:col-span-4">
              <label className="text-xs font-medium text-[#C4C4CC]">
                Observed 24-Hour Traffic Curve Preset
              </label>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {TRAFFIC_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      const updated = {
                        ...form,
                        hourly_traffic_rps: [...preset.curve],
                      };
                      setForm(updated);
                      void executeAudit(updated);
                    }}
                    className="rounded-full border border-[#27272A] bg-[#16161B] px-3 py-1.5 text-[11px] font-medium text-[#C4C4CC] transition-colors hover:border-[#E56B35]/60 hover:text-[#F5F5F5] cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <ToggleCheck
              checked={form.requires_os_control}
              onChange={(next) => setForm({ ...form, requires_os_control: next })}
              label="OS / Kernel Control Lock-In"
              hint="Keep workload on IaaS / On-Premise rather than recommending PaaS/SaaS"
            />
            <ToggleCheck
              checked={form.requires_campus_data}
              onChange={(next) => setForm({ ...form, requires_campus_data: next })}
              label="Campus Data Residency"
              hint="Mandate on-campus or hybrid storage topology"
            />
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <LoadingState title="Auditing utilization waste and commitment arbitrage" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void executeAudit(form)} />
      ) : result ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiLedgerTile
              label="Current Monthly Spend"
              value={formatINR(result.current_monthly_cost_inr)}
              subtext={`Mean Utilization: ${formatNumber(result.current_average_utilization_pct)}%`}
            />
            <KpiLedgerTile
              label="Optimized Monthly Spend"
              value={formatINR(result.optimized_monthly_cost_inr)}
              subtext={`Target Utilization: ${formatNumber(
                result.optimized_average_utilization_pct
              )}%`}
              highlight
            />
            <KpiLedgerTile
              label="Identified Monthly Savings"
              value={formatINR(result.monthly_savings_inr)}
              subtext={`${formatNumber(result.savings_pct)}% cost reduction`}
              accent="emerald"
            />
            <KpiLedgerTile
              label="Annualized Run-Rate Impact"
              value={formatINR(result.annual_savings_inr, 0)}
              subtext={`${formatNumber(result.unused_storage_gb)} GB reclaimable storage`}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardEyebrow>Optimization Findings</CardEyebrow>
                <CardTitle>Actionable Cost Optimization Playbook</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {result.findings.length === 0 ? (
                  <p className="text-xs text-[#92929A]">
                    Current infrastructure configuration is already operating at minimum feasible monthly cost for the specified constraints.
                  </p>
                ) : (
                  result.findings.map((finding) => (
                    <div
                      key={finding.id}
                      className="rounded-[14px] border border-[#27272A] bg-[#141418] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <Badge tone="orange">{finding.category}</Badge>
                            <Badge tone={finding.risk_level === "Low" ? "ok" : "warn"}>
                              {finding.risk_level} Risk
                            </Badge>
                          </div>
                          <h4 className="text-sm font-semibold text-[#F5F5F5]">
                            {finding.title}
                          </h4>
                        </div>
                        <div className="font-tabular inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-3 py-1 text-xs font-semibold text-emerald-400">
                          <ArrowDownRight className="h-3.5 w-3.5" />
                          Save {formatINR(finding.monthly_savings_inr)}/mo
                        </div>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#92929A]">
                        {finding.rationale}
                      </p>
                      <p className="mt-2.5 border-t border-[#222228] pt-2.5 text-xs font-medium text-[#C4C4CC]">
                        Action: {finding.action}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <div className="space-y-6 lg:col-span-5">
              {/* Before-and-After Cost Comparison Visual */}
              <Card>
                <CardHeader>
                  <CardEyebrow>Before &amp; After</CardEyebrow>
                  <CardTitle>Monthly Spend Trajectory</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-44 w-full font-tabular text-xs">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={beforeAfterData}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 16, bottom: 4 }}
                      >
                        <CartesianGrid stroke="#222228" strokeDasharray="3 3" horizontal={false} />
                        <XAxis
                          type="number"
                          tick={{ fill: "#92929A", fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                        />
                        <YAxis
                          type="category"
                          dataKey="stage"
                          width={118}
                          tick={{ fill: "#C4C4CC", fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(255,255,255,0.03)" }}
                          formatter={(val: number) => formatINR(val)}
                          contentStyle={{
                            backgroundColor: "#16161B",
                            borderColor: "#2E2E36",
                            borderRadius: "10px",
                            color: "#F5F5F5",
                            fontSize: "12px",
                          }}
                        />
                        <Bar dataKey="cost" name="Monthly Spend" radius={[0, 6, 6, 0]} maxBarSize={28}>
                          {beforeAfterData.map((entry) => (
                            <Cell key={entry.stage} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardEyebrow>Mathematical Commitment Arbitrage</CardEyebrow>
                  <CardTitle>Optimal Hybrid Reserved + Burst Split</CardTitle>
                  <CardDescription>
                    Instance slots active ≥15 hours/day (&gt;60% duty cycle) are strictly cheaper under the 40% Reserved discount.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 font-tabular text-xs">
                  <div className="space-y-2.5 rounded-[12px] border border-[#27272A] bg-[#141418] p-4">
                    <div className="flex justify-between">
                      <span className="font-sans text-[#92929A]">Optimal Tier</span>
                      <span className="font-semibold text-[#F5F5F5]">
                        {result.hybrid_commitment_plan.tier_label}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-sans text-[#92929A]">
                        Reserved Base (720h @ 40% Off)
                      </span>
                      <span className="font-semibold text-[#C97DF5]">
                        {result.hybrid_commitment_plan.reserved_base_instances} inst ·{" "}
                        {formatINR(result.hybrid_commitment_plan.reserved_monthly_cost_inr)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-sans text-[#92929A]">
                        Peak On-Demand Burst
                      </span>
                      <span className="font-semibold text-[#64B0F5]">
                        +{result.hybrid_commitment_plan.peak_burst_on_demand_instances} inst ·{" "}
                        {formatINR(result.hybrid_commitment_plan.burst_on_demand_monthly_cost_inr)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-[#27272A] pt-2.5 text-sm">
                      <span className="font-sans font-semibold text-[#F5F5F5]">
                        Combined Hybrid Compute
                      </span>
                      <span className="font-semibold text-[#E56B35]">
                        {formatINR(result.hybrid_commitment_plan.combined_compute_monthly_cost_inr)}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
