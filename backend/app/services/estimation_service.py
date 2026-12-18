"""Stateless orchestration service combining all deterministic estimation engines."""

from app.ai.narrator import build_executive_advisory_summary
from app.core.pricing_config import OFFICIAL_CATALOG, OfficialCloudwiseCatalog
from app.engines.breakeven.analyzer import run_breakeven_analysis
from app.engines.cost.calculator import calculate_all_model_costs
from app.engines.recommendation.advisor import generate_architecture_recommendation
from app.schemas.common import WorkloadInput
from app.schemas.estimation import EstimateResponse


def evaluate_workload_estimate(
    workload: WorkloadInput,
    catalog: OfficialCloudwiseCatalog = OFFICIAL_CATALOG,
) -> EstimateResponse:
    """Execute Cost, Recommendation, Elasticity, Break-Even, and Narrative synthesis."""
    cost_bundle = calculate_all_model_costs(workload, catalog=catalog)
    recommendation = generate_architecture_recommendation(workload, cost_bundle, catalog=catalog)
    breakeven = run_breakeven_analysis(cost_bundle, catalog=catalog)

    # Choose matching elasticity simulation preview for the recommended or best elastic option
    if recommendation.recommended_service_key == "paas":
        preview_sim = cost_bundle.simulations_by_code["paas"]
    else:
        best_od_tier = min(cost_bundle.iaas_on_demand_tiers, key=lambda t: t.total_monthly_cost_inr)
        preview_sim = cost_bundle.simulations_by_code[best_od_tier.tier_code]

    peak = float(cost_bundle.peak_rps)
    avg = float(cost_bundle.average_rps)
    min_rps = min(workload.hourly_traffic_rps) if workload.hourly_traffic_rps else 0.0
    ratio = round(peak / avg, 2) if avg > 0 else 1.0

    advisory = build_executive_advisory_summary(workload, recommendation, breakeven)

    return EstimateResponse(
        workload=workload,
        workload_metrics={
            "peak_rps": round(peak, 2),
            "average_rps": round(avg, 2),
            "min_rps": round(min_rps, 2),
            "peak_to_average_ratio": ratio,
            "monthly_hours": float(catalog.parameters.monthly_hours),
        },
        recommendation=recommendation,
        cost_comparison=cost_bundle.cost_comparison,
        iaas_on_demand_tiers=cost_bundle.iaas_on_demand_tiers,
        iaas_reserved_tiers=cost_bundle.iaas_reserved_tiers,
        elasticity_preview=preview_sim,
        breakeven=breakeven,
        assumptions=cost_bundle.documented_assumptions,
        advisory_summary=advisory,
    )
