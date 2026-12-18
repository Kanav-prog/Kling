"""Deterministic Infrastructure Cost Optimization Engine (CloudOpt).

Identifies:
1. Static over-provisioning waste vs dynamic auto-scaling
2. Instance tier right-sizing (Small vs Medium vs Large granularity)
3. Exact mathematical Reserved Base + On-Demand Burst split (duty-cycle > 60% = ≥15h/day)
4. Over-allocated storage waste (₹2/GB/month)
5. Service-model modernization (IaaS -> PaaS / SaaS when constraints allow)
"""

from decimal import Decimal, ROUND_HALF_UP

from app.core.pricing_config import OFFICIAL_CATALOG, OfficialCloudwiseCatalog
from app.engines.cost.calculator import calculate_all_model_costs
from app.engines.elasticity.simulator import run_elasticity_simulation
from app.engines.recommendation.advisor import generate_architecture_recommendation
from app.schemas.common import WorkloadInput
from app.schemas.estimation import (
    CloudOptRequest,
    CloudOptResponse,
    HybridCommitmentPlan,
    OptimizationFinding,
)


def _q2(value: Decimal) -> float:
    return float(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def _compute_optimal_hybrid_plan(
    hourly_traffic_rps: list[float],
    catalog: OfficialCloudwiseCatalog,
) -> HybridCommitmentPlan:
    """Compute exact minimum-cost Reserved base + On-Demand burst split across IaaS tiers.

    Because Reserved IaaS grants a 40% discount across 24h (0.60 * 24 = 14.4h equivalent),
    any instance slot utilized >= 15 hours/day is strictly cheaper as Reserved IaaS,
    while slots active <= 14 hours/day are strictly cheaper as On-Demand burst.
    """
    rc = catalog.rate_card
    days = catalog.assumptions.days_per_month
    discount_mult = Decimal("1.00") - rc.reserved_iaas.discount_fraction

    best_plan: HybridCommitmentPlan | None = None

    for tier in rc.iaas_tiers:
        sim = run_elasticity_simulation(
            hourly_traffic_rps=hourly_traffic_rps,
            compute_option=tier.code,
            catalog=catalog,
        )
        hourly_counts = [p.active_instances for p in sim.hourly_points]
        max_inst = max(hourly_counts)
        pure_od_cost = Decimal(sum(hourly_counts) * days) * tier.hourly_rate_inr

        best_r = 0
        best_combined = pure_od_cost
        best_res_cost = Decimal("0")
        best_burst_cost = pure_od_cost

        for r_base in range(0, max_inst + 1):
            res_monthly = Decimal(r_base * catalog.parameters.monthly_hours) * (tier.hourly_rate_inr * discount_mult)
            burst_hours_daily = sum(max(0, c - r_base) for c in hourly_counts)
            burst_monthly = Decimal(burst_hours_daily * days) * tier.hourly_rate_inr
            combined = res_monthly + burst_monthly
            if combined < best_combined:
                best_combined = combined
                best_r = r_base
                best_res_cost = res_monthly
                best_burst_cost = burst_monthly

        candidate = HybridCommitmentPlan(
            tier_code=tier.code,
            tier_label=tier.label,
            reserved_base_instances=best_r,
            peak_burst_on_demand_instances=max(0, max_inst - best_r),
            reserved_monthly_cost_inr=_q2(best_res_cost),
            burst_on_demand_monthly_cost_inr=_q2(best_burst_cost),
            combined_compute_monthly_cost_inr=_q2(best_combined),
            pure_on_demand_compute_cost_inr=_q2(pure_od_cost),
            hybrid_savings_inr=_q2(max(Decimal("0"), pure_od_cost - best_combined)),
        )
        if best_plan is None or candidate.combined_compute_monthly_cost_inr < best_plan.combined_compute_monthly_cost_inr:
            best_plan = candidate

    assert best_plan is not None
    return best_plan


def analyze_infrastructure_optimization(
    request: CloudOptRequest,
    catalog: OfficialCloudwiseCatalog = OFFICIAL_CATALOG,
) -> CloudOptResponse:
    """Compare existing provisioned deployment against optimal right-sized architecture."""
    rc = catalog.rate_card
    params = catalog.parameters

    prov_storage = Decimal(str(request.provisioned_storage_gb))
    used_storage = min(prov_storage, Decimal(str(request.used_storage_gb)))
    unused_storage = max(Decimal("0"), prov_storage - used_storage)
    data_out = Decimal(str(request.data_out_gb))

    current_storage_cost = prov_storage * rc.storage_per_gb_month_inr
    rightsized_storage_cost = (used_storage * Decimal("1.15")).quantize(Decimal("0.01")) * rc.storage_per_gb_month_inr
    if rightsized_storage_cost > current_storage_cost:
        rightsized_storage_cost = current_storage_cost
    transfer_cost = data_out * rc.data_transfer_out_per_gb_inr

    demands = [Decimal(str(max(0.0, x))) for x in request.hourly_traffic_rps]
    avg_demand = sum(demands) / Decimal("24")

    # Compute current baseline spend honestly from current deployment parameters
    if request.current_model == "on_demand_iaas":
        tier = rc.get_iaas_tier(request.current_tier)
        current_compute = Decimal(request.provisioned_static_instances * params.monthly_hours) * tier.hourly_rate_inr
        current_cap_rps = Decimal(request.provisioned_static_instances * tier.capacity_rps)
        current_total = current_compute + current_storage_cost + transfer_cost
    elif request.current_model == "reserved_iaas":
        tier = rc.get_iaas_tier(request.current_tier)
        disc = Decimal("1.00") - rc.reserved_iaas.discount_fraction
        current_compute = (
            Decimal(request.provisioned_static_instances * params.monthly_hours) * tier.hourly_rate_inr * disc
        )
        current_cap_rps = Decimal(request.provisioned_static_instances * tier.capacity_rps)
        current_total = current_compute + current_storage_cost + transfer_cost
    elif request.current_model == "paas":
        current_compute = (
            Decimal(request.provisioned_static_instances * params.monthly_hours) * rc.paas.hourly_rate_inr
        )
        current_cap_rps = Decimal(request.provisioned_static_instances * rc.paas.capacity_rps_per_instance)
        current_total = current_compute + current_storage_cost + transfer_cost
    elif request.current_model == "saas":
        current_compute = Decimal(request.users) * rc.saas.monthly_rate_per_user_inr
        current_cap_rps = max(Decimal("1"), max(demands))
        current_total = current_compute
    else:
        current_compute = Decimal(request.provisioned_static_instances) * rc.on_premise.monthly_base_cost_per_node_inr
        current_cap_rps = Decimal(request.provisioned_static_instances * rc.on_premise.capacity_rps_per_node)
        current_total = current_compute + current_storage_cost + transfer_cost

    current_avg_util = (
        (avg_demand / current_cap_rps * Decimal("100")) if current_cap_rps > Decimal("0") else Decimal("0")
    )

    # Evaluate right-sized workload with 15% safety buffer on used storage
    buffered_storage_gb = float(min(prov_storage, (used_storage * Decimal("1.15")).quantize(Decimal("0.01"))))
    optimized_workload = WorkloadInput(
        users=request.users,
        hourly_traffic_rps=request.hourly_traffic_rps,
        storage_gb=buffered_storage_gb,
        data_out_gb=request.data_out_gb,
        requires_os_control=request.requires_os_control,
        requires_campus_data=request.requires_campus_data,
    )
    cost_bundle = calculate_all_model_costs(optimized_workload, catalog=catalog)
    recommendation = generate_architecture_recommendation(optimized_workload, cost_bundle, catalog=catalog)
    hybrid_plan = _compute_optimal_hybrid_plan(request.hourly_traffic_rps, catalog=catalog)

    # Check if Hybrid Reserved+Burst IaaS beats single-mode recommendation when eligible
    hybrid_total = (
        Decimal(str(hybrid_plan.combined_compute_monthly_cost_inr))
        + Decimal(str(buffered_storage_gb)) * rc.storage_per_gb_month_inr
        + transfer_cost
    )
    rec_cost = Decimal(str(recommendation.estimated_monthly_cost_inr))
    if (not request.requires_campus_data) and hybrid_total < rec_cost:
        optimized_monthly = hybrid_total
    else:
        optimized_monthly = rec_cost

    if optimized_monthly > current_total:
        optimized_monthly = current_total

    monthly_savings = max(Decimal("0"), current_total - optimized_monthly)
    annual_savings = monthly_savings * Decimal("12")
    savings_pct = (monthly_savings / current_total * Decimal("100")) if current_total > Decimal("0") else Decimal("0")

    opt_sim = cost_bundle.simulations_by_code.get("paas") or cost_bundle.simulations_by_code["iaas_small"]

    findings: list[OptimizationFinding] = []

    # Finding 1: Static to Auto-Scaled Elasticity & Right-Sizing
    if request.current_model in ("on_demand_iaas", "reserved_iaas", "paas"):
        best_od = min(cost_bundle.iaas_on_demand_tiers, key=lambda t: t.compute_cost_inr)
        elastic_delta = max(Decimal("0"), current_compute - Decimal(str(best_od.compute_cost_inr)))
        if elastic_delta > Decimal("0"):
            findings.append(
                OptimizationFinding(
                    id="OPT-ELASTIC-RIGHTSIZE",
                    title=f"Replace static {request.provisioned_static_instances}-instance provisioning with auto-scaled {best_od.tier_label}",
                    category="Elasticity",
                    monthly_savings_inr=_q2(elastic_delta),
                    risk_level="Low",
                    rationale=(
                        f"Current cluster averages {_q2(current_avg_util)}% utilization across 720 hours. "
                        f"Dynamic scaling at 70% target utilization reduces monthly compute from ₹{_q2(current_compute):,.2f} to ₹{best_od.compute_cost_inr:,.2f}."
                    ),
                    action=f"Configure horizontal auto-scaling on {best_od.tier_label} ({best_od.capacity_rps} RPS/instance) with min 1 instance.",
                )
            )

    # Finding 2: Hybrid Reserved Base + On-Demand Burst Commitment Arbitrage
    if (not request.requires_campus_data) and hybrid_plan.hybrid_savings_inr > 0:
        findings.append(
            OptimizationFinding(
                id="OPT-HYBRID-RESERVED",
                title=f"Commit {hybrid_plan.reserved_base_instances} × {hybrid_plan.tier_label} Reserved base + On-Demand spike burst",
                category="Commitment Arbitrage",
                monthly_savings_inr=hybrid_plan.hybrid_savings_inr,
                risk_level="Low",
                rationale=(
                    "Any baseline instance slot active ≥15 hours/day (>60% duty cycle) costs less under the 40% Reserved discount "
                    "while diurnal peaks remain on hourly On-Demand instances."
                ),
                action=(
                    f"Reserve {hybrid_plan.reserved_base_instances} {hybrid_plan.tier_label} instance(s) for ₹{hybrid_plan.reserved_monthly_cost_inr:,.2f}/mo "
                    f"and auto-scale up to +{hybrid_plan.peak_burst_on_demand_instances} burst instance(s)."
                ),
            )
        )

    # Finding 3: Unused Persistent Storage Reclamation
    storage_savings = max(Decimal("0"), current_storage_cost - Decimal(str(buffered_storage_gb)) * rc.storage_per_gb_month_inr)
    if storage_savings > Decimal("0"):
        findings.append(
            OptimizationFinding(
                id="OPT-STORAGE-TRIM",
                title=f"Reclaim {_q2(unused_storage):,.0f} GB of unutilized block/object storage",
                category="Storage",
                monthly_savings_inr=_q2(storage_savings),
                risk_level="Low",
                rationale=(
                    f"Only {request.used_storage_gb:,.0f} GB of {request.provisioned_storage_gb:,.0f} GB provisioned storage is active. "
                    f"Right-sizing to {buffered_storage_gb:,.0f} GB (including a 15% growth buffer) saves ₹2/GB/month."
                ),
                action=f"Shrink over-allocated volumes to {buffered_storage_gb:,.0f} GB and enable automated snapshot lifecycle policies.",
            )
        )

    # Finding 4: Service-Model Modernization
    if (not request.requires_os_control) and (not request.requires_campus_data) and request.current_model != recommendation.recommended_service_key:
        mod_delta = max(Decimal("0"), current_total - rec_cost)
        if mod_delta > Decimal("0"):
            findings.append(
                OptimizationFinding(
                    id="OPT-MODEL-SHIFT",
                    title=f"Transition workload to {recommendation.recommended_service_model}",
                    category="Service Modernization",
                    monthly_savings_inr=_q2(mod_delta),
                    risk_level="Medium",
                    rationale=(
                        f"Workload does not require kernel-level OS control or campus-only data residency, unlocking "
                        f"{recommendation.recommended_service_model} at ₹{recommendation.estimated_monthly_cost_inr:,.2f}/month."
                    ),
                    action=f"Migrate stateless application tier to {recommendation.recommended_service_model} ({recommendation.recommended_deployment_model}).",
                )
            )

    findings.sort(key=lambda f: f.monthly_savings_inr, reverse=True)

    return CloudOptResponse(
        current_monthly_cost_inr=_q2(current_total),
        optimized_monthly_cost_inr=_q2(optimized_monthly),
        monthly_savings_inr=_q2(monthly_savings),
        annual_savings_inr=_q2(annual_savings),
        savings_pct=_q2(savings_pct),
        current_average_utilization_pct=_q2(current_avg_util),
        optimized_average_utilization_pct=opt_sim.average_utilization_pct,
        unused_storage_gb=_q2(unused_storage),
        recommended_architecture=recommendation,
        hybrid_commitment_plan=hybrid_plan,
        findings=findings,
    )
