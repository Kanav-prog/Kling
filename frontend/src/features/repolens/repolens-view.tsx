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
            dependencies: { next: "15.2.1", react: "19.0.0", pg: "^8.13.0" },
          },
          null,
          2
        ),
      },
      {
        path: "backend/requirements.txt",
        content: "fastapi==0.115.11\nuvicorn==0.34.0\nsqlalchemy==2.0.38\npsycopg[binary]==3.2.6\nredis==5.2.1\n",
      },
      {
        path: "Dockerfile",
        content: "FROM python:3.12-slim\nWORKDIR /app\nCOPY backend/requirements.txt .\nRUN pip install -r requirements.txt\n",
      },
    ],
  },
  {
    label: "GPU ML Inference Service (OS Control)",
    files: [
      {
        path: "requirements.txt",
        content: "fastapi==0.115.0\ntorch==2.5.1\nfaiss-gpu==1.7.2\nsqlalchemy==2.0.38\n",
      },
      {
        path: "Dockerfile",
        content: "FROM nvidia/cuda:12.4.1-runtime-ubuntu22.04\nRUN apt-get update && apt-get install -y ffmpeg\n",
      },
    ],
  },
];

export function RepoLensView() {
  const { stageScenario } = useStagedScenarios();
  const [mode, setMode] = useState<"manifest" | "github">("manifest");
  const [githubUrl, setGithubUrl] = useState("https://github.com/tiangolo/full-stack-fastapi-template");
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
        description="Inspect public GitHub repositories or pasted project manifests (`package.json`, `requirements.txt`, `Dockerfile`, `docker-compose.yml`) safely as untrusted static text to detect stack topology and synthesize ABES Cloud cost architecture."
        actions={
          <Badge tone="forest">
            <Lock className="h-3 w-3" />
            Untrusted Input Sandbox · Never Executes Code
          </Badge>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardEyebrow>Repository Source</CardEyebrow>
              <div className="inline-flex rounded-[4px] border border-[var(--cw-border-subtle)] bg-[var(--cw-inset)] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setMode("manifest")}
                  className={`rounded-[3px] px-3 py-1 font-medium cursor-pointer ${
                    mode === "manifest"
                      ? "bg-[var(--cw-forest)] text-[var(--cw-ink-on-forest)]"
                      : "text-[var(--cw-ink-secondary)]"
                  }`}
                >
                  Direct Manifests
                </button>
                <button
                  type="button"
                  onClick={() => setMode("github")}
                  className={`rounded-[3px] px-3 py-1 font-medium cursor-pointer ${
                    mode === "github"
                      ? "bg-[var(--cw-forest)] text-[var(--cw-ink-on-forest)]"
                      : "text-[var(--cw-ink-secondary)]"
                  }`}
                >
                  Public GitHub URL
                </button>
              </div>
            </div>
            <CardTitle className="font-editorial text-xl font-normal">
              {mode === "github"
                ? "Inspect Public GitHub Repository Tree"
                : "Static Manifest Blueprint Inspector"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {mode === "github" ? (
              <div className="space-y-2">
                <label className="text-xs font-medium text-[var(--cw-ink-secondary)]">
                  GitHub URL (`https://github.com/owner/repo`)
                </label>
                <Input
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/owner/repository"
                />
                <p className="text-[11px] text-[var(--cw-ink-tertiary)]">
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
                      className="rounded-[3px] border border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--cw-ink-secondary)] hover:border-[var(--cw-forest)] hover:text-[var(--cw-forest)] cursor-pointer"
                    >
                      Load Sample: {bp.label}
                    </button>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--cw-ink-secondary)]">
                    Primary Manifest File Path
                  </label>
                  <Input
                    value={manifestPath}
                    onChange={(e) => setManifestPath(e.target.value)}
                    placeholder="package.json or requirements.txt"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--cw-ink-secondary)]">
                    Manifest Content (Max 64 KB, Static Text Only)
                  </label>
                  <textarea
                    rows={6}
                    value={manifestContent}
                    onChange={(e) => setManifestContent(e.target.value)}
                    className="w-full rounded-[4px] border border-[var(--cw-border-strong)] bg-[var(--cw-paper)] p-3 font-mono text-xs text-[var(--cw-ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cw-forest)]"
                  />
                </div>
                {extraFiles.length > 0 && (
                  <div className="text-[11px] text-[var(--cw-ink-tertiary)]">
                    Companion manifests included:{" "}
                    {extraFiles.map((f) => f.path).join(", ")}{" "}
                    <button
                      type="button"
                      onClick={() => setExtraFiles([])}
                      className="ml-2 underline hover:text-[var(--cw-ink-primary)] cursor-pointer"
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
            <CardTitle className="font-editorial text-xl font-normal">
              Deployment Sizing Envelope
            </CardTitle>
            <CardDescription>
              Combined with inferred stack &amp; OS requirements to synthesize a deterministic cost estimate.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--cw-ink-secondary)]">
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
                <label className="text-xs font-medium text-[var(--cw-ink-secondary)]">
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
        <div className="rounded-[6px] border border-[var(--cw-status-ok-border)] bg-[var(--cw-status-ok-bg)] px-4 py-3 text-xs text-[var(--cw-status-ok-fg)]">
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
              label="Recommended Model"
              value={result.synthesized_estimate.recommendation.recommended_service_model}
              subtext={result.synthesized_estimate.recommendation.recommended_deployment_model}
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
                <div className="flex items-center justify-between">
                  <CardEyebrow>Detected Stack Bill of Materials</CardEyebrow>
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
                <CardTitle className="font-editorial text-xl font-normal">
                  Frameworks, Persistence &amp; Runtime Signals
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {result.detected_components.length === 0 ? (
                  <p className="text-xs text-[var(--cw-ink-secondary)]">
                    No specific third-party frameworks detected in provided manifest snippet; treated as generic HTTP service.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {result.detected_components.map((comp, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-[4px] border border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)] px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-[var(--cw-ink-primary)]">
                            {comp.name}
                          </div>
                          <div className="text-[10px] text-[var(--cw-ink-tertiary)]">
                            Source: {comp.evidence_source}
                          </div>
                        </div>
                        <Badge tone="forest">{comp.category}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader>
                <CardEyebrow>Deployment Readiness Advisory</CardEyebrow>
                <CardTitle className="font-editorial text-xl font-normal">
                  Architecture &amp; Migration Guidance
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs text-[var(--cw-ink-secondary)]">
                {result.os_control_reasons.map((reason, idx) => (
                  <div
                    key={`os-${idx}`}
                    className="rounded-[4px] border border-[var(--cw-status-warn-border)] bg-[var(--cw-status-warn-bg)] px-3 py-2 text-[var(--cw-status-warn-fg)]"
                  >
                    {reason}
                  </div>
                ))}
                {result.deployment_readiness_notes.map((note, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 rounded-[4px] border border-[var(--cw-border-subtle)] bg-[var(--cw-canvas)] px-3 py-2.5 text-[var(--cw-ink-primary)]"
                  >
                    <FolderGit2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--cw-forest)]" />
                    <span>{note}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}
