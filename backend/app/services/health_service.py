"""Health telemetry and official rate-card catalog service."""

from datetime import datetime, timezone
from decimal import Decimal

from app.core.config import Settings, get_settings
from app.core.database import check_database_health
from app.core.git_info import resolve_git_commit_hash
from app.core.pricing_config import OFFICIAL_CATALOG, OfficialCloudwiseCatalog
from app.schemas.health import (
    DatabaseStatusSchema,
    HealthResponse,
    SystemCatalogResponse,
    TierRateSchema,
)


def build_health_response(settings: Settings | None = None) -> HealthResponse:
    cfg = settings or get_settings()
    commit_hash = resolve_git_commit_hash(cfg)
    db_status = check_database_health(cfg)

    return HealthResponse(
        status="ok",
        service=cfg.app_name,
        version=cfg.app_version,
        environment=cfg.app_env,
        problem_number=cfg.problem_number,
        roll_number=cfg.student_roll_number,
        roll_number_configured=cfg.student_roll_number is not None,
        commit_hash=commit_hash,
        commit_hash_resolved=commit_hash is not None,
        database=DatabaseStatusSchema(
            configured=db_status.configured,
            connected=db_status.connected,
            dialect=db_status.dialect,
            latency_ms=db_status.latency_ms,
            detail=db_status.detail,
        ),
        timestamp=datetime.now(timezone.utc),
    )


def build_system_catalog_response(
    catalog: OfficialCloudwiseCatalog = OFFICIAL_CATALOG,
) -> SystemCatalogResponse:
    rc = catalog.rate_card
    params = catalog.parameters
    disc_mult = Decimal("1.00") - rc.reserved_iaas.discount_fraction

    tiers = [
        TierRateSchema(
            code=t.code,
            label=t.label,
            hourly_rate_inr=float(t.hourly_rate_inr),
            reserved_hourly_rate_inr=float((t.hourly_rate_inr * disc_mult).quantize(Decimal("0.01"))),
            capacity_rps=t.capacity_rps,
            effective_capacity_rps_at_target=float(Decimal(t.capacity_rps) * params.target_utilization),
        )
        for t in rc.iaas_tiers
    ]

    return SystemCatalogResponse(
        currency=rc.currency,
        currency_symbol=rc.currency_symbol,
        parameters={
            "target_utilization_pct": float(params.target_utilization * Decimal("100")),
            "minimum_instances": params.minimum_instances,
            "scale_up_delay_hours": params.scale_up_delay_hours,
            "monthly_hours": params.monthly_hours,
            "simulation_hours": params.simulation_hours,
        },
        iaas_tiers=tiers,
        reserved_discount_pct=float(rc.reserved_iaas.discount_fraction * Decimal("100")),
        reserved_committed_hours=rc.reserved_iaas.committed_hours_per_month,
        paas={
            "hourly_rate_inr": float(rc.paas.hourly_rate_inr),
            "capacity_rps_per_instance": rc.paas.capacity_rps_per_instance,
            "effective_capacity_rps_at_target": float(
                Decimal(rc.paas.capacity_rps_per_instance) * params.target_utilization
            ),
        },
        saas={
            "monthly_rate_per_user_inr": float(rc.saas.monthly_rate_per_user_inr),
            "unlimited_capacity": rc.saas.unlimited_capacity,
        },
        on_premise={
            "initial_hardware_cost_inr": float(rc.on_premise.initial_hardware_cost_inr),
            "amortization_months": rc.on_premise.amortization_months,
            "monthly_amortized_capex_inr": round(float(rc.on_premise.monthly_amortized_hardware_inr), 2),
            "monthly_upkeep_inr": float(rc.on_premise.monthly_upkeep_inr),
            "monthly_base_per_node_inr": round(float(rc.on_premise.monthly_base_cost_per_node_inr), 2),
            "capacity_rps_per_node": rc.on_premise.capacity_rps_per_node,
            "effective_capacity_rps_at_target": float(
                Decimal(rc.on_premise.capacity_rps_per_node) * params.target_utilization
            ),
        },
        storage_per_gb_month_inr=float(rc.storage_per_gb_month_inr),
        data_transfer_out_per_gb_inr=float(rc.data_transfer_out_per_gb_inr),
        documented_assumptions=[
            "Hourly compute instances bill in 1-hour minimum increments across a 720-hour month (30 × 24h).",
            "Auto-scaling enforces 70% target utilization, minimum 1 instance, and a 1-hour scale-up delay.",
            "Reserved IaaS applies a 40% discount and bills for the full 720-hour monthly period.",
            "On-Premise amortizes ₹2,40,000 hardware CapEx over 36 months plus ₹3,000/month upkeep per 400-RPS server.",
        ],
    )
