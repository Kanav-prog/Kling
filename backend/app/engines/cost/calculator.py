"""Deterministic Cost Calculation Engine for Problem Statement 2.

Computes exact monthly INR costs across:
1. On-Demand IaaS (evaluating Small, Medium, Large tiers via 24h auto-scaling × 30 days)
2. Reserved IaaS (40% discount, committed 720 hours/month sized for peak demand @ 70% target util)
3. PaaS (₹6/hr, 150 RPS/instance auto-scaled across 720 monthly hours)
4. SaaS (₹150/user/month, unlimited capacity)
5. On-Premise (₹2,40,000 amortized over 36 months + ₹3,000/month upkeep per 400-RPS server node)
"""

from dataclasses import dataclass
from decimal import Decimal, ROUND_CEILING, ROUND_HALF_UP

from app.core.pricing_config import OFFICIAL_CATALOG, OfficialCloudwiseCatalog
from app.engines.elasticity.simulator import run_elasticity_simulation
from app.schemas.common import WorkloadInput
from app.schemas.estimation import (
    ElasticitySimulationResult,
    ModelCostBreakdown,
    TierCostSubBreakdown,
)


def _d2(value: Decimal) -> Decimal:
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _q2(value: Decimal) -> float:
    return float(_d2(value))


def _ceil_div(numerator: Decimal, denominator: Decimal) -> int:
    if numerator <= Decimal("0"):
        return 0
    return int((numerator / denominator).to_integral_value(rounding=ROUND_CEILING))


@dataclass(frozen=True)
class CostEvaluationBundle:
    cost_comparison: list[ModelCostBreakdown]
    iaas_on_demand_tiers: list[TierCostSubBreakdown]
    iaas_reserved_tiers: list[TierCostSubBreakdown]
    simulations_by_code: dict[str, ElasticitySimulationResult]
    peak_rps: Decimal
    average_rps: Decimal
    documented_assumptions: list[str]


def calculate_all_model_costs(
    workload: WorkloadInput,
    catalog: OfficialCloudwiseCatalog = OFFICIAL_CATALOG,
) -> CostEvaluationBundle:
    """Deterministically compute monthly cost breakdowns with exact additive paisa reconciliation."""
    rc = catalog.rate_card
    params = catalog.parameters
    assumptions_cfg = catalog.assumptions

    demands = [Decimal(str(v)) for v in workload.hourly_traffic_rps]
    peak_rps = max(demands) if demands else Decimal("0")
    average_rps = (sum(demands) / Decimal("24")) if demands else Decimal("0")

    storage_gb = Decimal(str(workload.storage_gb))
    data_out_gb = Decimal(str(workload.data_out_gb))

    hosted_storage_cost = _d2(storage_gb * rc.storage_per_gb_month_inr)
    hosted_transfer_cost = _d2(data_out_gb * rc.data_transfer_out_per_gb_inr)

    simulations: dict[str, ElasticitySimulationResult] = {}

    # 1. On-Demand IaaS across Small, Medium, Large
    on_demand_tiers: list[TierCostSubBreakdown] = []
    for tier in rc.iaas_tiers:
        sim = run_elasticity_simulation(
            hourly_traffic_rps=workload.hourly_traffic_rps,
            compute_option=tier.code,
            catalog=catalog,
        )
        simulations[tier.code] = sim
        compute_cost = _d2(Decimal(sim.monthly_instance_hours_720h) * tier.hourly_rate_inr)
        total_cost = compute_cost + hosted_storage_cost + hosted_transfer_cost
        peak_inst = max(p.active_instances for p in sim.hourly_points)
        on_demand_tiers.append(
            TierCostSubBreakdown(
                tier_code=tier.code,
                tier_label=tier.label,
                hourly_rate_inr=_q2(tier.hourly_rate_inr),
                effective_hourly_rate_inr=_q2(tier.hourly_rate_inr),
                capacity_rps=tier.capacity_rps,
                peak_instances=peak_inst,
                monthly_instance_hours=sim.monthly_instance_hours_720h,
                compute_cost_inr=float(compute_cost),
                storage_cost_inr=float(hosted_storage_cost),
                data_transfer_cost_inr=float(hosted_transfer_cost),
                total_monthly_cost_inr=float(total_cost),
                sla_breach_hours=sim.sla_breach_hours,
            )
        )

    zero_breach_od = [t for t in on_demand_tiers if t.sla_breach_hours == 0]
    best_od = min(zero_breach_od or on_demand_tiers, key=lambda t: t.total_monthly_cost_inr)

    od_eligible = not workload.requires_campus_data
    od_model = ModelCostBreakdown(
        model_key="on_demand_iaas",
        model_label="On-Demand IaaS",
        selected_tier=best_od.tier_label,
        compute_cost_inr=best_od.compute_cost_inr,
        storage_cost_inr=best_od.storage_cost_inr,
        data_transfer_cost_inr=best_od.data_transfer_cost_inr,
        total_monthly_cost_inr=best_od.total_monthly_cost_inr,
        annualized_cost_inr=_q2(Decimal(str(best_od.total_monthly_cost_inr)) * Decimal("12")),
        provisioned_peak_instances=best_od.peak_instances,
        monthly_instance_hours=best_od.monthly_instance_hours,
        capacity_sufficient=(best_od.sla_breach_hours == 0),
        eligible_for_constraints=od_eligible,
        constraint_note=(
            "Requires hybrid campus data plane because campus data residency is enabled."
            if workload.requires_campus_data
            else None
        ),
        notes=[
            f"Optimal tier: {best_od.tier_label} ({best_od.monthly_instance_hours} instance-hrs/mo across 720h).",
            f"Auto-scaled at {int(params.target_utilization * 100)}% target utilization with {params.scale_up_delay_hours}h scale-up delay.",
        ],
    )

    # 2. Reserved IaaS (40% discount, charged for full 720h commitment)
    reserved_tiers: list[TierCostSubBreakdown] = []
    discount_multiplier = Decimal("1.00") - rc.reserved_iaas.discount_fraction
    committed_hours = rc.reserved_iaas.committed_hours_per_month

    for tier in rc.iaas_tiers:
        eff_cap = Decimal(tier.capacity_rps) * params.target_utilization
        req_instances = (
            max(params.minimum_instances, _ceil_div(peak_rps, eff_cap))
            if peak_rps > Decimal("0")
            else params.minimum_instances
        )
        eff_hourly_rate = tier.hourly_rate_inr * discount_multiplier
        inst_hours = req_instances * committed_hours
        compute_cost = _d2(Decimal(inst_hours) * eff_hourly_rate)
        total_cost = compute_cost + hosted_storage_cost + hosted_transfer_cost
        reserved_tiers.append(
            TierCostSubBreakdown(
                tier_code=tier.code,
                tier_label=tier.label,
                hourly_rate_inr=_q2(tier.hourly_rate_inr),
                effective_hourly_rate_inr=_q2(eff_hourly_rate),
                capacity_rps=tier.capacity_rps,
                peak_instances=req_instances,
                monthly_instance_hours=inst_hours,
                compute_cost_inr=float(compute_cost),
                storage_cost_inr=float(hosted_storage_cost),
                data_transfer_cost_inr=float(hosted_transfer_cost),
                total_monthly_cost_inr=float(total_cost),
                sla_breach_hours=0,
            )
        )

    best_res = min(reserved_tiers, key=lambda t: t.total_monthly_cost_inr)
    res_model = ModelCostBreakdown(
        model_key="reserved_iaas",
        model_label="Reserved IaaS (40% Off)",
        selected_tier=best_res.tier_label,
        compute_cost_inr=best_res.compute_cost_inr,
        storage_cost_inr=best_res.storage_cost_inr,
        data_transfer_cost_inr=best_res.data_transfer_cost_inr,
        total_monthly_cost_inr=best_res.total_monthly_cost_inr,
        annualized_cost_inr=_q2(Decimal(str(best_res.total_monthly_cost_inr)) * Decimal("12")),
        provisioned_peak_instances=best_res.peak_instances,
        monthly_instance_hours=best_res.monthly_instance_hours,
        capacity_sufficient=True,
        eligible_for_constraints=not workload.requires_campus_data,
        constraint_note=(
            "Requires hybrid campus data plane because campus data residency is enabled."
            if workload.requires_campus_data
            else None
        ),
        notes=[
            f"{best_res.peak_instances} × {best_res.tier_label} reserved for {committed_hours} hrs/mo at ₹{best_res.effective_hourly_rate_inr:.2f}/hr (40% discount).",
            "Zero scale-up lag because peak capacity remains continuously provisioned.",
        ],
    )

    # 3. PaaS (₹6/hour, 150 RPS per instance)
    paas_sim = run_elasticity_simulation(
        hourly_traffic_rps=workload.hourly_traffic_rps,
        compute_option="paas",
        catalog=catalog,
    )
    simulations["paas"] = paas_sim
    paas_compute = _d2(Decimal(paas_sim.monthly_instance_hours_720h) * rc.paas.hourly_rate_inr)
    paas_total = paas_compute + hosted_storage_cost + hosted_transfer_cost
    paas_peak_inst = max(p.active_instances for p in paas_sim.hourly_points)
    paas_eligible = (not workload.requires_os_control) and (not workload.requires_campus_data)
    paas_reasons: list[str] = []
    if workload.requires_os_control:
        paas_reasons.append("Disqualified by OS/kernel control requirement.")
    if workload.requires_campus_data:
        paas_reasons.append("Requires campus data residency for primary persistence.")

    paas_model = ModelCostBreakdown(
        model_key="paas",
        model_label="Managed PaaS",
        selected_tier="PaaS (150 RPS / inst)",
        compute_cost_inr=float(paas_compute),
        storage_cost_inr=float(hosted_storage_cost),
        data_transfer_cost_inr=float(hosted_transfer_cost),
        total_monthly_cost_inr=float(paas_total),
        annualized_cost_inr=_q2(paas_total * Decimal("12")),
        provisioned_peak_instances=paas_peak_inst,
        monthly_instance_hours=paas_sim.monthly_instance_hours_720h,
        capacity_sufficient=(paas_sim.sla_breach_hours == 0),
        eligible_for_constraints=paas_eligible,
        constraint_note=" ".join(paas_reasons) if paas_reasons else None,
        notes=[
            f"Auto-scaled PaaS instances ({paas_sim.monthly_instance_hours_720h} instance-hrs/mo @ ₹6/hr).",
            "Managed runtime eliminates OS patching and host maintenance.",
        ],
    )

    # 4. SaaS (₹150/user/month, unlimited capacity)
    saas_compute = _d2(Decimal(workload.users) * rc.saas.monthly_rate_per_user_inr)
    saas_storage = (
        Decimal("0.00") if assumptions_cfg.saas_includes_managed_storage_and_transfer else hosted_storage_cost
    )
    saas_transfer = (
        Decimal("0.00") if assumptions_cfg.saas_includes_managed_storage_and_transfer else hosted_transfer_cost
    )
    saas_total = saas_compute + saas_storage + saas_transfer
    saas_eligible = (not workload.requires_os_control) and (not workload.requires_campus_data)
    saas_reasons: list[str] = []
    if workload.requires_os_control:
        saas_reasons.append("Disqualified because SaaS abstracts OS and runtime control.")
    if workload.requires_campus_data:
        saas_reasons.append("Disqualified because third-party SaaS stores data off-campus.")

    saas_model = ModelCostBreakdown(
        model_key="saas",
        model_label="Turnkey SaaS",
        selected_tier="Per-User Subscription",
        compute_cost_inr=float(saas_compute),
        storage_cost_inr=float(saas_storage),
        data_transfer_cost_inr=float(saas_transfer),
        total_monthly_cost_inr=float(saas_total),
        annualized_cost_inr=_q2(saas_total * Decimal("12")),
        provisioned_peak_instances=None,
        monthly_instance_hours=None,
        capacity_sufficient=True,
        eligible_for_constraints=saas_eligible,
        constraint_note=" ".join(saas_reasons) if saas_reasons else None,
        notes=[
            f"{workload.users:,} users × ₹{rc.saas.monthly_rate_per_user_inr}/user/month with unlimited RPS capacity.",
            "Predictable per-seat licensing independent of traffic spikes.",
        ],
    )

    # 5. On-Premise (₹2,40,000 over 36 months + ₹3,000/mo upkeep per 400-RPS node)
    eff_onprem_node_cap = Decimal(rc.on_premise.capacity_rps_per_node) * params.target_utilization
    if assumptions_cfg.scale_on_premise_nodes_to_peak and peak_rps > Decimal("0"):
        onprem_nodes = max(1, _ceil_div(peak_rps, eff_onprem_node_cap))
    else:
        onprem_nodes = 1

    single_node_sufficient = peak_rps <= eff_onprem_node_cap
    amortized_capex = _d2(Decimal(onprem_nodes) * rc.on_premise.monthly_amortized_hardware_inr)
    upkeep_monthly = _d2(Decimal(onprem_nodes) * rc.on_premise.monthly_upkeep_inr)
    initial_capex = _d2(Decimal(onprem_nodes) * rc.on_premise.initial_hardware_cost_inr)
    onprem_storage = (
        hosted_storage_cost if assumptions_cfg.on_premise_apply_storage_and_transfer_rates else Decimal("0.00")
    )
    onprem_transfer = (
        hosted_transfer_cost if assumptions_cfg.on_premise_apply_storage_and_transfer_rates else Decimal("0.00")
    )
    onprem_compute_equiv = amortized_capex + upkeep_monthly
    onprem_total = onprem_compute_equiv + onprem_storage + onprem_transfer

    onprem_notes = [
        f"{onprem_nodes} × campus server node(s) ({onprem_nodes * rc.on_premise.capacity_rps_per_node} RPS raw / {_q2(Decimal(onprem_nodes) * eff_onprem_node_cap)} RPS @ 70% target).",
        f"Hardware ₹{float(initial_capex):,.2f} amortized over {rc.on_premise.amortization_months} months (₹{float(amortized_capex):,.2f}/mo) + ₹{float(upkeep_monthly):,.2f}/mo upkeep.",
    ]
    if not single_node_sufficient and onprem_nodes > 1:
        onprem_notes.append(
            f"Peak demand ({_q2(peak_rps)} RPS) exceeds single-node 70% target ({_q2(eff_onprem_node_cap)} RPS); scaled to {onprem_nodes} nodes."
        )

    onprem_model = ModelCostBreakdown(
        model_key="on_premise",
        model_label="On-Premise Campus",
        selected_tier=f"{onprem_nodes} × 400-RPS Server",
        compute_cost_inr=float(onprem_compute_equiv),
        storage_cost_inr=float(onprem_storage),
        data_transfer_cost_inr=float(onprem_transfer),
        upkeep_cost_inr=float(upkeep_monthly),
        amortized_capex_inr=float(amortized_capex),
        initial_capex_inr=float(initial_capex),
        total_monthly_cost_inr=float(onprem_total),
        annualized_cost_inr=_q2(onprem_total * Decimal("12")),
        provisioned_peak_instances=onprem_nodes,
        monthly_instance_hours=onprem_nodes * params.monthly_hours,
        capacity_sufficient=(peak_rps <= Decimal(onprem_nodes * rc.on_premise.capacity_rps_per_node)),
        eligible_for_constraints=True,
        constraint_note=None,
        notes=onprem_notes,
    )

    assumptions_text = [
        f"Monthly billing horizon is {params.monthly_hours} hours (30 days × 24 hours) with 1-hour minimum instance billing granularity.",
        f"Auto-scaled models (On-Demand IaaS, PaaS) target {int(params.target_utilization * 100)}% utilization with minimum {params.minimum_instances} instance and a {params.scale_up_delay_hours}-hour scale-up delay.",
        "Reserved IaaS applies a 40% discount to the base hourly tier rate and bills for the full 720-hour monthly commitment.",
        "Storage (₹2/GB/month) and Data Transfer Out (₹5/GB) are itemized explicitly from the ABES Cloud rate card; Turnkey SaaS per-user pricing (₹150/user/month) covers managed application storage and delivery.",
        "On-Premise amortizes ₹2,40,000 CapEx per 400-RPS server over 36 months (₹6,666.67/month) plus ₹3,000/month upkeep, provisioning additional nodes when peak RPS exceeds the 70% target threshold (280 RPS/node).",
    ]

    return CostEvaluationBundle(
        cost_comparison=[od_model, res_model, paas_model, saas_model, onprem_model],
        iaas_on_demand_tiers=on_demand_tiers,
        iaas_reserved_tiers=reserved_tiers,
        simulations_by_code=simulations,
        peak_rps=peak_rps,
        average_rps=average_rps,
        documented_assumptions=assumptions_text,
    )
