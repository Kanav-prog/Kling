"use client";

/**
 * Local comparison staging shelf for Scenario Studio.
 * Reads both `kling.staged_scenarios.v1` and legacy `cloudwise.staged_scenarios.v1`
 * for seamless backward compatibility.
 */

import { useCallback, useEffect, useState } from "react";
import type { EstimateResponse } from "@/types/api";

export interface StagedScenarioItem {
  localId: string;
  title: string;
  createdAt: string;
  estimate: EstimateResponse;
}

export const STAGED_STORAGE_KEY = "kling.staged_scenarios.v1";
const LEGACY_STORAGE_KEY = "cloudwise.staged_scenarios.v1";

export function useStagedScenarios() {
  const [items, setItems] = useState<StagedScenarioItem[]>([]);

  useEffect(() => {
    try {
      const raw =
        window.localStorage.getItem(STAGED_STORAGE_KEY) ??
        window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StagedScenarioItem[];
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const persist = useCallback((next: StagedScenarioItem[]) => {
    setItems(next);
    try {
      window.localStorage.setItem(STAGED_STORAGE_KEY, JSON.stringify(next.slice(0, 12)));
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // Ignore quota errors
    }
  }, []);

  const stageScenario = useCallback(
    (title: string, estimate: EstimateResponse): StagedScenarioItem => {
      const entry: StagedScenarioItem = {
        localId: `stage-${Date.now().toString(36)}`,
        title: title.trim() || "Untitled Workload Scenario",
        createdAt: new Date().toISOString(),
        estimate,
      };
      persist([entry, ...items].slice(0, 12));
      return entry;
    },
    [items, persist]
  );

  const removeStaged = useCallback(
    (localId: string) => {
      persist(items.filter((x) => x.localId !== localId));
    },
    [items, persist]
  );

  return { stagedItems: items, stageScenario, removeStaged };
}
