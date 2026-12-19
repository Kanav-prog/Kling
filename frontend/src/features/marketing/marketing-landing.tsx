"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Compass,
  Cpu,
  Database,
  FolderGit2,
  GitCompareArrows,
  Layers,
  Lock,
  Menu,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  X,
  Zap,
} from "lucide-react";
import { KlingLogo } from "@/components/brand/kling-logo";
import { Button } from "@/components/ui/button";

const NAV_LINKS = [
  { href: "#home", label: "Home", active: true },
  { href: "#platform", label: "Platform" },
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
];

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Model workloads or inspect repositories",
    body: "Specify active users, 24-hour diurnal RPS curves, storage, egress, OS control, and data residency — or point RepoLens at static manifests with zero code execution.",
  },
  {
    num: "02",
    title: "Simulate scaling & compare five cloud models",
    body: "Deterministic Decimal engines run hour-by-hour 720h auto-scaling with 70% utilization targets and 1-hour cold scale-up lag across IaaS, Reserved, PaaS, SaaS, and On-Premise.",
  },
  {
    num: "03",
    title: "Eliminate waste & share persisted scenarios",
    body: "Uncover static over-provisioning and ≥15h/day Reserved commitment arbitrage in CloudOpt, then persist scenarios to Neon PostgreSQL with creator-owned edit tokens.",
  },
];

export function MarketingLanding() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div id="home" className="min-h-screen bg-[#090909] text-[#F5F5F5] selection:bg-[#E56B35] selection:text-white">
      {/* Top Marketing Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#090909]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-8">
          <Link href="/" aria-label="KLING Home">
            <KlingLogo size="md" />
          </Link>

          <nav className="hidden items-center gap-1 rounded-full border border-[#27272A]/80 bg-[#111113]/90 p-1 md:flex" aria-label="Marketing navigation">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className={
                  link.active
                    ? "rounded-full bg-[#19191D] px-4 py-1.5 text-xs font-medium text-[#F5F5F5] shadow-xs"
                    : "rounded-full px-4 py-1.5 text-xs font-medium text-[#92929A] transition-colors hover:text-[#F5F5F5]"
                }
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Button asChild variant="ghost" size="md">
              <Link href="/architect">Cloud Architect</Link>
            </Button>
            <Button asChild variant="white" size="md" className="rounded-full px-5">
              <Link href="/overview">Get started</Link>
            </Button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-[9px] border border-[#27272A] bg-[#141418] p-2 text-[#F5F5F5] md:hidden"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#27272A] bg-[#0D0D10] px-4 py-4 md:hidden">
            <div className="flex flex-col gap-2">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-[10px] px-3 py-2 text-sm font-medium text-[#C4C4CC] hover:bg-[#19191D] hover:text-[#F5F5F5]"
                >
                  {link.label}
                </a>
              ))}
              <div className="pt-2">
                <Button asChild variant="primary" size="lg" className="w-full">
                  <Link href="/overview">Get started</Link>
                </Button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* HERO SECTION — Inspired by Scalable Homepage Reference */}
      <section className="relative overflow-hidden pt-12 pb-20 sm:pt-20 sm:pb-28">
        <div className="kl-hero-glow pointer-events-none absolute inset-0" aria-hidden="true" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Hero Copy */}
          <div className="space-y-7 lg:col-span-5">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-[#27272A] bg-[#131317]/90 px-3.5 py-1.5 shadow-sm">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#E56B35]/20">
                <span className="h-2 w-2 rounded-full bg-[#E56B35]" />
              </span>
              <span className="text-xs font-medium text-[#C4C4CC]">
                Intelligent Cloud Infrastructure &amp; Cost Platform
              </span>
            </div>

            <h1 className="font-display text-4xl font-semibold leading-[1.06] tracking-[-0.04em] sm:text-5xl lg:text-[56px]">
              <span className="text-[#F5F5F5]">Your cloud.</span>
              <br />
              <span className="text-[#8E8E98]">Under </span>
              <span className="text-[#E56B35]">control.</span>
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-[#92929A] sm:text-lg">
              Understand infrastructure costs, predict scaling requirements, and discover smarter ways to run your cloud.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Button asChild variant="primary" size="lg" className="px-6">
                <Link href="/overview">
                  Explore KLING
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <a
                href="#platform"
                className="inline-flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-[#F5F5F5] transition-colors hover:text-[#E56B35]"
              >
                Explore the platform
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-[#27272A]/80 pt-6 font-tabular">
              <div>
                <div className="text-lg font-semibold text-[#F5F5F5]">5 Models</div>
                <div className="text-xs text-[#92929A]">IaaS to On-Premise</div>
              </div>
              <div>
                <div className="text-lg font-semibold text-[#E56B35]">720 hrs</div>
                <div className="text-xs text-[#92929A]">Diurnal cycle horizon</div>
              </div>
              <div>
                <div className="text-lg font-semibold text-[#F5F5F5]">Decimal</div>
                <div className="text-xs text-[#92929A]">Deterministic math</div>
              </div>
            </div>
          </div>

          {/* Right Hero Interactive Application Preview Window */}
          <div className="lg:col-span-7">
            <div className="relative rounded-[20px] border border-[#27272A] bg-[#0D0D10] p-1.5 shadow-[0_28px_90px_-15px_rgba(0,0,0,0.85)]">
              <div className="overflow-hidden rounded-[15px] border border-white/[0.06] bg-[#0B0B0E]">
                {/* Window Chrome */}
                <div className="flex items-center justify-between border-b border-[#222227] bg-[#111114] px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <KlingLogo size="sm" />
                    <span className="hidden text-[11px] text-[#65656E] sm:inline">/</span>
                    <span className="hidden rounded-md border border-[#27272A] bg-[#19191D] px-2 py-0.5 text-[11px] font-medium text-[#C4C4CC] sm:inline">
                      Architecture &amp; Cost Graph
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Engine Live
                    </span>
                    <span className="rounded-md bg-[#A52BE2]/20 px-2 py-0.5 font-tabular text-[10px] font-semibold text-[#D59BF6]">
                      70% Target
                    </span>
                  </div>
                </div>

                {/* Split Workspace Preview: Mini Sidebar + Dot-Grid Orchestration Canvas */}
                <div className="grid sm:grid-cols-12">
                  {/* Mini Sidebar */}
                  <div className="hidden border-r border-[#1F1F24] bg-[#0F0F13] p-3.5 sm:col-span-4 sm:flex sm:flex-col sm:justify-between">
                    <div className="space-y-3">
                      <div className="rounded-[8px] border border-[#27272A] bg-[#16161B] px-2.5 py-1.5 text-[11px] text-[#65656E]">
                        Modules (6)
                      </div>
                      <div className="space-y-1 text-[11px]">
                        <div className="flex items-center gap-2 rounded-[8px] bg-[#19191F] px-2.5 py-1.5 font-medium text-[#F5F5F5]">
                          <span className="h-2 w-2 rounded-full bg-[#E56B35]" />
                          Cloud Architect
                        </div>
                        <div className="flex items-center gap-2 px-2.5 py-1.5 text-[#92929A]">
                          <span className="h-2 w-2 rounded-full bg-[#A52BE2]" />
                          Elasticity Lab
                        </div>
                        <div className="flex items-center gap-2 px-2.5 py-1.5 text-[#92929A]">
                          <span className="h-2 w-2 rounded-full bg-[#1679D4]" />
                          RepoLens
                        </div>
                        <div className="flex items-center gap-2 px-2.5 py-1.5 text-[#92929A]">
                          <span className="h-2 w-2 rounded-full bg-emerald-400" />
                          CloudOpt
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 space-y-1.5 rounded-[10px] border border-[#27272A] bg-[#141418] p-2.5 text-[10px]">
                      <div className="flex items-center justify-between text-[#92929A]">
                        <span>Neon Postgres</span>
                        <span className="text-emerald-400">Active</span>
                      </div>
                      <div className="font-tabular text-xs font-semibold text-[#F5F5F5]">
                        SHA-256 Ownership
                      </div>
                    </div>
                  </div>

                  {/* Node Flow Canvas */}
                  <div className="kl-dot-grid space-y-4 p-4 sm:col-span-8 sm:p-5">
                    {/* Node 1: Workload Input */}
                    <div className="mx-auto max-w-xs rounded-[12px] border border-[#2B2B33] bg-[#141418]/95 p-3.5 shadow-lg">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#F5F5F5]">
                          <span className="flex h-5 w-5 items-center justify-center rounded-[6px] bg-[#1679D4] text-white">
                            <Cpu className="h-3 w-3" />
                          </span>
                          Workload Telemetry
                        </span>
                        <span className="font-mono text-[10px] text-[#92929A]">POST /api/estimate</span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-[8px] border border-[#24242B] bg-[#0D0D10] p-2 font-tabular text-[11px]">
                        <div>
                          <div className="text-[9px] text-[#65656E]">Users</div>
                          <div className="font-semibold text-[#F5F5F5]">320</div>
                        </div>
                        <div>
                          <div className="text-[9px] text-[#65656E]">Peak RPS</div>
                          <div className="font-semibold text-[#64B0F5]">315 RPS</div>
                        </div>
                        <div>
                          <div className="text-[9px] text-[#65656E]">Storage</div>
                          <div className="font-semibold text-[#F5F5F5]">250 GB</div>
                        </div>
                      </div>
                    </div>

                    {/* Connector Arrow */}
                    <div className="flex justify-center" aria-hidden="true">
                      <div className="h-4 w-px bg-gradient-to-b from-[#1679D4] to-[#A52BE2]" />
                    </div>

                    {/* Node 2: Deterministic Engine */}
                    <div className="mx-auto max-w-xs rounded-[12px] border border-[#A52BE2]/40 bg-[#15121B]/95 p-3.5 shadow-lg">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#F5F5F5]">
                          <span className="flex h-5 w-5 items-center justify-center rounded-[6px] bg-[#A52BE2] text-white">
                            <Sparkles className="h-3 w-3" />
                          </span>
                          Decision &amp; Scaling Engine
                        </span>
                        <span className="font-tabular text-[10px] text-[#C97DF5]">1h Lag · 70%</span>
                      </div>
                      <div className="mt-2 flex items-center justify-between rounded-[8px] border border-[#2A2336] bg-[#0D0B11] px-2.5 py-1.5 text-[11px] text-[#C4C4CC]">
                        <span>Constraint &amp; TCO Solver</span>
                        <span className="font-mono text-[10px] text-emerald-400">0 SLA Breach</span>
                      </div>
                    </div>

                    {/* Split Connector */}
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="rounded-[12px] border border-[#E56B35]/50 bg-[#191311] p-3">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F5F5F5]">
                            <span className="h-2 w-2 rounded-full bg-[#E56B35]" />
                            Recommended
                          </span>
                          <span className="font-tabular text-[10px] text-[#F28759]">Optimal</span>
                        </div>
                        <div className="mt-1.5 text-xs font-semibold text-[#F5F5F5]">
                          On-Demand IaaS
                        </div>
                        <div className="font-tabular mt-0.5 text-sm font-semibold text-[#E56B35]">
                          ₹8,660.00<span className="text-[10px] font-normal text-[#92929A]">/mo</span>
                        </div>
                      </div>

                      <div className="rounded-[12px] border border-[#27272A] bg-[#131317] p-3">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#C4C4CC]">
                            <span className="h-2 w-2 rounded-full bg-emerald-400" />
                            Hybrid Plan
                          </span>
                          <span className="font-tabular text-[10px] text-emerald-400">−40% Base</span>
                        </div>
                        <div className="mt-1.5 text-xs font-semibold text-[#F5F5F5]">
                          Reserved + Burst
                        </div>
                        <div className="font-tabular mt-0.5 text-sm font-semibold text-[#F5F5F5]">
                          ≥15h/day<span className="text-[10px] font-normal text-[#92929A]"> slot rule</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES SECTION — 5 Bento Cards Inspired by Scalable "Features with purpose" */}
      <section id="features" className="border-t border-[#1A1A1E] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E56B35]/30 bg-[#E56B35]/10 px-3 py-1 text-[11px] font-medium text-[#F28759]">
              <Zap className="h-3 w-3" />
              Engineered for precision
            </div>
            <h2 className="font-display mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">
              <span className="text-[#F5F5F5]">Features with </span>
              <span className="text-[#8E8E98]">purpose</span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#92929A] sm:text-base">
              Five specialized intelligence workspaces powered by deterministic engines — built to model, simulate, inspect, and optimize every rupee of cloud spend.
            </p>
          </div>

          {/* Top Row: 3 Cards */}
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {/* 1. Intelligent Cloud Architecture */}
            <Link
              href="/architect"
              className="group flex flex-col justify-between rounded-[20px] border border-[#232329] bg-[#0F0F12] p-6 transition-all hover:border-[#3A3A44]"
            >
              <div>
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-gradient-to-b from-[#2B8CE6] to-[#1366B8] text-white shadow-[0_4px_14px_rgba(22,121,212,0.4)]">
                    <Compass className="h-4 w-4" />
                  </span>
                  <h3 className="text-base font-semibold text-[#F5F5F5] group-hover:text-white">
                    Intelligent Cloud Architecture
                  </h3>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#92929A]">
                  Explainable service and deployment model advisor comparing On-Demand IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise with 36-month break-even curves.
                </p>
              </div>

              {/* Visual Node Graph Preview */}
              <div className="mt-6 rounded-[14px] border border-[#1E1E24] bg-[#0A0A0D] p-4">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="rounded-[8px] border border-[#27272A] bg-[#141418] px-2.5 py-1.5 font-medium text-[#F5F5F5]">
                    Workload
                  </span>
                  <span className="h-px flex-1 bg-gradient-to-r from-[#1679D4] to-[#E56B35]" />
                  <span className="rounded-[8px] border border-[#1679D4]/40 bg-[#1679D4]/15 px-2.5 py-1.5 font-medium text-[#64B0F5]">
                    Public / Hybrid
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 font-tabular text-[10px]">
                  <div className="rounded-[7px] border border-[#222228] bg-[#121216] p-2 text-center text-[#92929A]">
                    IaaS · ₹4/h
                  </div>
                  <div className="rounded-[7px] border border-[#E56B35]/40 bg-[#E56B35]/12 p-2 text-center font-semibold text-[#F28759]">
                    PaaS · ₹6/h
                  </div>
                  <div className="rounded-[7px] border border-[#222228] bg-[#121216] p-2 text-center text-[#92929A]">
                    Rsv −40%
                  </div>
                </div>
              </div>
            </Link>

            {/* 2. Elasticity Simulation */}
            <Link
              href="/elasticity"
              className="group flex flex-col justify-between rounded-[20px] border border-[#232329] bg-[#0F0F12] p-6 transition-all hover:border-[#3A3A44]"
            >
              <div>
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-gradient-to-b from-[#B845F2] to-[#8C1EC4] text-white shadow-[0_4px_14px_rgba(165,43,226,0.4)]">
                    <Activity className="h-4 w-4" />
                  </span>
                  <h3 className="text-base font-semibold text-[#F5F5F5]">
                    Elasticity Simulation
                  </h3>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#92929A]">
                  24-hour auto-scaling state machine enforcing 70% target utilization, minimum 1 instance, and 1-hour cold scale-up lag to expose SLA breaches and waste.
                </p>
              </div>

              {/* Capsule Bar Chart Visual Preview (Inspired by Screenshot 2) */}
              <div className="mt-6 rounded-[14px] border border-[#1E1E24] bg-[#0A0A0D] p-4">
                <div className="flex h-24 items-end justify-between gap-2 px-2">
                  {[38, 68, 52, 34, 86, 74, 44].map((h, i) => {
                    const accent = i === 1 || i === 3 || i === 5;
                    return (
                      <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                        <div
                          className={
                            accent
                              ? "w-2.5 rounded-full bg-gradient-to-t from-[#7E1CB3] to-[#C85BFF] shadow-[0_0_12px_rgba(165,43,226,0.5)]"
                              : "w-2.5 rounded-full bg-[#24242B]"
                          }
                          style={{ height: `${h}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex justify-between font-tabular text-[10px] text-[#65656E]">
                  <span>00h</span>
                  <span>08h Surge</span>
                  <span>16h Peak</span>
                  <span>23h</span>
                </div>
              </div>
            </Link>

            {/* 3. Repository Intelligence */}
            <Link
              href="/repolens"
              className="group flex flex-col justify-between rounded-[20px] border border-[#232329] bg-[#0F0F12] p-6 transition-all hover:border-[#3A3A44]"
            >
              <div>
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-gradient-to-b from-[#F2824B] to-[#D45720] text-white shadow-[0_4px_14px_rgba(229,107,53,0.4)]">
                    <FolderGit2 className="h-4 w-4" />
                  </span>
                  <h3 className="text-base font-semibold text-[#F5F5F5]">
                    Repository Intelligence
                  </h3>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#92929A]">
                  Zero-execution static manifest inspection for GitHub URLs and Docker/Node/Python/Go files — detecting runtimes, databases, and OS-control signals safely.
                </p>
              </div>

              {/* Connected Stack Matrix Preview */}
              <div className="mt-6 rounded-[14px] border border-[#1E1E24] bg-[#0A0A0D] p-4">
                <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-medium">
                  {[
                    { name: "Next.js", color: "text-[#F5F5F5]" },
                    { name: "FastAPI", color: "text-emerald-400" },
                    { name: "Postgres", color: "text-[#64B0F5]" },
                    { name: "Docker", color: "text-[#64B0F5]" },
                    { name: "Redis", color: "text-[#F28759]" },
                    { name: "Go / Rust", color: "text-[#C97DF5]" },
                  ].map((tech) => (
                    <div
                      key={tech.name}
                      className={`rounded-[8px] border border-[#23232A] bg-[#131318] px-2 py-2 ${tech.color}`}
                    >
                      {tech.name}
                    </div>
                  ))}
                </div>
              </div>
            </Link>
          </div>

          {/* Bottom Row: 2 Wide Cards */}
          <div className="mt-5 grid gap-5 lg:grid-cols-12">
            {/* 4. Infrastructure Optimization */}
            <Link
              href="/cloudopt"
              className="group flex flex-col justify-between rounded-[20px] border border-[#232329] bg-[#0F0F12] p-6 transition-all hover:border-[#3A3A44] lg:col-span-6"
            >
              <div>
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-gradient-to-b from-[#34D399] to-[#10B981] text-[#052E16] shadow-[0_4px_14px_rgba(16,185,129,0.35)]">
                    <SlidersHorizontal className="h-4 w-4" />
                  </span>
                  <h3 className="text-base font-semibold text-[#F5F5F5]">
                    Infrastructure Optimization
                  </h3>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#92929A]">
                  Audit static over-provisioned fleets, reclaim unused block storage, and compute mathematical Hybrid Reserved-base + On-Demand-burst splits.
                </p>
              </div>

              <div className="mt-6 rounded-[14px] border border-[#262B28] bg-gradient-to-b from-[#141A16] to-[#0D100E] p-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                  <Sparkles className="h-3 w-3" />
                  Commitment Arbitrage Engine
                </span>
                <p className="mt-2.5 text-xs leading-relaxed text-[#C4C4CC]">
                  Instance slots active ≥15 hours/day (&gt;60% duty cycle) automatically shift to 40%-discounted Reserved baseline while diurnal peaks burst on hourly On-Demand compute.
                </p>
              </div>
            </Link>

            {/* 5. Scenario Management */}
            <Link
              href="/scenarios"
              className="group flex flex-col justify-between rounded-[20px] border border-[#232329] bg-[#0F0F12] p-6 transition-all hover:border-[#3A3A44] lg:col-span-6"
            >
              <div>
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-gradient-to-b from-[#EE7742] to-[#C84B18] text-white shadow-[0_4px_14px_rgba(229,107,53,0.4)]">
                    <GitCompareArrows className="h-4 w-4" />
                  </span>
                  <h3 className="text-base font-semibold text-[#F5F5F5]">
                    Scenario Management
                  </h3>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#92929A]">
                  Persist evaluated architectures to Neon PostgreSQL, share read-only scenario and comparison slugs, and protect mutations with SHA-256 creator edit tokens.
                </p>
              </div>

              {/* Terminal Window Visual Preview (Inspired by Screenshot 2 Bottom-Right) */}
              <div className="mt-6 overflow-hidden rounded-[14px] border border-[#232329] bg-[#0A0A0D]">
                <div className="flex items-center gap-1.5 border-b border-[#1D1D22] bg-[#121216] px-3 py-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#22C55E]/80" />
                  <span className="ml-2 font-mono text-[10px] text-[#65656E]">scenario-ledger.ts</span>
                </div>
                <div className="space-y-1 p-3.5 font-mono text-[11px] leading-relaxed">
                  <div className="text-[#65656E]">// Creator-owned SHA-256 mutation guard</div>
                  <div>
                    <span className="text-[#F28759]">await</span>{" "}
                    <span className="text-[#F5F5F5]">kling.saveScenario</span>
                    <span className="text-[#92929A]">({"{"} slug: </span>
                    <span className="text-emerald-400">&apos;cw-prod&apos;</span>
                    <span className="text-[#92929A]"> {"}"});</span>
                  </div>
                  <div>
                    <span className="text-[#C97DF5]">kling.compare</span>
                    <span className="text-[#92929A]">([</span>
                    <span className="text-[#64B0F5]">&apos;public_paas&apos;</span>
                    <span className="text-[#92929A]">, </span>
                    <span className="text-[#64B0F5]">&apos;hybrid_campus&apos;</span>
                    <span className="text-[#92929A]">]);</span>
                  </div>
                </div>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* HOW KLING WORKS — Step-by-Step Split Section */}
      <section id="how-it-works" className="border-t border-[#1A1A1E] py-20 sm:py-28">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-8 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-6">
            <div>
              <h2 className="font-display text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">
                <span className="text-[#F5F5F5]">Cloud intelligence, </span>
                <span className="text-[#8E8E98]">step by step</span>
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#92929A]">
                Every recommendation and rupee figure flows through auditable, stateless domain engines — never approximated by generative guesswork.
              </p>
            </div>

            <div className="space-y-5">
              {WORKFLOW_STEPS.map((step) => (
                <div key={step.num} className="flex items-start gap-4">
                  <div className="font-tabular flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#27272A] bg-[#141418] text-xs font-semibold text-[#E56B35]">
                    {step.num}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#F5F5F5]">{step.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#92929A]">{step.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Diagram Card */}
          <div className="lg:col-span-6">
            <div className="kl-dot-grid rounded-[20px] border border-[#232329] bg-[#0E0E12] p-6 sm:p-8">
              <div className="space-y-5">
                <div className="max-w-xs rounded-[14px] border border-[#A52BE2]/45 bg-gradient-to-br from-[#A52BE2]/25 to-[#171221] p-4 shadow-lg">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">1. Input &amp; Policy Gate</span>
                    <Lock className="h-3.5 w-3.5 text-[#D59BF6]" />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#D8D8E0]">
                    Validates 24-hour RPS profile, OS kernel requirements &amp; campus residency constraints.
                  </p>
                </div>

                <div className="ml-auto max-w-xs rounded-[14px] border border-[#27272A] bg-[#141418] p-4 shadow-lg">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#F5F5F5]">2. Five-Model Cost Matrix</span>
                    <Layers className="h-3.5 w-3.5 text-[#E56B35]" />
                  </div>
                  <div className="mt-3 grid grid-cols-5 gap-1.5 font-tabular text-[10px] text-center">
                    <span className="rounded bg-[#1E1E24] py-1.5 text-[#C4C4CC]">IaaS</span>
                    <span className="rounded bg-[#1E1E24] py-1.5 text-[#C4C4CC]">Rsv</span>
                    <span className="rounded bg-[#E56B35]/20 py-1.5 font-semibold text-[#F28759]">PaaS</span>
                    <span className="rounded bg-[#1E1E24] py-1.5 text-[#C4C4CC]">SaaS</span>
                    <span className="rounded bg-[#1E1E24] py-1.5 text-[#C4C4CC]">Prem</span>
                  </div>
                </div>

                <div className="max-w-xs rounded-[14px] border border-[#1679D4]/40 bg-[#101620] p-4 shadow-lg">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#F5F5F5]">3. Neon Cloud Persistence</span>
                    <Database className="h-3.5 w-3.5 text-[#64B0F5]" />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#92929A]">
                    Relational snapshots with `ON DELETE CASCADE`, read-only share links &amp; Markdown export.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PLATFORM CAPABILITIES & INFRASTRUCTURE METRICS — Zero Invented Claims */}
      <section id="platform" className="border-t border-[#1A1A1E] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-400">
              <ShieldCheck className="h-3 w-3" />
              Deterministic System Architecture
            </div>
            <h2 className="font-display mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">
              <span className="text-[#F5F5F5]">Architecture in </span>
              <span className="text-[#8E8E98]">numbers</span>
            </h2>
            <p className="mt-3 text-sm text-[#92929A]">
              Grounded strictly in official ABES Cloud rate parameters and verified engineering controls.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[18px] border border-[#232329] bg-[#0F0F12] p-6 text-center">
              <div className="font-tabular text-4xl font-semibold tracking-tight text-[#E56B35] sm:text-5xl">
                720h
              </div>
              <div className="mt-2 text-sm font-semibold text-[#F5F5F5]">Monthly Billing Horizon</div>
              <p className="mt-1 text-xs text-[#92929A]">
                30 diurnal 24-hour cycles simulated at 1-hour instance billing granularity.
              </p>
            </div>

            <div className="rounded-[18px] border border-[#232329] bg-[#0F0F12] p-6 text-center">
              <div className="font-tabular text-4xl font-semibold tracking-tight text-[#F5F5F5] sm:text-5xl">
                70%
              </div>
              <div className="mt-2 text-sm font-semibold text-[#F5F5F5]">Target Utilization Ceiling</div>
              <p className="mt-1 text-xs text-[#92929A]">
                30% surge headroom absorbs spikes while 1-hour cold scale-up instances boot.
              </p>
            </div>

            <div className="rounded-[18px] border border-[#232329] bg-[#0F0F12] p-6 text-center">
              <div className="font-tabular text-4xl font-semibold tracking-tight text-[#E56B35] sm:text-5xl">
                36m
              </div>
              <div className="mt-2 text-sm font-semibold text-[#F5F5F5]">CapEx Break-Even Window</div>
              <p className="mt-1 text-xs text-[#92929A]">
                Month-by-month cumulative cash-flow crossover against ₹2,40,000 server nodes.
              </p>
            </div>

            <div className="rounded-[18px] border border-[#232329] bg-[#0F0F12] p-6 text-center">
              <div className="font-tabular text-4xl font-semibold tracking-tight text-[#F5F5F5] sm:text-5xl">
                6
              </div>
              <div className="mt-2 text-sm font-semibold text-[#F5F5F5]">Independent Engines</div>
              <p className="mt-1 text-xs text-[#92929A]">
                Pure Python Decimal calculators isolated from downstream narrative formatting.
              </p>
            </div>
          </div>

          {/* Capability Strip */}
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="flex items-start gap-3.5 rounded-[16px] border border-[#232329] bg-[#111113] p-5">
              <Server className="mt-0.5 h-4 w-4 shrink-0 text-[#1679D4]" />
              <div>
                <h3 className="text-sm font-semibold text-[#F5F5F5]">Stateless FastAPI Core</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#92929A]">
                  Pydantic v2 schema validation, structured error envelopes, 512 KB payload caps, and anti-spoofing per-IP rate limits.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5 rounded-[16px] border border-[#232329] bg-[#111113] p-5">
              <Terminal className="mt-0.5 h-4 w-4 shrink-0 text-[#A52BE2]" />
              <div>
                <h3 className="text-sm font-semibold text-[#F5F5F5]">Zero-Execution RepoLens</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#92929A]">
                  Strict `github.com` host allowlisting, 64 KB per-manifest bounds, and credential pattern scrubbing.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5 rounded-[16px] border border-[#232329] bg-[#111113] p-5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <h3 className="text-sm font-semibold text-[#F5F5F5]">Neon PostgreSQL Ledger</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#92929A]">
                  Normalized 5-table relational schema with Alembic migrations and SHA-256 creator edit-token ownership.
                </p>
              </div>
            </div>
          </div>

          {/* Final CTA Banner (Inspired by Screenshot 3 Bottom-Left) */}
          <div className="mt-16 flex flex-col items-start justify-between gap-6 rounded-[20px] border border-[#2B2725] bg-gradient-to-r from-[#111114] via-[#151216] to-[#1E1410] p-7 sm:flex-row sm:items-center sm:p-10">
            <div className="space-y-1.5">
              <h3 className="font-display text-xl font-semibold text-[#F5F5F5] sm:text-2xl">
                Ready to put your cloud infrastructure under control?
              </h3>
              <p className="text-xs text-[#92929A] sm:text-sm">
                Open the interactive KLING workspace — no sign-up gate required.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild variant="secondary" size="lg">
                <Link href="/architect">Build Workload</Link>
              </Button>
              <Button asChild variant="primary" size="lg" className="px-6">
                <Link href="/overview">
                  Explore KLING
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* PREMIUM FOOTER — Inspired by Screenshot 1 */}
      <footer className="border-t border-[#1D1D22] bg-[#070709] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
            <div className="space-y-2.5">
              <KlingLogo size="md" />
              <p className="max-w-sm text-xs leading-relaxed text-[#92929A]">
                Intelligent Cloud Infrastructure &amp; Cost Optimization Platform. Deterministic modelling, scaling simulation, and financial telemetry.
              </p>
            </div>

            <div className="flex flex-wrap gap-x-7 gap-y-3 text-xs font-medium text-[#92929A]">
              <a href="#home" className="hover:text-[#F5F5F5]">Home</a>
              <a href="#platform" className="hover:text-[#F5F5F5]">Platform</a>
              <a href="#features" className="hover:text-[#F5F5F5]">Features</a>
              <a href="#how-it-works" className="hover:text-[#F5F5F5]">How it works</a>
              <Link href="/overview" className="hover:text-[#F5F5F5]">Dashboard</Link>
              <Link href="/architect" className="hover:text-[#F5F5F5]">Cloud Architect</Link>
              <Link href="/scenarios" className="hover:text-[#F5F5F5]">Scenario Studio</Link>
            </div>
          </div>

          <div className="mt-8 flex flex-col justify-between gap-3 border-t border-[#1A1A1F] pt-6 text-[11px] text-[#65656E] sm:flex-row sm:items-center">
            <span>KLING Cloud Intelligence Platform · Problem Statement 2</span>
            <span className="font-tabular">Next.js 15.5.31 · FastAPI · Neon PostgreSQL</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
