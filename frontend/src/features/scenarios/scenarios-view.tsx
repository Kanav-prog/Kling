"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  GitCompareArrows,
  Pencil,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { ApiRequestError, cloudwiseApi } from "@/lib/api-client";
import { formatINR, formatNumber } from "@/lib/formatters";
import { encodePortableScenario } from "@/lib/presets";
import { getCreatorEditToken, removeCreatorEditToken } from "@/lib/scenario-tokens";
import { useStagedScenarios } from "@/hooks/use-scenario-shelf";
import type {
  EstimateResponse,
  ScenarioDetailResponse,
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
import { Input } from "@/components/ui/input";
import { PageMasthead } from "@/components/ui/masthead";
import { EmptyState, LoadingState } from "@/components/ui/state-panel";

interface ComparableEntry {
  key: string;
  cloudId?: string;
  title: string;
  origin: "PostgreSQL Cloud" | "Session Staging";
  shareUrl: string;
  estimate: EstimateResponse;
}

export function ScenariosView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sharedSlug = searchParams.get("share");
  const compareSlug = searchParams.get("compare");

  const { stagedItems, removeStaged } = useStagedScenarios();
  const [cloudScenarios, setCloudScenarios] = useState<ScenarioSummaryResponse[]>([]);
  const [cloudDetailsById, setCloudDetailsById] = useState<Record<string, ScenarioDetailResponse>>({});
  const [sharedDetail, setSharedDetail] = useState<ScenarioDetailResponse | null>(null);
  const [dbStatusMsg, setDbStatusMsg] = useState<string | null>(null);
  const [isDbConnected, setIsDbConnected] = useState<boolean>(false);
  const [isLoadingCloud, setIsLoadingCloud] = useState<boolean>(true);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Inline rename state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string>("");
  const [actionNotice, setActionNotice] = useState<{ tone: "ok" | "warn"; text: string } | null>(
    null
  );

  const loadCloudScenarios = useCallback(async () => {
    setIsLoadingCloud(true);
    setDbStatusMsg(null);
    try {
      const list = await cloudwiseApi.listScenarios();
      setCloudScenarios(list);
      setIsDbConnected(true);

      // Hydrate top 6 cloud scenarios so side-by-side comparison works out of the box on any browser
      const detailTargets = list.slice(0, 6);
      const details = await Promise.all(
        detailTargets.map((item) => cloudwiseApi.getScenario(item.id).catch(() => null))
      );
      const map: Record<string, ScenarioDetailResponse> = {};
      for (const d of details) {
        if (d) map[d.id] = d;
      }
      setCloudDetailsById(map);
    } catch (err) {
      setIsDbConnected(false);
      setDbStatusMsg(
        err instanceof ApiRequestError
          ? err.message
          : "Neon PostgreSQL is not yet configured."
      );
    } finally {
      setIsLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    void loadCloudScenarios();
  }, [loadCloudScenarios]);

  useEffect(() => {
    if (!sharedSlug) return;
    cloudwiseApi
      .getSharedScenario(sharedSlug)
      .then((detail) => {
        setSharedDetail(detail);
        setCloudDetailsById((prev) => ({ ...prev, [detail.id]: detail }));
        setSelectedKeys((prev) =>
          prev.includes(`cloud-${detail.id}`) ? prev : [`cloud-${detail.id}`, ...prev].slice(0, 4)
        );
      })
      .catch((err) => {
        setDbStatusMsg(
          err instanceof ApiRequestError
            ? err.message
            : `Unable to load shared scenario "${sharedSlug}".`
        );
      });
  }, [sharedSlug]);

  useEffect(() => {
    if (!compareSlug) return;
    cloudwiseApi
      .getComparisonSet(compareSlug)
      .then((comp) => {
        const nextMap: Record<string, ScenarioDetailResponse> = {};
        const keys: string[] = [];
        for (const sc of comp.scenarios) {
          nextMap[sc.id] = sc;
          keys.push(`cloud-${sc.id}`);
        }
        setCloudDetailsById((prev) => ({ ...prev, ...nextMap }));
        setSelectedKeys(keys);
        setActionNotice({
          tone: "ok",
          text: `Loaded shared comparison set "${comp.title}" (${comp.scenarios.length} scenarios).`,
        });
      })
      .catch((err) => {
        setActionNotice({
          tone: "warn",
          text:
            err instanceof ApiRequestError
              ? err.message
              : `Unable to load comparison set "${compareSlug}".`,
        });
      });
  }, [compareSlug]);

  // Build deduplicated comparison entries from PostgreSQL cloud scenarios + local session staging
  const seenCloudIds = new Set<string>();
  const cloudEntries: ComparableEntry[] = [];

  const allCloudDetails = [
    ...(sharedDetail ? [sharedDetail] : []),
    ...Object.values(cloudDetailsById),
  ];

  for (const detail of allCloudDetails) {
    if (seenCloudIds.has(detail.id)) continue;
    seenCloudIds.add(detail.id);
    cloudEntries.push({
      key: `cloud-${detail.id}`,
      cloudId: detail.id,
      title: detail.title,
      origin: "PostgreSQL Cloud",
      shareUrl:
        typeof window !== "undefined"
          ? `${window.location.origin}/scenarios?share=${detail.share_slug}`
          : `/scenarios?share=${detail.share_slug}`,
      estimate: detail.evaluation,
    });
  }

  const comparableEntries: ComparableEntry[] = [
    ...cloudEntries,
    ...stagedItems.map((item) => {
      const token = encodePortableScenario(item.title, item.estimate.workload);
      return {
        key: item.localId,
        title: item.title,
        origin: "Session Staging" as const,
        shareUrl:
          typeof window !== "undefined"
            ? `${window.location.origin}/architect?payload=${encodeURIComponent(token)}`
            : `/architect?payload=${encodeURIComponent(token)}`,
        estimate: item.estimate,
      };
    }),
  ];

  const activeSelection =
    selectedKeys.length > 0
      ? comparableEntries.filter((e) => selectedKeys.includes(e.key))
      : comparableEntries.slice(0, 3);

  const selectedCloudIds = activeSelection
    .map((e) => e.cloudId)
    .filter((id): id is string => Boolean(id));

  const toggleSelection = async (key: string, cloudScenarioId?: string) => {
    if (cloudScenarioId && !cloudDetailsById[cloudScenarioId]) {
      try {
        const fetched = await cloudwiseApi.getScenario(cloudScenarioId);
        setCloudDetailsById((prev) => ({ ...prev, [cloudScenarioId]: fetched }));
      } catch {
        // Ignore fetch error
      }
    }
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key].slice(-4)
    );
  };

  const handleRenameSave = async (id: string) => {
    if (editingTitle.trim().length < 2) return;
    const editToken = getCreatorEditToken(id);
    if (!editToken) {
      setActionNotice({
        tone: "warn",
        text: "Read-only scenario: only the creator browser holds the edit token for this scenario.",
      });
      return;
    }
    try {
      const updated = await cloudwiseApi.updateScenario(
        id,
        { title: editingTitle.trim() },
        editToken
      );
      setCloudDetailsById((prev) => ({ ...prev, [id]: updated }));
      setEditingId(null);
      await loadCloudScenarios();
      setActionNotice({ tone: "ok", text: `Updated scenario title to "${updated.title}".` });
    } catch (err) {
      setActionNotice({
        tone: "warn",
        text: err instanceof ApiRequestError ? err.message : "Failed to update scenario.",
      });
    }
  };

  const handleSaveCloudComparisonLink = async () => {
    if (selectedCloudIds.length < 2) return;
    try {
      const created = await cloudwiseApi.createComparisonSet({
        title: `Comparison (${selectedCloudIds.length} Scenarios)`,
        scenario_ids: selectedCloudIds,
      });
      const url = `${window.location.origin}/scenarios?compare=${created.share_slug}`;
      await navigator.clipboard.writeText(url);
      setActionNotice({
        tone: "ok",
        text: `Saved comparison set "${created.share_slug}" to Neon PostgreSQL and copied shareable URL to clipboard.`,
      });
    } catch (err) {
      setActionNotice({
        tone: "warn",
        text: err instanceof ApiRequestError ? err.message : "Could not save comparison set.",
      });
    }
  };

  const copyShareLink = async (key: string, url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  const exportComparisonMarkdown = () => {
    if (activeSelection.length === 0) return;
    const lines: string[] = [
      "# CLOUDWISE — Scenario Comparison Report",
      `Generated: ${new Date().toISOString()}`,
      "",
      "| Metric | " + activeSelection.map((s) => s.title).join(" | ") + " |",
      "| --- | " + activeSelection.map(() => "---").join(" | ") + " |",
      "| Active Users | " +
        activeSelection.map((s) => s.estimate.workload.users.toLocaleString("en-IN")).join(" | ") +
        " |",
      "| Peak RPS | " +
        activeSelection.map((s) => `${s.estimate.workload_metrics.peak_rps} RPS`).join(" | ") +
        " |",
      "| Recommended Service | " +
        activeSelection
          .map((s) => s.estimate.recommendation.recommended_service_model)
          .join(" | ") +
        " |",
      "| Deployment Model | " +
        activeSelection
          .map((s) => s.estimate.recommendation.recommended_deployment_model)
          .join(" | ") +
        " |",
      "| Optimal Monthly Cost | " +
        activeSelection
          .map((s) => formatINR(s.estimate.recommendation.estimated_monthly_cost_inr))
          .join(" | ") +
        " |",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "cloudwise-scenario-comparison.md";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <PageMasthead
        eyebrow="Module 05 · Scenario Studio"
        title="Saved Scenarios, Shareable URLs & Side-by-Side Comparison"
        description="Persist architecture evaluations in Neon PostgreSQL, update saved scenarios, share deterministic scenario & comparison URLs, and compare cost trade-offs side by side."
        actions={
          <>
            <Button variant="outline" size="md" onClick={() => void loadCloudScenarios()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Sync Cloud DB
            </Button>
            {selectedCloudIds.length >= 2 && (
              <Button
                variant="primary"
                size="md"
                onClick={() => void handleSaveCloudComparisonLink()}
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
                Save Cloud Comparison URL
              </Button>
            )}
            <Button
              variant="secondary"
              size="md"
              disabled={activeSelection.length === 0}
              onClick={exportComparisonMarkdown}
            >
              <Download className="h-3.5 w-3.5" />
              Export Markdown Report
            </Button>
          </>
        }
      />

      {actionNotice && (
        <div
          className={`rounded-[6px] border px-4 py-3 text-xs ${
            actionNotice.tone === "ok"
              ? "border-[var(--cw-status-ok-border)] bg-[var(--cw-status-ok-bg)] text-[var(--cw-status-ok-fg)]"
              : "border-[var(--cw-status-warn-border)] bg-[var(--cw-status-warn-bg)] text-[var(--cw-status-warn-fg)]"
          }`}
        >
          {actionNotice.text}
        </div>
      )}

      {/* Honest PostgreSQL Connectivity Status */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-[6px] border px-4 py-3 text-xs ${
          isDbConnected
            ? "border-[var(--cw-status-ok-border)] bg-[var(--cw-status-ok-bg)] text-[var(--cw-status-ok-fg)]"
            : "border-[var(--cw-status-warn-border)] bg-[var(--cw-status-warn-bg)] text-[var(--cw-status-warn-fg)]"
        }`}
      >
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 shrink-0" />
          <span>
            {isDbConnected
              ? `Connected to Neon PostgreSQL (${cloudScenarios.length} cloud-saved scenario(s)).`
              : `${dbStatusMsg ?? "DATABASE_URL not configured."} Cloud DB persistence activates automatically once DATABASE_URL is configured and Alembic migrations are applied.`}
          </span>
        </div>
        <Badge tone={isDbConnected ? "ok" : "warn"}>
          {isDbConnected ? "PostgreSQL Active" : "No Mock DB · Honest Status"}
        </Badge>
      </div>

      {isLoadingCloud ? (
        <LoadingState title="Loading saved scenarios from Neon PostgreSQL" />
      ) : null}

      {/* Cloud-Saved Scenarios Table */}
      {isDbConnected && cloudScenarios.length > 0 && (
        <Card>
          <CardHeader>
            <CardEyebrow>Neon PostgreSQL Ledger</CardEyebrow>
            <CardTitle className="font-editorial text-xl font-normal">
              Cloud-Persisted Scenarios
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-[4px] border border-[var(--cw-border-subtle)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--cw-border-subtle)] bg-[var(--cw-inset)] text-[10px] font-semibold uppercase tracking-wider text-[var(--cw-ink-secondary)]">
                    <th className="px-3 py-2.5">Scenario Title</th>
                    <th className="px-3 py-2.5">Share Slug</th>
                    <th className="px-3 py-2.5">Recommendation</th>
                    <th className="px-3 py-2.5 text-right">Monthly Cost</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--cw-border-subtle)] font-tabular">
                  {cloudScenarios.map((sc) => {
                    const slugUrl =
                      typeof window !== "undefined"
                        ? `${window.location.origin}/scenarios?share=${sc.share_slug}`
                        : `/scenarios?share=${sc.share_slug}`;
                    const cloudKey = `cloud-${sc.id}`;
                    const isComparing = activeSelection.some((s) => s.key === cloudKey);
                    const creatorToken = getCreatorEditToken(sc.id);
                    const isOwner = Boolean(creatorToken);

                    return (
                      <tr key={sc.id}>
                        <td className="px-3 py-2.5 font-sans font-semibold">
                          {editingId === sc.id && isOwner ? (
                            <div className="flex items-center gap-1.5">
                              <Input
                                value={editingTitle}
                                onChange={(e) => setEditingTitle(e.target.value)}
                                className="h-7 text-xs"
                              />
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => void handleRenameSave(sc.id)}
                              >
                                <Check className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setEditingId(null)}
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span>{sc.title}</span>
                              {isOwner ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(sc.id);
                                    setEditingTitle(sc.title);
                                  }}
                                  className="text-[var(--cw-ink-tertiary)] hover:text-[var(--cw-forest)] cursor-pointer"
                                  aria-label={`Rename ${sc.title}`}
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                              ) : (
                                <Badge tone="neutral">Read-Only</Badge>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">{sc.share_slug}</td>
                        <td className="px-3 py-2.5 font-sans">
                          {sc.recommended_service_model} · {sc.recommended_deployment_model}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold">
                          {formatINR(sc.optimal_monthly_cost_inr)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-sans">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant={isComparing ? "primary" : "outline"}
                              size="sm"
                              onClick={() => void toggleSelection(cloudKey, sc.id)}
                            >
                              {isComparing ? "Comparing" : "Compare"}
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => void copyShareLink(sc.id, slugUrl)}
                            >
                              {copiedKey === sc.id ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              Share URL
                            </Button>
                            {isOwner && creatorToken && (
                              <Button
                                variant="danger"
                                size="sm"
                                aria-label={`Delete ${sc.title}`}
                                onClick={async () => {
                                  try {
                                    await cloudwiseApi.deleteScenario(sc.id, creatorToken);
                                    removeCreatorEditToken(sc.id);
                                    setCloudDetailsById((prev) => {
                                      const copy = { ...prev };
                                      delete copy[sc.id];
                                      return copy;
                                    });
                                    await loadCloudScenarios();
                                  } catch (err) {
                                    setActionNotice({
                                      tone: "warn",
                                      text:
                                        err instanceof ApiRequestError
                                          ? err.message
                                          : "Failed to delete scenario.",
                                    });
                                  }
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Side-by-Side Scenario Comparison Matrix */}
      {!isLoadingCloud && comparableEntries.length === 0 ? (
        <EmptyState
          title="No Scenarios Saved or Staged Yet"
          description="Evaluate a workload in Cloud Architect or RepoLens and click 'Save to Cloud DB' or 'Stage for Comparison' to populate side-by-side comparisons and shareable URLs."
          actionLabel="Open Cloud Architect"
          onAction={() => router.push("/architect")}
        />
      ) : comparableEntries.length > 0 ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardEyebrow>Scenario Shelf ({comparableEntries.length})</CardEyebrow>
              <CardTitle className="font-editorial text-xl font-normal">
                Select Up to 4 Scenarios for Side-by-Side Comparison
              </CardTitle>
              <CardDescription>
                Supports both Neon PostgreSQL cloud scenarios and session-staged scenarios with deterministic share URLs.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {comparableEntries.map((entry) => {
                const isSelected = activeSelection.some((s) => s.key === entry.key);
                return (
                  <div
                    key={entry.key}
                    className={`flex flex-col justify-between rounded-[4px] border p-3.5 text-xs ${
                      isSelected
                        ? "border-[var(--cw-forest)] bg-[var(--cw-forest-tint)]/55"
                        : "border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)]"
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone="forest">{entry.origin}</Badge>
                        <button
                          type="button"
                          onClick={() => void toggleSelection(entry.key, entry.cloudId)}
                          className="text-[11px] font-semibold text-[var(--cw-forest)] underline cursor-pointer"
                        >
                          {isSelected ? "Selected" : "Compare"}
                        </button>
                      </div>
                      <h4 className="text-sm font-semibold text-[var(--cw-ink-primary)]">
                        {entry.title}
                      </h4>
                      <p className="font-tabular text-[var(--cw-ink-secondary)]">
                        {entry.estimate.recommendation.recommended_service_model} ·{" "}
                        <strong>
                          {formatINR(entry.estimate.recommendation.estimated_monthly_cost_inr)}
                        </strong>
                        /mo
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-[var(--cw-border-subtle)] pt-2.5">
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void copyShareLink(entry.key, entry.shareUrl)}
                        >
                          {copiedKey === entry.key ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          {copiedKey === entry.key ? "Copied" : "Copy URL"}
                        </Button>
                        <Button asChild variant="ghost" size="sm">
                          <Link href={entry.shareUrl}>
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </Button>
                      </div>
                      {entry.origin === "Session Staging" && (
                        <button
                          type="button"
                          onClick={() => removeStaged(entry.key)}
                          className="text-[var(--cw-status-err-fg)] hover:opacity-80 cursor-pointer"
                          aria-label="Remove staged scenario"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardEyebrow>Side-by-Side Matrix</CardEyebrow>
              <CardTitle className="font-editorial text-xl font-normal">
                Architectural &amp; Monthly Cost Comparison
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-[4px] border border-[var(--cw-border-subtle)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--cw-border-subtle)] bg-[var(--cw-inset)] text-[11px] font-semibold text-[var(--cw-ink-primary)]">
                      <th className="px-4 py-3">Dimension</th>
                      {activeSelection.map((item) => (
                        <th key={item.key} className="px-4 py-3">
                          {item.title}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--cw-border-subtle)] font-tabular">
                    <tr>
                      <td className="px-4 py-2.5 font-sans font-medium text-[var(--cw-ink-secondary)]">
                        Active Users
                      </td>
                      {activeSelection.map((s) => (
                        <td key={s.key} className="px-4 py-2.5">
                          {s.estimate.workload.users.toLocaleString("en-IN")}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-sans font-medium text-[var(--cw-ink-secondary)]">
                        Peak / Avg RPS
                      </td>
                      {activeSelection.map((s) => (
                        <td key={s.key} className="px-4 py-2.5">
                          {formatNumber(s.estimate.workload_metrics.peak_rps)} /{" "}
                          {formatNumber(s.estimate.workload_metrics.average_rps)} RPS
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-sans font-medium text-[var(--cw-ink-secondary)]">
                        Storage / Egress
                      </td>
                      {activeSelection.map((s) => (
                        <td key={s.key} className="px-4 py-2.5">
                          {s.estimate.workload.storage_gb} GB / {s.estimate.workload.data_out_gb} GB
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-sans font-medium text-[var(--cw-ink-secondary)]">
                        Recommended Service
                      </td>
                      {activeSelection.map((s) => (
                        <td key={s.key} className="px-4 py-2.5 font-sans font-semibold text-[var(--cw-forest)]">
                          {s.estimate.recommendation.recommended_service_model}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-sans font-medium text-[var(--cw-ink-secondary)]">
                        Deployment Topology
                      </td>
                      {activeSelection.map((s) => (
                        <td key={s.key} className="px-4 py-2.5 font-sans">
                          {s.estimate.recommendation.recommended_deployment_model}
                        </td>
                      ))}
                    </tr>
                    <tr className="bg-[var(--cw-forest-tint)]/50">
                      <td className="px-4 py-2.5 font-sans font-semibold text-[var(--cw-ink-primary)]">
                        Optimal Monthly Cost
                      </td>
                      {activeSelection.map((s) => (
                        <td key={s.key} className="px-4 py-2.5 text-sm font-semibold text-[var(--cw-forest)]">
                          {formatINR(s.estimate.recommendation.estimated_monthly_cost_inr)}
                        </td>
                      ))}
                    </tr>
                    {(["on_demand_iaas", "reserved_iaas", "paas", "saas", "on_premise"] as const).map(
                      (mKey) => (
                        <tr key={mKey}>
                          <td className="px-4 py-2 font-sans text-[var(--cw-ink-tertiary)]">
                            ↳ {mKey.replace(/_/g, " ").toUpperCase()}
                          </td>
                          {activeSelection.map((s) => {
                            const found = s.estimate.cost_comparison.find(
                              (c) => c.model_key === mKey
                            );
                            return (
                              <td key={s.key} className="px-4 py-2">
                                {found ? formatINR(found.total_monthly_cost_inr) : "—"}
                              </td>
                            );
                          })}
                        </tr>
                      )
                    )}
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
