"""Core workload cost estimation and architecture recommendation endpoint."""

from fastapi import APIRouter, Depends, Request

from app.api.deps import get_app_settings
from app.core.config import Settings
from app.core.rate_limit import enforce_rate_limit
from app.schemas.common import WorkloadInput
from app.schemas.estimation import EstimateResponse
from app.services.estimation_service import evaluate_workload_estimate

router = APIRouter(prefix="/api", tags=["Cost Estimation & Cloud Architect"])


@router.post(
    "/estimate",
    response_model=EstimateResponse,
    summary="Compute deterministic cost breakdown, service/deployment recommendation, elasticity preview, and 36-month break-even",
)
def create_cost_estimate(
    request: Request,
    workload: WorkloadInput,
    settings: Settings = Depends(get_app_settings),
) -> EstimateResponse:
    enforce_rate_limit(
        request,
        settings,
        bucket="compute_estimate",
        max_per_minute=settings.rate_limit_compute_per_minute,
    )
    return evaluate_workload_estimate(workload)
