/** Shared TypeScript contracts aligned with CLOUDWISE FastAPI Pydantic schemas. */

export interface DatabaseStatus {
  configured: boolean;
  connected: boolean;
  dialect: string;
  latency_ms: number | null;
  detail: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  environment: string;
  problem_number: number;
  roll_number: string | null;
  roll_number_configured: boolean;
  commit_hash: string | null;
  commit_hash_resolved: boolean;
  database: DatabaseStatus;
  timestamp: string;
}

export interface TierRate {
  code: string;
  label: string;
  hourly_rate_inr: number;
  reserved_hourly_rate_inr: number;
  capacity_rps: number;
  effective_capacity_rps_at_target: number;
}

export interface SystemCatalogResponse {
  currency: string;
  currency_symbol: string;
  parameters: {
    target_utilization_pct: number;
    minimum_instances: number;
    scale_up_delay_hours: number;
    monthly_hours: number;
    simulation_hours: number;
  };
  iaas_tiers: TierRate[];
  reserved_discount_pct: number;
  reserved_committed_hours: number;
  paas: {
    hourly_rate_inr: number;
    capacity_rps_per_instance: number;
    effective_capacity_rps_at_target: number;
  };
  saas: {
    monthly_rate_per_user_inr: number;
    unlimited_capacity: boolean;
  };
  on_premise: {
    initial_hardware_cost_inr: number;
    amortization_months: number;
    monthly_amortized_capex_inr: number;
    monthly_upkeep_inr: number;
    monthly_base_per_node_inr: number;
    capacity_rps_per_node: number;
    effective_capacity_rps_at_target: number;
  };
  storage_per_gb_month_inr: number;
  data_transfer_out_per_gb_inr: number;
  documented_assumptions: string[];
}

export interface WorkloadInput {
  users: number;
  hourly_traffic_rps: number[];
  storage_gb: number;
  data_out_gb: number;
  requires_os_control: boolean;
  requires_campus_data: boolean;
}

export interface HourlySimulationPoint {
  hour: number;
  demand_rps: number;
  desired_instances: number;
  active_instances: number;
  fixed_instances: number;
  pending_scale_up_instances: number;
  provisioned_capacity_rps: number;
  fixed_capacity_rps: number;
  target_capacity_rps: number;
  idle_capacity_rps: number;
  utilization_pct: number;
  unserved_rps: number;
  sla_breach: boolean;
  headroom_absorbed_spike: boolean;
  hourly_compute_cost_inr: number;
}

export interface ElasticitySimulationResult {
  model_code: string;
  model_label: string;
  hourly_rate_inr: number;
  instance_capacity_rps: number;
  target_utilization_pct: number;
  minimum_instances: number;
  scale_up_delay_hours: number;
  monthly_hours: number;
  peak_rps: number;
  average_rps: number;
  min_rps: number;
  peak_to_average_ratio: number;
  total_instance_hours_24h: number;
  monthly_instance_hours_720h: number;
  daily_compute_cost_inr: number;
  monthly_compute_cost_inr: number;
  fixed_peak_instances: number;
  fixed_monthly_instance_hours_720h: number;
  fixed_monthly_compute_cost_inr: number;
  fixed_reserved_monthly_compute_cost_inr: number;
  elastic_vs_fixed_savings_inr: number;
  elastic_vs_fixed_savings_pct: number;
  fixed_overprovisioning_waste_inr: number;
  elastic_overprovisioning_waste_inr: number;
  average_utilization_pct: number;
  peak_utilization_pct: number;
  sla_breach_hours: number;
  headroom_spike_hours: number;
  total_unserved_rps: number;
  scale_events_count: number;
  hourly_points: HourlySimulationPoint[];
}

export interface ElasticitySimulationRequest {
  hourly_traffic_rps: number[];
  compute_option: "iaas_small" | "iaas_medium" | "iaas_large" | "paas";
  target_utilization: number;
  minimum_instances: number;
  scale_up_delay_hours: number;
}

export interface TierCostSubBreakdown {
  tier_code: string;
  tier_label: string;
  hourly_rate_inr: number;
  effective_hourly_rate_inr: number;
  capacity_rps: number;
  peak_instances: number;
  monthly_instance_hours: number;
  compute_cost_inr: number;
  storage_cost_inr: number;
  data_transfer_cost_inr: number;
  total_monthly_cost_inr: number;
  sla_breach_hours: number;
}

export interface ModelCostBreakdown {
  model_key: "on_demand_iaas" | "reserved_iaas" | "paas" | "saas" | "on_premise";
  model_label: string;
  selected_tier: string | null;
  compute_cost_inr: number;
  storage_cost_inr: number;
  data_transfer_cost_inr: number;
  upkeep_cost_inr: number;
  amortized_capex_inr: number;
  initial_capex_inr: number;
  total_monthly_cost_inr: number;
  annualized_cost_inr: number;
  provisioned_peak_instances: number | null;
  monthly_instance_hours: number | null;
  capacity_sufficient: boolean;
  eligible_for_constraints: boolean;
  constraint_note: string | null;
  notes: string[];
}

export interface DisqualifiedOption {
  option: string;
  category: "service_model" | "deployment_model";
  reason: string;
}

export interface RecommendationResult {
  recommended_service_model: string;
  recommended_service_key: string;
  recommended_deployment_model: "Public Cloud" | "Private / On-Premise" | "Hybrid Cloud";
  recommended_instance_tier: string | null;
  estimated_monthly_cost_inr: number;
  runner_up_service_model: string | null;
  runner_up_monthly_cost_inr: number | null;
  monthly_savings_vs_runner_up_inr: number;
  confidence_score: number;
  workload_classification: string;
  decision_trace: string[];
  disqualified_options: DisqualifiedOption[];
}

export interface BreakEvenPoint {
  month: number;
  on_premise_cumulative_inr: number;
  on_demand_iaas_cumulative_inr: number;
  reserved_iaas_cumulative_inr: number;
  paas_cumulative_inr: number;
  saas_cumulative_inr: number;
}

export interface BreakEvenAnalysisResult {
  horizon_months: number;
  on_premise_initial_capex_inr: number;
  on_premise_monthly_recurring_inr: number;
  breakeven_month_vs_on_demand_iaas: number | null;
  breakeven_month_vs_reserved_iaas: number | null;
  breakeven_month_vs_paas: number | null;
  breakeven_month_vs_saas: number | null;
  saas_user_threshold_vs_paas: number | null;
  summary: string;
  trajectory: BreakEvenPoint[];
}

export interface EstimateResponse {
  workload: WorkloadInput;
  workload_metrics: {
    peak_rps: number;
    average_rps: number;
    min_rps: number;
    peak_to_average_ratio: number;
    monthly_hours: number;
  };
  recommendation: RecommendationResult;
  cost_comparison: ModelCostBreakdown[];
  iaas_on_demand_tiers: TierCostSubBreakdown[];
  iaas_reserved_tiers: TierCostSubBreakdown[];
  elasticity_preview: ElasticitySimulationResult;
  breakeven: BreakEvenAnalysisResult;
  assumptions: string[];
  advisory_summary: string;
}

export interface CloudOptRequest {
  current_model: "on_demand_iaas" | "reserved_iaas" | "paas" | "saas" | "on_premise";
  current_tier: "iaas_small" | "iaas_medium" | "iaas_large";
  provisioned_static_instances: number;
  users: number;
  hourly_traffic_rps: number[];
  provisioned_storage_gb: number;
  used_storage_gb: number;
  data_out_gb: number;
  requires_os_control: boolean;
  requires_campus_data: boolean;
}

export interface OptimizationFinding {
  id: string;
  title: string;
  category: "Right-Sizing" | "Commitment Arbitrage" | "Elasticity" | "Storage" | "Service Modernization";
  monthly_savings_inr: number;
  risk_level: "Low" | "Medium" | "High";
  rationale: string;
  action: string;
}

export interface HybridCommitmentPlan {
  tier_code: string;
  tier_label: string;
  reserved_base_instances: number;
  peak_burst_on_demand_instances: number;
  reserved_monthly_cost_inr: number;
  burst_on_demand_monthly_cost_inr: number;
  combined_compute_monthly_cost_inr: number;
  pure_on_demand_compute_cost_inr: number;
  hybrid_savings_inr: number;
}

export interface CloudOptResponse {
  current_monthly_cost_inr: number;
  optimized_monthly_cost_inr: number;
  monthly_savings_inr: number;
  annual_savings_inr: number;
  savings_pct: number;
  current_average_utilization_pct: number;
  optimized_average_utilization_pct: number;
  unused_storage_gb: number;
  recommended_architecture: RecommendationResult;
  hybrid_commitment_plan: HybridCommitmentPlan;
  findings: OptimizationFinding[];
}

export interface ManifestFileInput {
  path: string;
  content: string;
}

export interface RepoLensRequest {
  github_url?: string | null;
  manifest_files?: ManifestFileInput[];
  expected_users: number;
  expected_peak_rps: number;
  requires_campus_data: boolean;
}

export interface DetectedComponent {
  name: string;
  category: "Runtime" | "Framework" | "Database" | "Cache & Queue" | "Container & Infra";
  evidence_source: string;
}

export interface RepoLensResponse {
  source_mode: "github_api" | "manifest_upload";
  repository_identifier: string;
  files_inspected: string[];
  primary_runtime: string;
  detected_components: DetectedComponent[];
  inferred_os_control_required: boolean;
  os_control_reasons: string[];
  architecture_pattern: string;
  deployment_readiness_notes: string[];
  synthesized_estimate: EstimateResponse;
}

export interface ScenarioCreateRequest {
  title: string;
  description?: string | null;
  source_module: "architect" | "repolens" | "cloudopt" | "elasticity";
  is_public: boolean;
  workload: WorkloadInput;
}

export interface ScenarioUpdateRequest {
  title?: string | null;
  description?: string | null;
  is_public?: boolean | null;
  workload?: WorkloadInput | null;
}

export interface ScenarioSummaryResponse {
  id: string;
  share_slug: string;
  title: string;
  description: string | null;
  source_module: string;
  is_public: boolean;
  active_users: number;
  peak_rps: number;
  avg_rps: number;
  storage_gb: number;
  data_out_gb: number;
  requires_os_control: boolean;
  requires_campus_data: boolean;
  recommended_service_model: string;
  recommended_deployment_model: string;
  optimal_monthly_cost_inr: number;
  evaluation_count?: number;
  created_at: string;
  updated_at: string;
}

export interface ScenarioDetailResponse extends ScenarioSummaryResponse {
  hourly_traffic_rps: number[];
  evaluation: EstimateResponse;
}

export interface ScenarioCreatedResponse extends ScenarioDetailResponse {
  edit_token: string;
}

export interface ComparisonSetCreateRequest {
  title: string;
  scenario_ids: string[];
}

export interface ComparisonSetResponse {
  id: string;
  share_slug: string;
  title: string;
  created_at: string;
  scenarios: ScenarioDetailResponse[];
}
