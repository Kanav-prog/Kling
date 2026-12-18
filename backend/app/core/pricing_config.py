"""Centralized official system parameters and ABES Cloud fictional rate card.

All numerical domain engines consume this configuration as their single source
of truth. Monetary values use exact Decimal arithmetic to prevent floating-point
rounding drift across 720-hour monthly and 36-month lifecycle calculations.
"""

from decimal import Decimal
from pydantic import BaseModel, Field


class InstanceTierSpec(BaseModel):
    """Specification for a single hourly compute instance tier."""

    model_config = {"frozen": True}

    code: str
    label: str
    hourly_rate_inr: Decimal
    capacity_rps: int = Field(gt=0)


class ReservedIaaSSpec(BaseModel):
    """Specification for Reserved IaaS commitment pricing."""

    model_config = {"frozen": True}

    discount_fraction: Decimal = Decimal("0.40")
    committed_hours_per_month: int = 720


class PaaSSpec(BaseModel):
    """Specification for Platform-as-a-Service auto-scaled instances."""

    model_config = {"frozen": True}

    hourly_rate_inr: Decimal = Decimal("6.00")
    capacity_rps_per_instance: int = 150


class SaaSSpec(BaseModel):
    """Specification for Software-as-a-Service per-seat subscription."""

    model_config = {"frozen": True}

    monthly_rate_per_user_inr: Decimal = Decimal("150.00")
    unlimited_capacity: bool = True


class OnPremiseSpec(BaseModel):
    """Specification for On-Premise physical server infrastructure."""

    model_config = {"frozen": True}

    initial_hardware_cost_inr: Decimal = Decimal("240000.00")
    amortization_months: int = 36
    monthly_upkeep_inr: Decimal = Decimal("3000.00")
    capacity_rps_per_node: int = 400

    @property
    def monthly_amortized_hardware_inr(self) -> Decimal:
        return self.initial_hardware_cost_inr / Decimal(self.amortization_months)

    @property
    def monthly_base_cost_per_node_inr(self) -> Decimal:
        return self.monthly_amortized_hardware_inr + self.monthly_upkeep_inr


class PricingAssumptions(BaseModel):
    """Documented, configurable rules for cost model boundaries.

    No hidden fees or invented surcharges are introduced:
    - Hourly models (On-Demand IaaS, PaaS) bill in 1-hour minimum increments
      across 30 diurnal cycles (24h * 30 = 720 hours/month).
    - Reserved IaaS applies a 40% discount to the instance hourly rate and
      charges for the full 720-hour monthly commitment.
    - Storage (₹2/GB/month) and Data Transfer Out (₹5/GB) apply to hosted
      infrastructure models (On-Demand IaaS, Reserved IaaS, PaaS) and WAN/storage
      footprint on On-Premise; SaaS per-user subscription covers managed hosting
      unless explicitly overridden.
    - On-Premise hardware scales in discrete 400-RPS server nodes when peak
      demand exceeds target capacity, while also reporting single-node fixed baseline.
    """

    model_config = {"frozen": True}

    hourly_minimum_billing_hours: int = 1
    days_per_month: int = 30
    saas_includes_managed_storage_and_transfer: bool = True
    on_premise_apply_storage_and_transfer_rates: bool = True
    scale_on_premise_nodes_to_peak: bool = True
    steady_state_cyclic_autoscaling: bool = True


class SystemParameters(BaseModel):
    """Official Problem Statement 2 operational & simulation parameters."""

    model_config = {"frozen": True}

    target_utilization: Decimal = Decimal("0.70")
    minimum_instances: int = 1
    scale_up_delay_hours: int = 1
    monthly_hours: int = 720
    simulation_hours: int = 24


class ABESCloudRateCard(BaseModel):
    """Official ABES Cloud fictional rate card in INR (₹)."""

    model_config = {"frozen": True}

    currency: str = "INR"
    currency_symbol: str = "₹"

    iaas_small: InstanceTierSpec = InstanceTierSpec(
        code="iaas_small",
        label="IaaS Small",
        hourly_rate_inr=Decimal("4.00"),
        capacity_rps=100,
    )
    iaas_medium: InstanceTierSpec = InstanceTierSpec(
        code="iaas_medium",
        label="IaaS Medium",
        hourly_rate_inr=Decimal("8.00"),
        capacity_rps=200,
    )
    iaas_large: InstanceTierSpec = InstanceTierSpec(
        code="iaas_large",
        label="IaaS Large",
        hourly_rate_inr=Decimal("16.00"),
        capacity_rps=400,
    )
    reserved_iaas: ReservedIaaSSpec = ReservedIaaSSpec()
    paas: PaaSSpec = PaaSSpec()
    saas: SaaSSpec = SaaSSpec()
    on_premise: OnPremiseSpec = OnPremiseSpec()

    storage_per_gb_month_inr: Decimal = Decimal("2.00")
    data_transfer_out_per_gb_inr: Decimal = Decimal("5.00")

    @property
    def iaas_tiers(self) -> tuple[InstanceTierSpec, ...]:
        return (self.iaas_small, self.iaas_medium, self.iaas_large)

    def get_iaas_tier(self, code: str) -> InstanceTierSpec:
        mapping = {tier.code: tier for tier in self.iaas_tiers}
        if code not in mapping:
            raise ValueError(f"Unknown IaaS tier code: {code}")
        return mapping[code]


class OfficialCloudwiseCatalog(BaseModel):
    """Root immutable catalog combining system parameters, rate card, and assumptions."""

    model_config = {"frozen": True}

    parameters: SystemParameters = SystemParameters()
    rate_card: ABESCloudRateCard = ABESCloudRateCard()
    assumptions: PricingAssumptions = PricingAssumptions()


OFFICIAL_CATALOG = OfficialCloudwiseCatalog()
