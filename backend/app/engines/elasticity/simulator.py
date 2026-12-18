"""Deterministic 24-hour auto-scaling simulation engine.

Respects official system parameters:
- Target utilization (default 70%)
- Minimum instances (default 1)
- Scale-up delay (default 1 hour)
- Hourly minimum billing increment across 720 monthly hours (30 diurnal cycles)
- Computes Fixed vs. Elastic provisioning comparison, over-provisioning waste, and SLA breaches.
"""

from decimal import Decimal, ROUND_CEILING, ROUND_HALF_UP

from app.core.pricing_config import OFFICIAL_CATALOG, OfficialCloudwiseCatalog
from app.schemas.estimation import ElasticitySimulationResult, HourlySimulationPoint


def _q2(value: Decimal) -> float:
    return float(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def _ceil_div(numerator: Decimal, denominator: Decimal) -> int:
    if numerator <= Decimal("0"):
        return 0
    return int((numerator / denominator).to_integral_value(rounding=ROUND_CEILING))


def _resolve_compute_spec(
    compute_option: str,
    catalog: OfficialCloudwiseCatalog,
) -> tuple[str, Decimal, int]:
    if compute_option == "paas":
        return (
            "ABES PaaS Instance",
            catalog.rate_card.paas.hourly_rate_inr,
            catalog.rate_card.paas.capacity_rps_per_instance,
        )
    tier = catalog.rate_card.get_iaas_tier(compute_option)
    return (tier.label, tier.hourly_rate_inr, tier.capacity_rps)


def run_elasticity_simulation(
    hourly_traffic_rps: list[float],
    compute_option: str = "paas",
    target_utilization: Decimal | float | None = None,
    minimum_instances: int | None = None,
    scale_up_delay_hours: int | None = None,
    catalog: OfficialCloudwiseCatalog = OFFICIAL_CATALOG,
) -> ElasticitySimulationResult:
    """Simulate 24-hour auto-scaling behavior with explicit scale-up delay and fixed baseline comparison."""
    if len(hourly_traffic_rps) != 24:
        raise ValueError("hourly_traffic_rps must contain exactly 24 hourly values.")

    label, hourly_rate_inr, instance_capacity_rps = _resolve_compute_spec(compute_option, catalog)

    target_util = (
        Decimal(str(target_utilization))
        if target_utilization is not None
        else catalog.parameters.target_utilization
    )
    min_inst = minimum_instances if minimum_instances is not None else catalog.parameters.minimum_instances
    delay_hours = (
        scale_up_delay_hours if scale_up_delay_hours is not None else catalog.parameters.scale_up_delay_hours
    )

    demands = [Decimal(str(max(0.0, val))) for val in hourly_traffic_rps]
    effective_capacity_per_instance = Decimal(instance_capacity_rps) * target_util

    desired_per_hour: list[int] = []
    for demand in demands:
        if demand <= Decimal("0"):
            desired_per_hour.append(min_inst)
        else:
            needed = _ceil_div(demand, effective_capacity_per_instance)
            desired_per_hour.append(max(min_inst, needed))

    fixed_peak_instances = max(desired_per_hour)
    fixed_capacity_rps = fixed_peak_instances * instance_capacity_rps

    def _step_hour(
        hour_idx: int,
        current_active: int,
        pending_queue: list[int],
    ) -> tuple[int, list[int], HourlySimulationPoint, bool]:
        prev_active = current_active
        if delay_hours == 0:
            next_active = desired_per_hour[hour_idx]
            next_queue: list[int] = []
        else:
            arrived = pending_queue.pop(0)
            next_active = current_active + arrived
            pending_queue.append(0)
            desired = desired_per_hour[hour_idx]

            if desired < next_active:
                next_active = max(min_inst, desired)
                pending_queue = [0 for _ in pending_queue]
            else:
                total_scheduled = next_active + sum(pending_queue)
                if desired < total_scheduled:
                    excess = total_scheduled - desired
                    for i in range(len(pending_queue) - 1, -1, -1):
                        trim = min(pending_queue[i], excess)
                        pending_queue[i] -= trim
                        excess -= trim
                        if excess == 0:
                            break
                elif desired > total_scheduled:
                    pending_queue[-1] += desired - total_scheduled
            next_queue = pending_queue

        scale_changed = next_active != prev_active
        demand = demands[hour_idx]
        prov_cap = next_active * instance_capacity_rps
        prov_cap_dec = Decimal(prov_cap)
        target_cap_dec = prov_cap_dec * target_util
        idle_cap_dec = max(Decimal("0"), prov_cap_dec - demand)
        util_pct = (demand / prov_cap_dec * Decimal("100")) if prov_cap > 0 else Decimal("0")
        unserved = max(Decimal("0"), demand - prov_cap_dec)
        sla_breach = demand > prov_cap_dec
        headroom_spike = (demand > target_cap_dec) and (not sla_breach)
        hourly_cost = Decimal(next_active) * hourly_rate_inr

        point = HourlySimulationPoint(
            hour=hour_idx,
            demand_rps=_q2(demand),
            desired_instances=desired_per_hour[hour_idx],
            active_instances=next_active,
            fixed_instances=fixed_peak_instances,
            pending_scale_up_instances=sum(next_queue),
            provisioned_capacity_rps=prov_cap,
            fixed_capacity_rps=fixed_capacity_rps,
            target_capacity_rps=_q2(target_cap_dec),
            idle_capacity_rps=_q2(idle_cap_dec),
            utilization_pct=_q2(util_pct),
            unserved_rps=_q2(unserved),
            sla_breach=sla_breach,
            headroom_absorbed_spike=headroom_spike,
            hourly_compute_cost_inr=_q2(hourly_cost),
        )
        return next_active, next_queue, point, scale_changed

    active = desired_per_hour[0] if delay_hours == 0 else min_inst
    queue = [0 for _ in range(delay_hours)]

    if catalog.assumptions.steady_state_cyclic_autoscaling and delay_hours > 0:
        for h in range(24):
            active, queue, _, _ = _step_hour(h, active, queue)

    points: list[HourlySimulationPoint] = []
    scale_events = 0
    for h in range(24):
        active, queue, pt, changed = _step_hour(h, active, queue)
        points.append(pt)
        if changed:
            scale_events += 1

    total_inst_hours_24h = sum(p.active_instances for p in points)
    days_per_month = catalog.assumptions.days_per_month
    monthly_inst_hours = total_inst_hours_24h * days_per_month

    daily_cost = Decimal(total_inst_hours_24h) * hourly_rate_inr
    monthly_cost = Decimal(monthly_inst_hours) * hourly_rate_inr

    # Fixed peak provisioning comparison & over-provisioning waste
    fixed_monthly_inst_hours = fixed_peak_instances * catalog.parameters.monthly_hours
    fixed_monthly_cost = Decimal(fixed_monthly_inst_hours) * hourly_rate_inr
    discount_mult = Decimal("1.00") - catalog.rate_card.reserved_iaas.discount_fraction
    fixed_reserved_cost = (
        fixed_monthly_cost * discount_mult if compute_option != "paas" else fixed_monthly_cost
    )
    elastic_vs_fixed_savings = max(Decimal("0"), fixed_monthly_cost - monthly_cost)
    elastic_vs_fixed_pct = (
        (elastic_vs_fixed_savings / fixed_monthly_cost * Decimal("100"))
        if fixed_monthly_cost > Decimal("0")
        else Decimal("0")
    )

    cap_dec = Decimal(instance_capacity_rps)
    fixed_daily_idle_rps = sum(max(Decimal("0"), Decimal(fixed_capacity_rps) - d) for d in demands)
    elastic_daily_idle_rps = sum(
        max(Decimal("0"), Decimal(points[h].provisioned_capacity_rps) - demands[h]) for h in range(24)
    )
    fixed_waste_monthly = (fixed_daily_idle_rps / cap_dec) * hourly_rate_inr * Decimal(days_per_month)
    elastic_waste_monthly = (elastic_daily_idle_rps / cap_dec) * hourly_rate_inr * Decimal(days_per_month)

    peak_rps = max(demands)
    min_rps = min(demands)
    avg_rps = sum(demands) / Decimal("24")
    peak_to_avg = (peak_rps / avg_rps) if avg_rps > Decimal("0") else Decimal("1.00")

    avg_util = (
        sum(
            (demands[h] / Decimal(points[h].provisioned_capacity_rps) * Decimal("100"))
            for h in range(24)
            if points[h].provisioned_capacity_rps > 0
        )
        / Decimal("24")
    )
    peak_util = max(Decimal(str(p.utilization_pct)) for p in points)
    sla_breach_hours = sum(1 for p in points if p.sla_breach)
    headroom_spike_hours = sum(1 for p in points if p.headroom_absorbed_spike)
    total_unserved = sum(Decimal(str(p.unserved_rps)) for p in points)

    return ElasticitySimulationResult(
        model_code=compute_option,
        model_label=label,
        hourly_rate_inr=_q2(hourly_rate_inr),
        instance_capacity_rps=instance_capacity_rps,
        target_utilization_pct=_q2(target_util * Decimal("100")),
        minimum_instances=min_inst,
        scale_up_delay_hours=delay_hours,
        monthly_hours=catalog.parameters.monthly_hours,
        peak_rps=_q2(peak_rps),
        average_rps=_q2(avg_rps),
        min_rps=_q2(min_rps),
        peak_to_average_ratio=_q2(peak_to_avg),
        total_instance_hours_24h=total_inst_hours_24h,
        monthly_instance_hours_720h=monthly_inst_hours,
        daily_compute_cost_inr=_q2(daily_cost),
        monthly_compute_cost_inr=_q2(monthly_cost),
        fixed_peak_instances=fixed_peak_instances,
        fixed_monthly_instance_hours_720h=fixed_monthly_inst_hours,
        fixed_monthly_compute_cost_inr=_q2(fixed_monthly_cost),
        fixed_reserved_monthly_compute_cost_inr=_q2(fixed_reserved_cost),
        elastic_vs_fixed_savings_inr=_q2(elastic_vs_fixed_savings),
        elastic_vs_fixed_savings_pct=_q2(elastic_vs_fixed_pct),
        fixed_overprovisioning_waste_inr=_q2(fixed_waste_monthly),
        elastic_overprovisioning_waste_inr=_q2(elastic_waste_monthly),
        average_utilization_pct=_q2(avg_util),
        peak_utilization_pct=_q2(peak_util),
        sla_breach_hours=sla_breach_hours,
        headroom_spike_hours=headroom_spike_hours,
        total_unserved_rps=_q2(total_unserved),
        scale_events_count=scale_events,
        hourly_points=points,
    )
