"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiRequestError, cloudwiseApi } from "@/lib/api-client";
import type { HealthResponse, SystemCatalogResponse } from "@/types/api";

export interface SystemTelemetryState {
  health: HealthResponse | null;
  catalog: SystemCatalogResponse | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useSystemHealth(): SystemTelemetryState {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [catalog, setCatalog] = useState<SystemCatalogResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [healthResp, catalogResp] = await Promise.all([
        cloudwiseApi.getHealth(),
        cloudwiseApi.getCatalog(),
      ]);
      setHealth(healthResp);
      setCatalog(catalogResp);
    } catch (err) {
      const msg =
        err instanceof ApiRequestError
          ? err.message
          : "Unable to communicate with CLOUDWISE backend.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { health, catalog, isLoading, error, refresh };
}
