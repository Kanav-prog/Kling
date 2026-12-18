"""Explainable Service-Model and Deployment-Model Recommendation Engine."""

from decimal import Decimal

from app.core.pricing_config import OFFICIAL_CATALOG, OfficialCloudwiseCatalog
from app.engines.cost.calculator import CostEvaluationBundle
from app.schemas.common import WorkloadInput
from app.schemas.estimation import DisqualifiedOption, ModelCostBreakdown, RecommendationResult


def _classify_workload(peak_rps: Decimal, avg_rps: Decimal) -> tuple[str, float]:
    if peak_rps <= Decimal("0"):
        return ("Idle / Minimal Baseline", 1.0)
    ratio = float(peak_rps / avg_rps) if avg_rps > Decimal("0") else 1.0
    if ratio >= 2.4:
        return ("Spiky / Diurnal Burst", round(ratio, 2))
    if ratio >= 1.5:
        return ("Variable Diurnal Traffic", round(ratio, 2))
    return ("Steady / Predictable Baseline", round(ratio, 2))


def generate_architecture_recommendation(
    workload: WorkloadInput,
    cost_bundle: CostEvaluationBundle,
    catalog: OfficialCloudwiseCatalog = OFFICIAL_CATALOG,
) -> RecommendationResult:
    """Deterministically select and explain the optimal service and deployment models."""
    by_key: dict[str, ModelCostBreakdown] = {m.model_key: m for m in cost_bundle.cost_comparison}
    workload_class, peak_to_avg = _classify_workload(cost_bundle.peak_rps, cost_bundle.average_rps)

    disqualified: list[DisqualifiedOption] = []
    trace: list[str] = [
        f"Workload profile classified as '{workload_class}' (Peak {float(cost_bundle.peak_rps):.1f} RPS, Avg {float(cost_bundle.average_rps):.1f} RPS, Peak-to-Avg {peak_to_avg:.2f}×, {workload.users:,} active users)."
    ]

    if workload.requires_os_control:
        disqualified.append(
            DisqualifiedOption(
                option="Turnkey SaaS",
                category="service_model",
                reason="Workload requires OS/kernel-level control, custom daemons, or privileged system access.",
            )
        )
        disqualified.append(
            DisqualifiedOption(
                option="Managed PaaS",
                category="service_model",
                reason="Managed PaaS abstracts the underlying host OS and restricts privileged kernel customization.",
            )
        )
        trace.append("OS control constraint active: disqualified Turnkey SaaS and Managed PaaS.")

    # Deployment model + candidate service model evaluation
    if workload.requires_campus_data:
        disqualified.append(
            DisqualifiedOption(
                option="Public Cloud",
                category="deployment_model",
                reason="Campus data residency policy prohibits storing primary institutional data exclusively in public cloud.",
            )
        )
        if not workload.requires_os_control:
            disqualified.append(
                DisqualifiedOption(
                    option="Turnkey SaaS",
                    category="service_model",
                    reason="Third-party SaaS cannot satisfy strict on-campus primary data residency.",
                )
            )

        single_node_target_rps = float(
            Decimal(catalog.rate_card.on_premise.capacity_rps_per_node) * catalog.parameters.target_utilization
        )
        peak_val = float(cost_bundle.peak_rps)

        # Evaluate Private / On-Premise vs Hybrid Cloud (On-Premise data plane + Public Cloud stateless burst)
        if peak_val > single_node_target_rps and peak_to_avg >= 1.8:
            deployment_model = "Hybrid Cloud"
            trace.append(
                f"Campus data residency required while peak traffic ({peak_val:.1f} RPS) exceeds single campus node 70% target ({single_node_target_rps:.0f} RPS) with {peak_to_avg:.2f}× burstiness: selected Hybrid Cloud (campus data store + elastic cloud stateless tier)."
            )
            # For the elastic burst compute layer, choose IaaS if OS control required, else PaaS/IaaS lowest cost
            burst_candidates = (
                [by_key["on_demand_iaas"], by_key["on_premise"]]
                if workload.requires_os_control
                else [by_key["paas"], by_key["on_demand_iaas"], by_key["on_premise"]]
            )
            best = min(burst_candidates, key=lambda c: c.total_monthly_cost_inr)
            sorted_candidates = sorted(burst_candidates, key=lambda c: c.total_monthly_cost_inr)
        else:
            deployment_model = "Private / On-Premise"
            best = by_key["on_premise"]
            sorted_candidates = [by_key["on_premise"], by_key["reserved_iaas"]]
            trace.append(
                f"Campus data residency required and demand fits campus infrastructure economically: selected Private / On-Premise ({best.selected_tier})."
            )
    else:
        # Public / Hybrid / On-Premise unconstrained by campus residency
        eligible_models = [m for m in cost_bundle.cost_comparison if m.eligible_for_constraints]
        sorted_candidates = sorted(eligible_models, key=lambda m: m.total_monthly_cost_inr)
        best = sorted_candidates[0]

        if best.model_key == "on_premise":
            if peak_to_avg >= 2.0:
                deployment_model = "Hybrid Cloud"
                trace.append(
                    "On-Premise has lowest amortized 36-month run-rate, while high diurnal burstiness favors Hybrid Cloud burst protection."
                )
            else:
                deployment_model = "Private / On-Premise"
                trace.append(
                    "High, steady utilization makes amortized 36-month On-Premise infrastructure more economical than metered public cloud."
                )
        else:
            deployment_model = "Public Cloud"
            trace.append(
                f"No campus residency lock-in: Public Cloud eliminates ₹{by_key['on_premise'].initial_capex_inr:,.0f} upfront hardware CapEx and aligns spend with actual demand."
            )

    runner_up = sorted_candidates[1] if len(sorted_candidates) > 1 else None
    savings_vs_runner_up = (
        round(max(0.0, runner_up.total_monthly_cost_inr - best.total_monthly_cost_inr), 2)
        if runner_up is not None
        else 0.0
    )

    trace.append(
        f"Selected '{best.model_label}' at ₹{best.total_monthly_cost_inr:,.2f}/month"
        + (
            f" — saving ₹{savings_vs_runner_up:,.2f}/month vs runner-up '{runner_up.model_label}' (₹{runner_up.total_monthly_cost_inr:,.2f}/month)."
            if runner_up
            else "."
        )
    )

    if best.model_key == "reserved_iaas":
        trace.append(
            "Sustained baseline load makes the 40% Reserved IaaS commitment cheaper than hourly On-Demand scaling."
        )
    elif best.model_key == "paas":
        trace.append(
            "Managed PaaS (₹6/hr per 150-RPS instance) matches IaaS unit RPS economics (₹0.04/RPS-hr) while removing OS administration overhead."
        )
    elif best.model_key == "saas":
        trace.append(
            f"Low user seat count ({workload.users} users) makes ₹150/user/month SaaS cheaper than maintaining dedicated compute and storage."
        )
    elif best.model_key == "on_demand_iaas":
        trace.append(
            f"Variable demand ({peak_to_avg:.2f}× peak-to-average) rewards hourly elastic scaling over 720-hour static commitments."
        )

    # Deterministic confidence score derived from cost separation margin & SLA sufficiency
    margin_ratio = (
        (savings_vs_runner_up / runner_up.total_monthly_cost_inr)
        if (runner_up and runner_up.total_monthly_cost_inr > 0)
        else 0.15
    )
    confidence = min(98, max(72, int(76 + margin_ratio * 65 + (4 if best.capacity_sufficient else -8))))

    return RecommendationResult(
        recommended_service_model=best.model_label,
        recommended_service_key=best.model_key,
        recommended_deployment_model=deployment_model,
        recommended_instance_tier=best.selected_tier,
        estimated_monthly_cost_inr=best.total_monthly_cost_inr,
        runner_up_service_model=runner_up.model_label if runner_up else None,
        runner_up_monthly_cost_inr=runner_up.total_monthly_cost_inr if runner_up else None,
        monthly_savings_vs_runner_up_inr=savings_vs_runner_up,
        confidence_score=confidence,
        workload_classification=workload_class,
        decision_trace=trace,
        disqualified_options=disqualified,
    )
