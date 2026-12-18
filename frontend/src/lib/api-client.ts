/** Typed REST client for CLOUDWISE FastAPI backend with structured error parsing. */

import type {
  CloudOptRequest,
  CloudOptResponse,
  ComparisonSetCreateRequest,
  ComparisonSetResponse,
  ElasticitySimulationRequest,
  ElasticitySimulationResult,
  EstimateResponse,
  HealthResponse,
  RepoLensRequest,
  RepoLensResponse,
  ScenarioCreatedResponse,
  ScenarioCreateRequest,
  ScenarioDetailResponse,
  ScenarioSummaryResponse,
  ScenarioUpdateRequest,
  SystemCatalogResponse,
  WorkloadInput,
} from "@/types/api";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") || "http://localhost:8000";

export class ApiRequestError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;
  public readonly requestId: string | null;

  constructor(message: string, statusCode: number, errorCode = "API_ERROR", requestId: string | null = null) {
    super(message);
    this.name = "ApiRequestError";
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.requestId = requestId;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35000);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers || {}),
      },
      signal: controller.signal,
    });

    if (response.status === 204) {
      return undefined as T;
    }

    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const errObj = body?.error;
      throw new ApiRequestError(
        errObj?.message || `Backend responded with HTTP ${response.status}`,
        response.status,
        errObj?.code || `HTTP_${response.status}`,
        errObj?.request_id || response.headers.get("X-Request-ID")
      );
    }

    return body as T;
  } catch (err) {
    if (err instanceof ApiRequestError) {
      throw err;
    }
    if (err instanceof Error && err.name === "AbortError") {
      throw new ApiRequestError("Request to CLOUDWISE backend timed out.", 504, "REQUEST_TIMEOUT");
    }
    throw new ApiRequestError(
      `Unable to reach CLOUDWISE backend at ${API_BASE_URL}. Ensure the FastAPI server is running.`,
      0,
      "NETWORK_UNREACHABLE"
    );
  } finally {
    clearTimeout(timer);
  }
}

export const cloudwiseApi = {
  getHealth: () => requestJson<HealthResponse>("/health", { cache: "no-store" }),
  getCatalog: () => requestJson<SystemCatalogResponse>("/api/system/catalog", { cache: "no-store" }),
  estimateWorkload: (workload: WorkloadInput) =>
    requestJson<EstimateResponse>("/api/estimate", {
      method: "POST",
      body: JSON.stringify(workload),
    }),
  simulateElasticity: (payload: ElasticitySimulationRequest) =>
    requestJson<ElasticitySimulationResult>("/api/elasticity/simulate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  analyzeCloudOpt: (payload: CloudOptRequest) =>
    requestJson<CloudOptResponse>("/api/cloudopt/analyze", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  analyzeRepoLens: (payload: RepoLensRequest) =>
    requestJson<RepoLensResponse>("/api/repolens/analyze", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listScenarios: () => requestJson<ScenarioSummaryResponse[]>("/api/scenarios", { cache: "no-store" }),
  getScenario: (id: string) =>
    requestJson<ScenarioDetailResponse>(`/api/scenarios/${encodeURIComponent(id)}`, {
      cache: "no-store",
    }),
  saveScenario: (payload: ScenarioCreateRequest) =>
    requestJson<ScenarioCreatedResponse>("/api/scenarios", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateScenario: (id: string, payload: ScenarioUpdateRequest, editToken: string) =>
    requestJson<ScenarioDetailResponse>(`/api/scenarios/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: {
        "X-Scenario-Edit-Token": editToken,
      },
      body: JSON.stringify(payload),
    }),
  getSharedScenario: (slug: string) =>
    requestJson<ScenarioDetailResponse>(`/api/scenarios/share/${encodeURIComponent(slug)}`, {
      cache: "no-store",
    }),
  deleteScenario: (id: string, editToken: string) =>
    requestJson<void>(`/api/scenarios/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: {
        "X-Scenario-Edit-Token": editToken,
      },
    }),
  createComparisonSet: (payload: ComparisonSetCreateRequest) =>
    requestJson<ComparisonSetResponse>("/api/scenarios/comparisons", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getComparisonSet: (slug: string) =>
    requestJson<ComparisonSetResponse>(`/api/scenarios/comparisons/${encodeURIComponent(slug)}`, {
      cache: "no-store",
    }),
};
