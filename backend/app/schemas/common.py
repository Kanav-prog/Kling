"""Common API envelopes and shared validation schemas."""

import math
from typing import Any
from pydantic import AliasChoices, BaseModel, Field, field_validator


def validate_24h_rps_curve(curve: list[float]) -> list[float]:
    """Validate 24-hour RPS curve for finite, non-negative, bounded values."""
    if len(curve) != 24:
        raise ValueError("hourly_traffic_rps must contain exactly 24 hourly values (0..23).")
    cleaned: list[float] = []
    for idx, val in enumerate(curve):
        fval = float(val)
        if not math.isfinite(fval) or fval < 0.0 or fval > 1_000_000.0:
            raise ValueError(f"Hour {idx} traffic ({val} RPS) must be finite and between 0 and 1,000,000.")
        cleaned.append(round(fval, 2))
    return cleaned


class ErrorDetail(BaseModel):
    code: str
    message: str
    details: Any = None
    request_id: str


class ErrorResponse(BaseModel):
    error: ErrorDetail


class WorkloadInput(BaseModel):
    """Canonical Problem Statement 2 workload specification."""

    users: int = Field(ge=1, le=10_000_000, description="Active monthly users")
    hourly_traffic_rps: list[float] = Field(
        validation_alias=AliasChoices("hourly_traffic_rps", "traffic_curve"),
        min_length=24,
        max_length=24,
        description="24-hour diurnal traffic profile in requests/second (hours 0..23)",
    )
    storage_gb: float = Field(ge=0.0, le=10_000_000.0, description="Persistent storage in GB")
    data_out_gb: float = Field(ge=0.0, le=10_000_000.0, description="Monthly outbound data transfer in GB")
    requires_os_control: bool = Field(
        default=False,
        description="Requires root/kernel OS access, custom daemons, or privileged system packages",
    )
    requires_campus_data: bool = Field(
        default=False,
        description="Mandates institutional/campus data residency for primary data store",
    )

    @field_validator("hourly_traffic_rps")
    @classmethod
    def _check_curve(cls, curve: list[float]) -> list[float]:
        return validate_24h_rps_curve(curve)

    @field_validator("storage_gb", "data_out_gb")
    @classmethod
    def _check_finite_non_negative(cls, value: float) -> float:
        if not math.isfinite(value) or value < 0.0:
            raise ValueError("Value must be finite and non-negative.")
        return round(float(value), 2)
