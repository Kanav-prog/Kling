"""Advisory Narrative Layer (`app.ai`).

Architectural Guardrail:
- AI / narrative synthesis is strictly downstream of the deterministic engines.
- It never computes, alters, or overrides numerical cost or simulation figures.
- Secrets and credentials are never passed to this boundary.
"""

from app.schemas.common import WorkloadInput
from app.schemas.estimation import BreakEvenAnalysisResult, RecommendationResult


def build_executive_advisory_summary(
    workload: WorkloadInput,
    recommendation: RecommendationResult,
    breakeven: BreakEvenAnalysisResult,
) -> str:
    """Generate a concise, deterministic executive brief strictly from verified engine outputs."""
    constraints: list[str] = []
    if workload.requires_os_control:
        constraints.append("kernel/OS control required")
    if workload.requires_campus_data:
        constraints.append("campus data residency enforced")
    constraint_clause = f" under {', '.join(constraints)}" if constraints else " with unconstrained cloud eligibility"

    runner_clause = (
        f", outperforming {recommendation.runner_up_service_model} by ₹{recommendation.monthly_savings_vs_runner_up_inr:,.2f}/month"
        if recommendation.runner_up_service_model and recommendation.monthly_savings_vs_runner_up_inr > 0
        else ""
    )

    return (
        f"For {workload.users:,} active users ({recommendation.workload_classification.lower()}{constraint_clause}), "
        f"CLOUDWISE recommends {recommendation.recommended_service_model} deployed via {recommendation.recommended_deployment_model} "
        f"at ₹{recommendation.estimated_monthly_cost_inr:,.2f}/month{runner_clause}. "
        f"{breakeven.summary}"
    )
