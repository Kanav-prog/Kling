/** Curated workload presets and portable share-URL codec for Scenario Studio. */

import type { WorkloadInput } from "@/types/api";

export interface TrafficPreset {
  id: string;
  label: string;
  caption: string;
  curve: number[];
}

export const TRAFFIC_PRESETS: TrafficPreset[] = [
  {
    id: "campus-portal",
    label: "Diurnal Campus Portal",
    caption: "Morning academic surge, midday plateau, quiet overnight window",
    curve: [
      32, 26, 22, 20, 24, 42,
      85, 145, 215, 265, 295, 315,
      290, 275, 295, 310, 280, 235,
      195, 160, 120, 88, 58, 40,
    ],
  },
  {
    id: "exam-spike",
    label: "Admission / Exam Registration Spike",
    caption: "Sharp 3.5× burst at 09:00–11:00 testing 1-hour scale-up lag",
    curve: [
      25, 20, 18, 18, 22, 35,
      65, 95, 240, 380, 395, 310,
      210, 175, 165, 155, 140, 125,
      110, 95, 75, 55, 40, 30,
    ],
  },
  {
    id: "enterprise-steady",
    label: "Steady 24×7 Core Telemetry",
    caption: "High duty-cycle baseline (>75% load factor) favoring Reserved / On-Prem",
    curve: [
      210, 205, 200, 198, 202, 215,
      235, 255, 270, 280, 285, 290,
      288, 285, 286, 290, 282, 272,
      260, 250, 240, 232, 224, 216,
    ],
  },
  {
    id: "micro-saas",
    label: "Departmental Collaborator (Low Seat)",
    caption: "Small team count with moderate daytime requests",
    curve: [
      8, 6, 5, 5, 6, 12,
      28, 52, 78, 92, 98, 102,
      90, 88, 94, 96, 82, 60,
      42, 30, 22, 16, 12, 9,
    ],
  },
];

export interface PortableScenarioPayload {
  t: string; // title
  u: number; // users
  c: number[]; // 24h curve
  s: number; // storage_gb
  d: number; // data_out_gb
  o: 0 | 1; // os_control
  r: 0 | 1; // campus_data
}

export function encodePortableScenario(title: string, workload: WorkloadInput): string {
  const compact: PortableScenarioPayload = {
    t: title.slice(0, 80),
    u: workload.users,
    c: workload.hourly_traffic_rps.map((n) => Math.round(n * 10) / 10),
    s: workload.storage_gb,
    d: workload.data_out_gb,
    o: workload.requires_os_control ? 1 : 0,
    r: workload.requires_campus_data ? 1 : 0,
  };
  const json = JSON.stringify(compact);
  if (typeof window !== "undefined") {
    return window.btoa(encodeURIComponent(json));
  }
  return Buffer.from(encodeURIComponent(json), "utf-8").toString("base64");
}

export function decodePortableScenario(encoded: string): { title: string; workload: WorkloadInput } | null {
  try {
    const raw =
      typeof window !== "undefined"
        ? decodeURIComponent(window.atob(encoded))
        : decodeURIComponent(Buffer.from(encoded, "base64").toString("utf-8"));
    const parsed = JSON.parse(raw) as PortableScenarioPayload;
    if (!Array.isArray(parsed.c) || parsed.c.length !== 24 || typeof parsed.u !== "number") {
      return null;
    }
    return {
      title: String(parsed.t || "Shared Workload Scenario"),
      workload: {
        users: Math.max(1, Math.round(parsed.u)),
        hourly_traffic_rps: parsed.c.map((v) => Math.max(0, Number(v) || 0)),
        storage_gb: Math.max(0, Number(parsed.s) || 0),
        data_out_gb: Math.max(0, Number(parsed.d) || 0),
        requires_os_control: Boolean(parsed.o),
        requires_campus_data: Boolean(parsed.r),
      },
    };
  } catch {
    return null;
  }
}
