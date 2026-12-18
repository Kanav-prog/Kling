"""Deterministic 36-Month CapEx vs OpEx Break-Even Analysis Engine."""

from decimal import Decimal, ROUND_HALF_UP

from app.core.pricing_config import OFFICIAL_CATALOG, OfficialCloudwiseCatalog
from app.engines.cost.calculator import CostEvaluationBundle
from app.schemas.estimation import BreakEvenAnalysisResult, BreakEvenPoint


def _q2(value: Decimal) -> float:
    return float(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def _compute_crossover_month(
    initial_capex: Decimal,
    onprem_monthly_recurring: Decimal,
    cloud_monthly: Decimal,
    horizon_months: int,
) -> float | None:
    """Solve initial_capex + m * onprem_monthly_recurring = m * cloud_monthly for m > 0."""
    monthly_advantage = cloud_monthly - onprem_monthly_recurring
    if monthly_advantage <= Decimal("0"):
        return None
    crossover = initial_capex / monthly_advantage
    if crossover > Decimal(horizon_months):
        return None
    return _q2(crossover)


def run_breakeven_analysis(
    cost_bundle: CostEvaluationBundle,
    catalog: OfficialCloudwiseCatalog = OFFICIAL_CATALOG,
) -> BreakEvenAnalysisResult:
    """Compute cumulative 36-month cash-flow trajectories and exact crossover months."""
    by_key = {m.model_key: m for m in cost_bundle.cost_comparison}
    horizon = catalog.rate_card.on_premise.amortization_months

    onprem = by_key["on_premise"]
    initial_capex = Decimal(str(onprem.initial_capex_inr))
    # Recurring monthly cash outlay after upfront hardware purchase: upkeep + storage + data transfer
    onprem_recurring = (
        Decimal(str(onprem.upkeep_cost_inr))
        + Decimal(str(onprem.storage_cost_inr))
        + Decimal(str(onprem.data_transfer_cost_inr))
    )

    od_monthly = Decimal(str(by_key["on_demand_iaas"].total_monthly_cost_inr))
    res_monthly = Decimal(str(by_key["reserved_iaas"].total_monthly_cost_inr))
    paas_monthly = Decimal(str(by_key["paas"].total_monthly_cost_inr))
    saas_monthly = Decimal(str(by_key["saas"].total_monthly_cost_inr))

    be_od = _compute_crossover_month(initial_capex, onprem_recurring, od_monthly, horizon)
    be_res = _compute_crossover_month(initial_capex, onprem_recurring, res_monthly, horizon)
    be_paas = _compute_crossover_month(initial_capex, onprem_recurring, paas_monthly, horizon)
    be_saas = _compute_crossover_month(initial_capex, onprem_recurring, saas_monthly, horizon)

    # SaaS user threshold vs Managed PaaS: users * 150 >= paas_monthly
    saas_rate = catalog.rate_card.saas.monthly_rate_per_user_inr
    saas_threshold = int((paas_monthly / saas_rate).to_integral_value(rounding=ROUND_HALF_UP)) if saas_rate > 0 else None

    trajectory: list[BreakEvenPoint] = []
    for m in range(0, horizon + 1):
        m_dec = Decimal(m)
        trajectory.append(
            BreakEvenPoint(
                month=m,
                on_premise_cumulative_inr=_q2(initial_capex + m_dec * onprem_recurring),
                on_demand_iaas_cumulative_inr=_q2(m_dec * od_monthly),
                reserved_iaas_cumulative_inr=_q2(m_dec * res_monthly),
                paas_cumulative_inr=_q2(m_dec * paas_monthly),
                saas_cumulative_inr=_q2(m_dec * saas_monthly),
            )
        )

    if be_od is not None:
        summary = (
            f"Upfront On-Premise CapEx (₹{_q2(initial_capex):,.0f}) breaks even against On-Demand IaaS at month {be_od:.1f} "
            f"within the {horizon}-month hardware lifecycle."
        )
    else:
        summary = (
            f"Public cloud remains more capital-efficient across the entire {horizon}-month lifecycle; "
            f"On-Premise upfront CapEx (₹{_q2(initial_capex):,.0f}) does not break even against On-Demand IaaS within {horizon} months."
        )

    return BreakEvenAnalysisResult(
        horizon_months=horizon,
        on_premise_initial_capex_inr=_q2(initial_capex),
        on_premise_monthly_recurring_inr=_q2(onprem_recurring),
        breakeven_month_vs_on_demand_iaas=be_od,
        breakeven_month_vs_reserved_iaas=be_res,
        breakeven_month_vs_paas=be_paas,
        breakeven_month_vs_saas=be_saas,
        saas_user_threshold_vs_paas=saas_threshold,
        summary=summary,
        trajectory=trajectory,
    )
