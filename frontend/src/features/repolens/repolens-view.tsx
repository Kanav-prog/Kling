"use client";

import { useState } from "react";
import { BookmarkPlus, FolderGit2, Lock, Play } from "lucide-react";
import { ApiRequestError, cloudwiseApi } from "@/lib/api-client";
import { formatINR } from "@/lib/formatters";
import { useStagedScenarios } from "@/hooks/use-scenario-shelf";
import type { ManifestFileInput, RepoLensResponse } from "@/types/api";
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

const SAMPLE_BLUEPRINTS: {
  label: string;
  files: ManifestFileInput[];
}[] = [
  {
    label: "Next.js + FastAPI + PostgreSQL Monorepo",
    files: [
      {
        path: "frontend/package.json",
        content: JSON.stringify(
          {
            name: "web-portal",
            dependencies: { next: "15.5.31", react: "19.0.0", pg: "^8.13.0" },
          },
          null,
          2
        ),
      },
      {
        path: "backend/requirements.txt",
        content:
          "fastapi==0.115.11\nuvicorn==0.34.0\nsqlalchemy==2.0.38\npsycopg[binary]==3.2.6\nredis==5.2.1\n",
      },
      {
        path: "Dockerfile",
        content:
          "FROM python:3.12-slim\nWORKDIR /app\nCOPY backend/requirements.txt .\nRUN pip install -r requirements.txt\n",
      },
    ],
  },
  {
    label: "GPU ML Inference Service (OS Control)",
    files: [
      {
        path: "requirements.txt",
        content:
          "fastapi==0.115.0\ntorch==2.5.1\nfaiss-gpu==1.7.2\nsqlalchemy==2.0.38\n",
      },
      {
        path: "Dockerfile",
        content:
          "FROM nvidia/cuda:12.4.1-runtime-ubuntu22.04\nRUN apt-get update && apt-get install -y ffmpeg\n",
      },
    ],
  },
];

export function RepoLensView() {
  const { stageScenario } = useStagedScenarios();
  const [mode, setMode] = useState<"manifest" | "github">("manifest");
  const [githubUrl, setGithubUrl] = useState("https://github.com/pallets/click");
  const [manifestPath, setManifestPath] = useState(SAMPLE_BLUEPRINTS[0].files[1].path);
  const [manifestContent, setManifestContent] = useState(SAMPLE_BLUEPRINTS[0].files[1].content);
  const [extraFiles, setExtraFiles] = useState<ManifestFileInput[]>([
    SAMPLE_BLUEPRINTS[0].files[0],
    SAMPLE_BLUEPRINTS[0].files[2],
  ]);

  const [expectedUsers, setExpectedUsers] = useState(450);
  const [expectedPeakRps, setExpectedPeakRps] = useState(190);
  const [requiresCampusData, setRequiresCampusData] = useState(false);

  const [result, setResult] = useState<RepoLensResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stagedMsg, setStagedMsg] = useState<string | null>(null);

  const runAnalysis = async () => {
    setIsLoading(true);
    setError(null);
    setStagedMsg(null);
    try {
      const payload =
        mode === "github"
          ? {
              github_url: githubUrl,
              expected_users: expectedUsers,
              expected_peak_rps: expectedPeakRps,
              requires_campus_data: requiresCampusData,
            }
          : {
              manifest_files: [
                { path: manifestPath, content: manifestContent },
                ...extraFiles,
              ],
              expected_users: expectedUsers,
              expected_peak_rps: expectedPeakRps,
              requires_campus_data: requiresCampusData,
            };
      const res = await cloudwiseApi.analyzeRepoLens(payload);
      setResult(res);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Repository inspection failed.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageMasthead
        eyebrow="Module 03 · RepoLens"
        title="Zero-Execution Repository & Manifest Analyzer"
        description="Inspect public GitHub repositories or pasted project manifests (`package.json`, `requirements.txt`, `Dockerfile`, `docker-compose.yml`) safely as untrusted static text to detect stack topology and synthesize hosting costs."
        actions={
          <Badge tone="orange">
            <Lock className="h-3 w-3" />
            Untrusted Input Sandbox · Never Executes Code
          </Badge>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardEyebrow>Repository Source</CardEyebrow>
              <div className="inline-flex rounded-full border border-[#27272A] bg-[#16161B] p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setMode("manifest")}
                  className={`rounded-full px-3.5 py-1 font-medium transition-colors cursor-pointer ${
                    mode === "manifest"
                      ? "bg-[#E56B35] text-white"
                      : "text-[#92929A] hover:text-[#F5F5F5]"
                  }`}
                >
                  Direct Manifests
                </button>
                <button
                  type="button"
                  onClick={() => setMode("github")}
                  className={`rounded-full px-3.5 py-1 font-medium transition-colors cursor-pointer ${
                    mode === "github"
                      ? "bg-[#E56B35] text-white"
                      : "text-[#92929A] hover:text-[#F5F5F5]"
                  }`}
                >
                  Public GitHub URL
                </button>
              </div>
            </div>
            <CardTitle>
              {mode === "github"
                ? "Inspect Public GitHub Repository Tree"
                : "Static Manifest Blueprint Inspector"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {mode === "github" ? (
              <div className="space-y-2">
                <label className="text-xs font-medium text-[#C4C4CC]">
                  GitHub URL (`https://github.com/owner/repo`)
                </label>
                <Input
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/owner/repository"
                />
                <p className="text-[11px] leading-relaxed text-[#92929A]">
                  RepoLens enforces strict `github.com` host validation, 64 KB per-file caps, max 12 manifest blobs, and credential redaction.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_BLUEPRINTS.map((bp) => (
                    <button
                      key={bp.label}
                      type="button"
                      onClick={() => {
                        setManifestPath(bp.files[0].path);
                        setManifestContent(bp.files[0].content);
                        setExtraFiles(bp.files.slice(1));
                      }}
                      className="rounded-full border border-[#27272A] bg-[#16161B] px-3 py-1 text-[11px] font-medium text-[#C4C4CC] transition-colors hover:border-[#E56B35]/60 hover:text-[#F5F5F5] cursor-pointer"
                    >
                      Load Sample: {bp.label}
                    </button>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#C4C4CC]">
                    Primary Manifest File Path
                  </label>
                  <Input
                    value={manifestPath}
                    onChange={(e) => setManifestPath(e.target.value)}
                    placeholder="package.json or requirements.txt"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#C4C4CC]">
                    Manifest Content (Max 64 KB, Static Text Only)
                  </label>
                  <div className="overflow-hidden rounded-[12px] border border-[#27272A] bg-[#0B0B0E]">
                    <div className="flex items-center gap-1.5 border-b border-[#1E1E24] bg-[#131317] px-3 py-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-red-500/75" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-500/75" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/75" />
                      <span className="ml-2 font-mono text-[10px] text-[#92929A]">
                        {manifestPath || "manifest"}
                      </span>
                    </div>
                    <textarea
                      rows={6}
                      value={manifestContent}
                      onChange={(e) => setManifestContent(e.target.value)}
                      className="w-full bg-transparent p-3.5 font-mono text-xs text-[#F5F5F5] focus:outline-none"
                    />
                  </div>
                </div>
                {extraFiles.length > 0 && (
                  <div className="text-[11px] text-[#92929A]">
                    Companion manifests included:{" "}
                    <span className="text-[#C4C4CC]">
                      {extraFiles.map((f) => f.path).join(", ")}
                    </span>{" "}
                    <button
                      type="button"
                      onClick={() => setExtraFiles([])}
                      className="ml-2 text-[#E56B35] underline hover:text-[#F07A45] cursor-pointer"
                    >
                      Clear companions
                    </button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardEyebrow>Target Traffic &amp; Policy Context</CardEyebrow>
            <CardTitle>Deployment Sizing Envelope</CardTitle>
            <CardDescription>
              Combined with inferred stack &amp; OS requirements to synthesize a deterministic hosting estimate.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#C4C4CC]">
                  Expected Active Users
                </label>
                <Input
                  type="number"
                  min={1}
                  className="font-tabular"
                  value={expectedUsers}
                  onChange={(e) => setExpectedUsers(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#C4C4CC]">
                  Expected Peak RPS
                </label>
                <Input
                  type="number"
                  min={1}
                  className="font-tabular"
                  value={expectedPeakRps}
                  onChange={(e) => setExpectedPeakRps(Math.max(1, Number(e.target.value) || 10))}
                />
              </div>
            </div>

            <ToggleCheck
              checked={requiresCampusData}
              onChange={setRequiresCampusData}
              label="Campus Data Residency Required"
              hint="Keep primary relational database on institutional campus hardware"
            />

            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => void runAnalysis()}
            >
              <Play className="h-3.5 w-3.5" />
              Inspect Stack &amp; Synthesize Architecture
            </Button>
          </CardContent>
        </Card>
      </div>

      {stagedMsg && (
        <div className="rounded-[12px] border border-[var(--kl-ok-border)] bg-[var(--kl-ok-bg)] px-4 py-3 text-xs text-[var(--kl-ok-fg)]">
          {stagedMsg}
        </div>
      )}

      {isLoading ? (
        <LoadingState title="Parsing static manifests and computing deployment architecture" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void runAnalysis()} />
      ) : result ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiLedgerTile
              label="Detected Topology"
              value={result.architecture_pattern}
              subtext={`Primary Runtime: ${result.primary_runtime}`}
              highlight
            />
            <KpiLedgerTile
              label="Recommended Hosting"
              value={result.synthesized_estimate.recommendation.recommended_service_model}
              subtext={result.synthesized_estimate.recommendation.recommended_deployment_model}
              accent="blue"
            />
            <KpiLedgerTile
              label="Synthesized Monthly Cost"
              value={formatINR(result.synthesized_estimate.recommendation.estimated_monthly_cost_inr)}
              subtext={`${result.files_inspected.length} manifest file(s) inspected`}
            />
            <KpiLedgerTile
              label="OS Control Inference"
              value={result.inferred_os_control_required ? "Required" : "Not Required"}
              subtext={
                result.inferred_os_control_required
                  ? "Privileged/GPU dependencies detected"
                  : "Eligible for Managed PaaS & SaaS"
              }
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-6">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardEyebrow>Detected Technology Stack</CardEyebrow>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      stageScenario(
                        `RepoLens: ${result.repository_identifier}`,
                        result.synthesized_estimate
                      );
                      setStagedMsg(
                        `Staged "${result.repository_identifier}" into Scenario Studio for comparison.`
                      );
                    }}
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    Stage in Scenario Studio
                  </Button>
                </div>
                <CardTitle>Frameworks, Persistence &amp; Runtime Signals</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {result.detected_components.length === 0 ? (
                  <p className="text-xs text-[#92929A]">
                    No specific third-party frameworks detected in provided manifest snippet; treated as generic HTTP service.
                  </p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {result.detected_components.map((comp, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-[10px] border border-[#27272A] bg-[#141418] px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-[#F5F5F5]">
                            {comp.name}
                          </div>
                          <div className="text-[10px] text-[#92929A]">
                            Source: {comp.evidence_source}
                          </div>
                        </div>
                        <Badge tone="blue">{comp.category}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader>
                <CardEyebrow>Deployment Readiness</CardEyebrow>
                <CardTitle>Architecture &amp; Migration Guidance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {result.os_control_reasons.map((reason, idx) => (
                  <div
                    key={`os-${idx}`}
                    className="rounded-[10px] border border-[var(--kl-warn-border)] bg-[var(--kl-warn-bg)] px-3.5 py-2.5 text-[var(--kl-warn-fg)]"
                  >
                    {reason}
                  </div>
                ))}
                {result.deployment_readiness_notes.map((note, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 rounded-[10px] border border-[#27272A] bg-[#141418] px-3.5 py-2.5 text-[#C4C4CC]"
                  >
                    <FolderGit2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E56B35]" />
                    <span>{note}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Estimated Hosting Costs Across All 5 Models */}
          <Card>
            <CardHeader>
              <CardEyebrow>Estimated Hosting Costs</CardEyebrow>
              <CardTitle>Synthesized 5-Model Monthly Cost Schedule</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 font-tabular text-xs">
                {result.synthesized_estimate.cost_comparison.map((c) => {
                  const isRec =
                    c.model_key ===
                    result.synthesized_estimate.recommendation.recommended_service_key;
                  return (
                    <div
                      key={c.model_key}
                      className={`rounded-[12px] border p-3.5 ${
                        isRec
                          ? "border-[#E56B35]/55 bg-[#E56B35]/10"
                          : "border-[#27272A] bg-[#141418]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 font-sans">
                        <span className="font-semibold text-[#F5F5F5]">{c.model_label}</span>
                        {isRec && <Badge tone="orangeSolid">Best</Badge>}
                      </div>
                      <div className="mt-2 text-lg font-semibold text-[#F5F5F5]">
                        {formatINR(c.total_monthly_cost_inr)}
                      </div>
                      <div className="mt-1 font-sans text-[11px] text-[#92929A]">
                        {c.selected_tier}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
