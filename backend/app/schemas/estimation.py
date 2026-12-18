"""Schemas for cost estimation, elasticity simulation, recommendations, break-even, RepoLens, CloudOpt, and Scenarios."""

from datetime import datetime
from typing import Any, Literal
import uuid

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.common import WorkloadInput, validate_24h_rps_curve


class HourlySimulationPoint(BaseModel):
    hour: int
    demand_rps: float
    desired_instances: int
    active_instances: int
    fixed_instances: int
    pending_scale_up_instances: int
    provisioned_capacity_rps: int
    fixed_capacity_rps: int
    target_capacity_rps: float
    idle_capacity_rps: float
    utilization_pct: float
    unserved_rps: float
    sla_breach: bool
    headroom_absorbed_spike: bool
    hourly_compute_cost_inr: float


class ElasticitySimulationResult(BaseModel):
    model_code: str
    model_label: str
    hourly_rate_inr: float
    instance_capacity_rps: int
    target_utilization_pct: float
    minimum_instances: int
    scale_up_delay_hours: int
    monthly_hours: int
    peak_rps: float
    average_rps: float
    min_rps: float
    peak_to_average_ratio: float
    total_instance_hours_24h: int
    monthly_instance_hours_720h: int
    daily_compute_cost_inr: float
    monthly_compute_cost_inr: float
    fixed_peak_instances: int
    fixed_monthly_instance_hours_720h: int
    fixed_monthly_compute_cost_inr: float
    fixed_reserved_monthly_compute_cost_inr: float
    elastic_vs_fixed_savings_inr: float
    elastic_vs_fixed_savings_pct: float
    fixed_overprovisioning_waste_inr: float
    elastic_overprovisioning_waste_inr: float
    average_utilization_pct: float
    peak_utilization_pct: float
    sla_breach_hours: int
    headroom_spike_hours: int
    total_unserved_rps: float
    scale_events_count: int
    hourly_points: list[HourlySimulationPoint]


class ElasticitySimulationRequest(BaseModel):
    hourly_traffic_rps: list[float] = Field(min_length=24, max_length=24)
    compute_option: Literal["iaas_small", "iaas_medium", "iaas_large", "paas"] = "paas"
    target_utilization: float = Field(default=0.70, ge=0.30, le=1.00)
    minimum_instances: int = Field(default=1, ge=1, le=500)
    scale_up_delay_hours: int = Field(default=1, ge=0, le=6)

    @field_validator("hourly_traffic_rps")
    @classmethod
    def _validate_curve(cls, curve: list[float]) -> list[float]:
        return validate_24h_rps_curve(curve)


class TierCostSubBreakdown(BaseModel):
    tier_code: str
    tier_label: str
    hourly_rate_inr: float
    effective_hourly_rate_inr: float
    capacity_rps: int
    peak_instances: int
    monthly_instance_hours: int
    compute_cost_inr: float
    storage_cost_inr: float
    data_transfer_cost_inr: float
    total_monthly_cost_inr: float
    sla_breach_hours: int


class ModelCostBreakdown(BaseModel):
    model_key: Literal["on_demand_iaas", "reserved_iaas", "paas", "saas", "on_premise"]
    model_label: str
    selected_tier: str | None = None
    compute_cost_inr: float
    storage_cost_inr: float
    data_transfer_cost_inr: float
    upkeep_cost_inr: float = 0.0
    amortized_capex_inr: float = 0.0
    initial_capex_inr: float = 0.0
    total_monthly_cost_inr: float
    annualized_cost_inr: float
    provisioned_peak_instances: int | None = None
    monthly_instance_hours: int | None = None
    capacity_sufficient: bool = True
    eligible_for_constraints: bool = True
    constraint_note: str | None = None
    notes: list[str] = Field(default_factory=list)


class DisqualifiedOption(BaseModel):
    option: str
    category: Literal["service_model", "deployment_model"]
    reason: str


class RecommendationResult(BaseModel):
    recommended_service_model: str
    recommended_service_key: str
    recommended_deployment_model: Literal["Public Cloud", "Private / On-Premise", "Hybrid Cloud"]
    recommended_instance_tier: str | None
    estimated_monthly_cost_inr: float
    runner_up_service_model: str | None
    runner_up_monthly_cost_inr: float | None
    monthly_savings_vs_runner_up_inr: float
    confidence_score: int
    workload_classification: str
    decision_trace: list[str]
    disqualified_options: list[DisqualifiedOption]


class BreakEvenPoint(BaseModel):
    month: int
    on_premise_cumulative_inr: float
    on_demand_iaas_cumulative_inr: float
    reserved_iaas_cumulative_inr: float
    paas_cumulative_inr: float
    saas_cumulative_inr: float


class BreakEvenAnalysisResult(BaseModel):
    horizon_months: int
    on_premise_initial_capex_inr: float
    on_premise_monthly_recurring_inr: float
    breakeven_month_vs_on_demand_iaas: float | None
    breakeven_month_vs_reserved_iaas: float | None
    breakeven_month_vs_paas: float | None
    breakeven_month_vs_saas: float | None
    saas_user_threshold_vs_paas: int | None
    summary: str
    trajectory: list[BreakEvenPoint]


class EstimateResponse(BaseModel):
    workload: WorkloadInput
    workload_metrics: dict[str, float]
    recommendation: RecommendationResult
    cost_comparison: list[ModelCostBreakdown]
    iaas_on_demand_tiers: list[TierCostSubBreakdown]
    iaas_reserved_tiers: list[TierCostSubBreakdown]
    elasticity_preview: ElasticitySimulationResult
    breakeven: BreakEvenAnalysisResult
    assumptions: list[str]
    advisory_summary: str


# CloudOpt Schemas
class CloudOptRequest(BaseModel):
    current_model: Literal["on_demand_iaas", "reserved_iaas", "paas", "saas", "on_premise"] = "on_demand_iaas"
    current_tier: Literal["iaas_small", "iaas_medium", "iaas_large"] = "iaas_large"
    provisioned_static_instances: int = Field(default=4, ge=1, le=5000)
    users: int = Field(default=350, ge=1, le=10_000_000)
    hourly_traffic_rps: list[float] = Field(min_length=24, max_length=24)
    provisioned_storage_gb: float = Field(default=1000.0, ge=0.0, le=10_000_000.0)
    used_storage_gb: float = Field(default=420.0, ge=0.0, le=10_000_000.0)
    data_out_gb: float = Field(default=180.0, ge=0.0, le=10_000_000.0)
    requires_os_control: bool = False
    requires_campus_data: bool = False

    @field_validator("hourly_traffic_rps")
    @classmethod
    def _validate_curve(cls, curve: list[float]) -> list[float]:
        return validate_24h_rps_curve(curve)

    @model_validator(mode="after")
    def _validate_storage_bounds(self) -> "CloudOptRequest":
        if self.used_storage_gb > self.provisioned_storage_gb:
            raise ValueError("used_storage_gb cannot exceed provisioned_storage_gb.")
        return self


class OptimizationFinding(BaseModel):
    id: str
    title: str
    category: Literal["Right-Sizing", "Commitment Arbitrage", "Elasticity", "Storage", "Service Modernization"]
    monthly_savings_inr: float
    risk_level: Literal["Low", "Medium", "High"]
    rationale: str
    action: str


class HybridCommitmentPlan(BaseModel):
    tier_code: str
    tier_label: str
    reserved_base_instances: int
    peak_burst_on_demand_instances: int
    reserved_monthly_cost_inr: float
    burst_on_demand_monthly_cost_inr: float
    combined_compute_monthly_cost_inr: float
    pure_on_demand_compute_cost_inr: float
    hybrid_savings_inr: float


class CloudOptResponse(BaseModel):
    current_monthly_cost_inr: float
    optimized_monthly_cost_inr: float
    monthly_savings_inr: float
    annual_savings_inr: float
    savings_pct: float
    current_average_utilization_pct: float
    optimized_average_utilization_pct: float
    unused_storage_gb: float
    recommended_architecture: RecommendationResult
    hybrid_commitment_plan: HybridCommitmentPlan
    findings: list[OptimizationFinding]


# RepoLens Schemas
class ManifestFileInput(BaseModel):
    path: str = Field(min_length=1, max_length=260)
    content: str = Field(max_length=65_536)


class RepoLensRequest(BaseModel):
    github_url: str | None = Field(default=None, max_length=300)
    manifest_files: list[ManifestFileInput] = Field(default_factory=list, max_length=12)
    expected_users: int = Field(default=250, ge=1, le=10_000_000)
    expected_peak_rps: float = Field(default=180.0, ge=1.0, le=100_000.0)
    requires_campus_data: bool = False


class DetectedComponent(BaseModel):
    name: str
    category: Literal["Runtime", "Framework", "Database", "Cache & Queue", "Container & Infra"]
    evidence_source: str


class RepoLensResponse(BaseModel):
    source_mode: Literal["github_api", "manifest_upload"]
    repository_identifier: str
    files_inspected: list[str]
    primary_runtime: str
    detected_components: list[DetectedComponent]
    inferred_os_control_required: bool
    os_control_reasons: list[str]
    architecture_pattern: str
    deployment_readiness_notes: list[str]
    synthesized_estimate: EstimateResponse


# Scenario Studio Schemas
class ScenarioCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=140)
    description: str | None = Field(default=None, max_length=1000)
    source_module: Literal["architect", "repolens", "cloudopt", "elasticity"] = "architect"
    is_public: bool = True
    workload: WorkloadInput


class ScenarioUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=140)
    description: str | None = Field(default=None, max_length=1000)
    is_public: bool | None = None
    workload: WorkloadInput | None = None


class ScenarioSummaryResponse(BaseModel):
    id: uuid.UUID
    share_slug: str
    title: str
    description: str | None
    source_module: str
    is_public: bool
    active_users: int
    peak_rps: float
    avg_rps: float
    storage_gb: float
    data_out_gb: float
    requires_os_control: bool
    requires_campus_data: bool
    recommended_service_model: str
    recommended_deployment_model: str
    optimal_monthly_cost_inr: float
    evaluation_count: int = 1
    created_at: datetime
    updated_at: datetime


class ScenarioDetailResponse(ScenarioSummaryResponse):
    hourly_traffic_rps: list[float]
    evaluation: dict[str, Any]


class ScenarioCreatedResponse(ScenarioDetailResponse):
    edit_token: str = Field(
        description="Cryptographically random edit token returned once at creation; required in X-Scenario-Edit-Token for PATCH and DELETE."
    )


class ComparisonSetCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=140)
    scenario_ids: list[uuid.UUID] = Field(min_length=2, max_length=4)

    @field_validator("scenario_ids")
    @classmethod
    def _ensure_unique_ids(cls, ids: list[uuid.UUID]) -> list[uuid.UUID]:
        if len(set(ids)) != len(ids):
            raise ValueError("scenario_ids in a comparison set must be distinct.")
        return ids


class ComparisonSetResponse(BaseModel):
    id: uuid.UUID
    share_slug: str
    title: str
    created_at: datetime
    scenarios: list[ScenarioDetailResponse]
