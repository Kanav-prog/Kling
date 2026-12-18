"use client";

import { useCallback, useEffect, useState } from "react";
import { RotateCcw, Play } from "lucide-react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ApiRequestError, cloudwiseApi } from "@/lib/api-client";
import { formatHourLabel, formatINR, formatNumber } from "@/lib/formatters";
import { TRAFFIC_PRESETS } from "@/lib/presets";
import type { ElasticitySimulationRequest, ElasticitySimulationResult } from "@/types/api";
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
import { Input } from "@/components/ui/input";
import { KpiLedgerTile, PageMasthead } from "@/components/ui/masthead";
import { ErrorState, LoadingState } from "@/components/ui/state-panel";

export function ElasticityView() {
  const [params, setParams] = useState<ElasticitySimulationRequest>({
    hourly_traffic_rps: [...TRAFFIC_PRESETS[1].curve],
    compute_option: "paas",
    target_utilization: 0.7,
    minimum_instances: 1,
    scale_up_delay_hours: 1,
  });

  const [result, setResult] = useState<ElasticitySimulationResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const executeSimulation = useCallback(async (req: ElasticitySimulationRequest) => {
    setIsLoading(true);
    setError(null);
    try {
      const sim = await cloudwiseApi.simulateElasticity(req);
      setResult(sim);
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : "Elasticity simulation failed."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void executeSimulation(params);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetOfficialDefaults = () => {
    const official: ElasticitySimulationRequest = {
      ...params,
      target_utilization: 0.7,
      minimum_instances: 1,
      scale_up_delay_hours: 1,
    };
    setParams(official);
    void executeSimulation(official);
  };

  return (
    <div className="space-y-8">
      <PageMasthead
        eyebrow="Module 02 · Elasticity Lab"
        title="24-Hour Auto-Scaling & Scale-Up Delay Simulator"
        description="Simulate hourly cluster scaling under Problem Statement 2 official rules (70% target utilization, minimum 1 instance, 1-hour scale-up delay, 720 monthly hours) to inspect cold-start lag, headroom absorption, and SLA capacity breaches."
        actions={
          <>
            <Button variant="outline" size="md" onClick={resetOfficialDefaults}>
              <RotateCcw className="h-3.5 w-3.5" />
              Official PS-02 Defaults (70% / 1h)
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={() => void executeSimulation(params)}
            >
              <Play className="h-3.5 w-3.5" />
              Run 24h Simulation
            </Button>
          </>
        }
      />

      {/* Simulation Controls */}
      <Card>
        <CardHeader>
          <CardEyebrow>Auto-Scaler Control Plane</CardEyebrow>
          <CardTitle className="font-editorial text-xl font-normal">
            Compute Tier, Policy Thresholds &amp; Traffic Profile
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--cw-ink-secondary)]">
                Compute Instance Tier
              </label>
              <select
                value={params.compute_option}
                onChange={(e) => {
                  const updated = {
                    ...params,
                    compute_option: e.target.value as ElasticitySimulationRequest["compute_option"],
                  };
                  setParams(updated);
                  void executeSimulation(updated);
                }}
                className="flex h-9 w-full rounded-[4px] border border-[var(--cw-border-strong)] bg-[var(--cw-paper)] px-3 text-sm text-[var(--cw-ink-primary)]"
              >
                <option value="paas">Managed PaaS (₹6/hr · 150 RPS)</option>
                <option value="iaas_small">IaaS Small (₹4/hr · 100 RPS)</option>
                <option value="iaas_medium">IaaS Medium (₹8/hr · 200 RPS)</option>
                <option value="iaas_large">IaaS Large (₹16/hr · 400 RPS)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--cw-ink-secondary)]">
                Target Utilization (%)
              </label>
              <Input
                type="number"
                min={30}
                max={100}
                className="font-tabular"
                value={Math.round(params.target_utilization * 100)}
                onChange={(e) =>
                  setParams({
                    ...params,
                    target_utilization:
                      Math.min(100, Math.max(30, Number(e.target.value) || 70)) / 100,
                  })
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--cw-ink-secondary)]">
                Minimum Instances
              </label>
              <Input
                type="number"
                min={1}
                max={100}
                className="font-tabular"
                value={params.minimum_instances}
                onChange={(e) =>
                  setParams({
                    ...params,
                    minimum_instances: Math.max(1, Number(e.target.value) || 1),
                  })
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--cw-ink-secondary)]">
                Scale-Up Delay (Hours)
              </label>
              <Input
                type="number"
                min={0}
                max={6}
                className="font-tabular"
                value={params.scale_up_delay_hours}
                onChange={(e) =>
                  setParams({
                    ...params,
                    scale_up_delay_hours: Math.min(6, Math.max(0, Number(e.target.value) || 0)),
                  })
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-medium text-[var(--cw-ink-tertiary)]">
              Load Traffic Profile:
            </span>
            {TRAFFIC_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  const updated = {
                    ...params,
                    hourly_traffic_rps: [...preset.curve],
                  };
                  setParams(updated);
                  void executeSimulation(updated);
                }}
                className="rounded-[3px] border border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--cw-ink-secondary)] hover:border-[var(--cw-forest)] hover:text-[var(--cw-forest)] cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <LoadingState title="Running 24-hour auto-scaling state machine" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void executeSimulation(params)} />
      ) : result ? (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiLedgerTile
              label="Elastic Monthly (720h)"
              value={formatINR(result.monthly_compute_cost_inr)}
              subtext={`${result.monthly_instance_hours_720h.toLocaleString("en-IN")} instance-hrs (${formatINR(
                result.daily_compute_cost_inr
              )}/day)`}
              highlight
            />
            <KpiLedgerTile
              label="Fixed vs. Elastic Savings"
              value={formatINR(result.elastic_vs_fixed_savings_inr)}
              subtext={`Saves ${formatNumber(
                result.elastic_vs_fixed_savings_pct
              )}% vs static ${result.fixed_peak_instances}-inst (${formatINR(
                result.fixed_monthly_compute_cost_inr
              )}/mo)`}
            />
            <KpiLedgerTile
              label="Over-Provisioning Waste"
              value={formatINR(result.elastic_overprovisioning_waste_inr)}
              subtext={`Fixed waste: ${formatINR(
                result.fixed_overprovisioning_waste_inr
              )}/mo unused RPS`}
            />
            <KpiLedgerTile
              label="SLA Breach & Headroom"
              value={`${result.sla_breach_hours} breach hr(s)`}
              subtext={
                result.sla_breach_hours > 0
                  ? `${formatNumber(result.total_unserved_rps)} unserved RPS during ${result.scale_up_delay_hours}h lag`
                  : `${result.headroom_spike_hours} spike hr(s) absorbed by 30% headroom`
              }
            />
          </div>

          {/* Fixed vs. Elastic Provisioning Comparison Card */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardEyebrow>Provisioning Strategy Comparison</CardEyebrow>
                  <CardTitle className="font-editorial text-xl font-normal">
                    Fixed Peak Fleet vs. Elastic Auto-Scaling (720 Hours / Month)
                  </CardTitle>
                </div>
                <Badge tone="forest">
                  {result.scale_events_count} Scale Transitions / Day · Mean Util{" "}
                  {formatNumber(result.average_utilization_pct)}%
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-3 font-tabular text-xs">
                <div className="rounded-[4px] border border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)] p-4">
                  <div className="font-sans text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-ink-tertiary)]">
                    Static Fixed On-Demand ({result.fixed_peak_instances} × {result.model_label})
                  </div>
                  <div className="mt-1.5 text-xl font-semibold text-[var(--cw-ink-primary)]">
                    {formatINR(result.fixed_monthly_compute_cost_inr)}
                    <span className="text-xs font-normal text-[var(--cw-ink-tertiary)]"> / mo</span>
                  </div>
                  <div className="mt-1 font-sans text-[var(--cw-ink-secondary)]">
                    {result.fixed_monthly_instance_hours_720h.toLocaleString("en-IN")} inst-hrs · Idle waste:{" "}
                    <span className="font-tabular font-medium text-[var(--cw-status-warn-fg)]">
                      {formatINR(result.fixed_overprovisioning_waste_inr)}
                    </span>
                  </div>
                </div>

                <div className="rounded-[4px] border border-[var(--cw-forest)] bg-[var(--cw-forest-tint)]/60 p-4">
                  <div className="font-sans text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-forest)]">
                    Elastic Auto-Scaled ({result.target_utilization_pct}% Target · {result.scale_up_delay_hours}h Lag)
                  </div>
                  <div className="mt-1.5 text-xl font-semibold text-[var(--cw-forest)]">
                    {formatINR(result.monthly_compute_cost_inr)}
                    <span className="text-xs font-normal"> / mo</span>
                  </div>
                  <div className="mt-1 font-sans text-[var(--cw-ink-primary)]">
                    {result.monthly_instance_hours_720h.toLocaleString("en-IN")} inst-hrs · Headroom/floor cost:{" "}
                    <span className="font-tabular font-medium">
                      {formatINR(result.elastic_overprovisioning_waste_inr)}
                    </span>
                  </div>
                </div>

                <div className="rounded-[4px] border border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)] p-4">
                  <div className="font-sans text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-ink-tertiary)]">
                    {result.model_code === "paas"
                      ? "Static PaaS Reference"
                      : "Static Reserved Fleet (40% Discount)"}
                  </div>
                  <div className="mt-1.5 text-xl font-semibold text-[var(--cw-ink-primary)]">
                    {formatINR(result.fixed_reserved_monthly_compute_cost_inr)}
                    <span className="text-xs font-normal text-[var(--cw-ink-tertiary)]"> / mo</span>
                  </div>
                  <div className="mt-1 font-sans text-[var(--cw-ink-secondary)]">
                    Zero cold-start lag across all 720 committed monthly hours
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Dual Charts */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardEyebrow>Throughput vs. Provisioned Ceiling</CardEyebrow>
                <CardTitle className="font-editorial text-xl font-normal">
                  Hourly Demand RPS vs. Raw &amp; 70% Target Capacity
                </CardTitle>
                <CardDescription>
                  When demand crosses the 70% target line, new instances begin provisioning and arrive after {result.scale_up_delay_hours} hour(s).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-76 w-full font-tabular text-xs">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={result.hourly_points}>
                      <CartesianGrid stroke="#D8D3C6" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="hour"
                        tickFormatter={(h) => `${String(h).padStart(2, "0")}h`}
                        tick={{ fill: "#4E5550", fontSize: 11 }}
                      />
                      <YAxis tick={{ fill: "#4E5550", fontSize: 11 }} unit=" RPS" />
                      <Tooltip
                        labelFormatter={(h) => formatHourLabel(Number(h))}
                        contentStyle={{
                          backgroundColor: "#FAF8F3",
                          borderColor: "#BBB4A3",
                          borderRadius: "4px",
                          fontSize: "12px",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Area
                        type="stepAfter"
                        dataKey="provisioned_capacity_rps"
                        name="Elastic Raw Capacity"
                        fill="#E3EAE6"
                        stroke="#263C32"
                        strokeWidth={1.8}
                      />
                      <Line
                        type="stepAfter"
                        dataKey="fixed_capacity_rps"
                        name="Fixed Peak Capacity"
                        stroke="#5E6560"
                        strokeDasharray="2 3"
                        strokeWidth={1.4}
                        dot={false}
                      />
                      <Line
                        type="stepAfter"
                        dataKey="target_capacity_rps"
                        name="Target Ceiling (70%)"
                        stroke="#8B693D"
                        strokeDasharray="4 4"
                        strokeWidth={1.8}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="demand_rps"
                        name="Traffic Demand (RPS)"
                        stroke="#994933"
                        strokeWidth={2.4}
                        dot={{ r: 2.5 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardEyebrow>Provisioning Lag Telemetry</CardEyebrow>
                <CardTitle className="font-editorial text-xl font-normal">
                  Active vs. Desired Instances
                </CardTitle>
                <CardDescription>
                  Illustrates the {result.scale_up_delay_hours}-hour provisioning offset during sudden upward surges.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-76 w-full font-tabular text-xs">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={result.hourly_points}>
                      <CartesianGrid stroke="#D8D3C6" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="hour"
                        tickFormatter={(h) => `${String(h).padStart(2, "0")}h`}
                        tick={{ fill: "#4E5550", fontSize: 11 }}
                      />
                      <YAxis allowDecimals={false} tick={{ fill: "#4E5550", fontSize: 11 }} />
                      <Tooltip
                        labelFormatter={(h) => formatHourLabel(Number(h))}
                        contentStyle={{
                          backgroundColor: "#FAF8F3",
                          borderColor: "#BBB4A3",
                          borderRadius: "4px",
                          fontSize: "12px",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Bar
                        dataKey="active_instances"
                        name="Active Instances"
                        fill="#263C32"
                        radius={[2, 2, 0, 0]}
                      />
                      <Line
                        type="stepAfter"
                        dataKey="desired_instances"
                        name="Desired Instances"
                        stroke="#8B693D"
                        strokeWidth={2}
                        dot={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 24-Hour Simulation Audit Table */}
          <Card>
            <CardHeader>
              <CardEyebrow>Hourly Simulation Ledger</CardEyebrow>
              <CardTitle className="font-editorial text-xl font-normal">
                24-Hour Provisioning, Utilization &amp; SLA Audit
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-[4px] border border-[var(--cw-border-subtle)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--cw-border-subtle)] bg-[var(--cw-inset)] text-[10px] font-semibold uppercase tracking-wider text-[var(--cw-ink-secondary)]">
                      <th className="px-3 py-2">Hour</th>
                      <th className="px-3 py-2 text-right">Demand</th>
                      <th className="px-3 py-2 text-right">Desired</th>
                      <th className="px-3 py-2 text-right">Active</th>
                      <th className="px-3 py-2 text-right">Pending (+1h)</th>
                      <th className="px-3 py-2 text-right">Raw Cap</th>
                      <th className="px-3 py-2 text-right">Utilization</th>
                      <th className="px-3 py-2 text-right">Hourly Cost</th>
                      <th className="px-3 py-2 text-center">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--cw-border-subtle)] font-tabular">
                    {result.hourly_points.map((pt) => (
                      <tr
                        key={pt.hour}
                        className={
                          pt.sla_breach
                            ? "bg-[var(--cw-status-err-bg)]/50"
                            : pt.headroom_absorbed_spike
                            ? "bg-[var(--cw-status-warn-bg)]/45"
                            : ""
                        }
                      >
                        <td className="px-3 py-2 font-medium">{formatHourLabel(pt.hour)}</td>
                        <td className="px-3 py-2 text-right">{pt.demand_rps} RPS</td>
                        <td className="px-3 py-2 text-right">{pt.desired_instances}</td>
                        <td className="px-3 py-2 text-right font-semibold">{pt.active_instances}</td>
                        <td className="px-3 py-2 text-right text-[var(--cw-ink-tertiary)]">
                          {pt.pending_scale_up_instances > 0
                            ? `+${pt.pending_scale_up_instances}`
                            : "—"}
                        </td>
                        <td className="px-3 py-2 text-right">{pt.provisioned_capacity_rps} RPS</td>
                        <td className="px-3 py-2 text-right">{pt.utilization_pct.toFixed(1)}%</td>
                        <td className="px-3 py-2 text-right">
                          {formatINR(pt.hourly_compute_cost_inr)}
                        </td>
                        <td className="px-3 py-2 text-center font-sans">
                          {pt.sla_breach ? (
                            <Badge tone="error">SLA Breach (−{pt.unserved_rps} RPS)</Badge>
                          ) : pt.headroom_absorbed_spike ? (
                            <Badge tone="warn">Headroom Buffer</Badge>
                          ) : (
                            <Badge tone="ok">Nominal</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
