"""Health and system catalog response schemas."""

from datetime import datetime
from pydantic import BaseModel


class DatabaseStatusSchema(BaseModel):
    configured: bool
    connected: bool
    dialect: str
    latency_ms: float | None
    detail: str


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    environment: str
    problem_number: int
    roll_number: str | None
    roll_number_configured: bool
    commit_hash: str | None
    commit_hash_resolved: bool
    database: DatabaseStatusSchema
    timestamp: datetime


class TierRateSchema(BaseModel):
    code: str
    label: str
    hourly_rate_inr: float
    reserved_hourly_rate_inr: float
    capacity_rps: int
    effective_capacity_rps_at_target: float


class SystemCatalogResponse(BaseModel):
    currency: str
    currency_symbol: str
    parameters: dict[str, float | int]
    iaas_tiers: list[TierRateSchema]
    reserved_discount_pct: float
    reserved_committed_hours: int
    paas: dict[str, float | int]
    saas: dict[str, float | int | bool]
    on_premise: dict[str, float | int]
    storage_per_gb_month_inr: float
    data_transfer_out_per_gb_inr: float
    documented_assumptions: list[str]
